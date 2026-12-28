import type { PaymentRecord, Store } from './gradeOrders'
import type { BombPower } from './shopPacks'
// explicit, like adminStats.ts: the auto-import dropped a constant once
import { PLAN_TIERS } from './gradeOrders'
import { GRADE_BOMBS } from './shopPacks'

// Safety net of the PayPal webhook (outage of 2026-12-22 to 28: no call reached the VPS, grades were given by the
// browser's confirm but no bombs, and renewals went unseen). Every 10 min (server/plugins/paymentCheck.ts) the
// subscriptions are compared with the payments we know; a payment PayPal has and we do not is handled exactly like its
// webhook. The panel lists the grade payments whose bombs were not delivered (owedBombs).

const MIN = 60_000
const DAY = 86_400_000
/** First day of the outage: older payments without a record are history from before the webhook, left alone. */
const LOOK_FROM = Date.parse('2026-12-21T22:30:00Z')
/** Payments made before this feature: the staff may have given the bombs by hand in game, so the owner decides (panel). */
const AUTO_FROM = Date.parse('2026-12-28T15:00:00Z')
/** The webhook normally comes within a minute: it gets this long before the check steps in. */
const WEBHOOK_DELAY = 10 * MIN
const WINDOW = 35 * DAY

export interface SubPayment { id: string; sub: string; time: string; gross: number; fee: number; currency: string }

/** The same money already recorded under another id (never deliver twice, whatever PayPal calls the payment). */
function twinOf(s: Store, p: SubPayment): PaymentRecord | undefined {
  return Object.values(s.payments).find((x) => x.id !== p.id && x.sub === p.sub && x.kind === 'payment'
    && Math.abs(x.gross - p.gross) < 0.005 && Math.abs(Date.parse(x.time) - Date.parse(p.time)) < 30 * MIN)
}

/**
 * A completed payment of a grade subscription, seen by the webhook or found by the check: records it, renews the grade,
 * gives the bombs of the month (and the Christmas gift). Safe to replay: every command has the payment id.
 * null = already handled (under another id, or left to the owner in the panel). perks false = grade only, the bombs are left to the owner (panel).
 */
export async function handleSubPayment(p: SubPayment, source: 'webhook' | 'check', perks = true) {
  if (await readStore((s) => !!twinOf(s, p))) return null
  // found by the check before the feature existed: its bombs are the owner's decision (panel), a webhook PayPal sends
  // again days later must not add them on top of the ones the staff gave by hand (the grade was already sent)
  if (source === 'webhook' && Date.parse(p.time) < AUTO_FROM && await readStore((s) => s.payments[p.id]?.source === 'check')) return null
  await recordPayment({ ...p, kind: 'payment', source })
  const out = await syncSubscription(p.sub, 'PAYMENT.SALE.COMPLETED', { sale: p.id })
  if (!perks) {
    await finishUpgrade(p.sub)
    return { out, gift: null }
  }
  // grade upgrade: this payment is the prorated difference; only the bombs the new grade adds, no Christmas gift
  const isFee = await upgradeFeeBombs(p.sub, p.id, p.gross)
  // every payment of an upgrade subscription may finish it (a fee seen late, or the first regular month)
  await finishUpgrade(p.sub, isFee)
  if (isFee) return { out, gift: null }
  await maybeBomb(p.sub, p.id) // every grade: its bombs of the month (power by grade), set off in game
  return { out, gift: await maybeGift(p.sub, p.id, p.time) }
}

let running = false
let last: { at: number; ok: boolean; error?: string } | null = null

export async function checkPayments(): Promise<void> {
  if (running || !paypalConfigured()) return
  running = true
  const errors: string[] = []
  try {
    const now = Date.now()
    // a subscription neither the browser nor the webhook told us about: PayPal's history shows it (a few hours late)
    await syncTransactions()
    const seen = await recentSubRefs(Math.max(LOOK_FROM, now - WINDOW))
    // stale details: renewals due (every 30 min until paid), the others every 6 h
    const stale = await readStore((s) => [
      ...seen.filter((id) => !s.subs[id]),
      ...Object.values(s.subs).filter((r) => {
        const age = now - r.updatedAt
        if (r.status === 'ACTIVE') return age > 6 * 3600_000 || (age > 30 * MIN && Date.parse(r.nextBilling ?? '') < now)
        return ['APPROVAL_PENDING', 'APPROVED'].includes(r.status) && now - r.createdAt < 3 * DAY && age > 30 * MIN
      }).map((r) => r.id),
    ])
    if (stale.length) await refreshDetails(stale.slice(0, 40))

    // subscriptions whose last payment is not in our records
    const from = Math.max(LOOK_FROM, now - WINDOW)
    const suspects = await readStore((s) => {
      const pays = Object.values(s.payments).filter((p) => p.kind === 'payment' && p.sub)
      return Object.values(s.subs).filter((r) => {
        const t = Date.parse(r.lastPayment ?? '')
        return t > from && t < now - WEBHOOK_DELAY && !pays.some((p) => p.sub === r.id && Math.abs(Date.parse(p.time) - t) < 30 * MIN)
      }).map((r) => r.id)
    })
    for (const sub of suspects) {
      try {
        for (const t of await subscriptionTransactions(sub, new Date(from), new Date(now))) {
          const at = Date.parse(t.time)
          if (t.status !== 'COMPLETED' || !(t.gross > 0) || at > now - WEBHOOK_DELAY) continue // refunded, declined, pending: nothing to give
          if (await readStore((s) => !!s.payments[t.id])) continue
          const auto = at >= AUTO_FROM
          const res = await handleSubPayment({ id: t.id, sub, time: t.time, gross: t.gross, fee: t.fee, currency: t.currency }, 'check', auto)
          if (!res) continue
          const who = res.out.ok ? res.out.rec.pseudo ?? 'pseudo inconnu' : '?'
          console.warn(`[grades] payment ${t.id} (${sub}) not announced by the webhook, handled by the check${auto ? '' : ' (bombs left to the panel)'}`)
          await notifyDiscord(`🛟 Paiement de **${who}** (${t.gross} ${t.currency}, ${sub}) retrouvé chez PayPal : le webhook ne l'a pas signalé.${auto ? ' Grade et bombes envoyés au serveur.' : ' Bombes à vérifier dans le panel.'}`)
        }
      } catch (e: any) {
        errors.push(`${sub}: ${e?.message ?? e}`)
      }
    }
  } catch (e: any) {
    errors.push(String(e?.message ?? e))
  } finally {
    running = false
    last = { at: Date.now(), ok: !errors.length, error: errors[0]?.slice(0, 200) }
    if (errors.length) console.warn(`[grades] payment check: ${errors.join(' | ').slice(0, 600)}`)
  }
}

/** Bombs a grade payment gives: the full set for a monthly payment, only the added powers for an upgrade difference. */
function expectedBombs(s: Store, p: PaymentRecord): BombPower[] {
  const rec = p.sub ? s.subs[p.sub] : undefined
  const plan = rec ? PLAN_TIERS[rec.planId] : undefined
  if (!rec || !plan) return []
  const all = GRADE_BOMBS[plan.tier] ?? []
  if (Math.abs(p.gross - plan.price) < 0.01) return all
  const old = Object.values(s.subs).find((r) => r.upgradedTo === rec.id)
  const had = GRADE_BOMBS[old?.tier ?? '']
  return had ? all.filter((x) => !had.includes(x)) : []
}

const bombId = (sale: string, power: BombPower) => `bomb-${sale}-${power}`

export interface OwedBombs { sale: string; sub: string; pseudo: string | null; payer: string | null; tier: string; time: string; active: boolean; missing: BombPower[]; pending: boolean; failed: string | null }

/** Grade payments of the last 35 days whose bombs did not all reach the game, newest first. */
export function owedBombs(s: Store): OwedBombs[] {
  const cmds = new Map(s.commands.map((c) => [c.id, c]))
  const all = Object.values(s.payments)
  const out: OwedBombs[] = []
  for (const p of all) {
    if (p.kind !== 'payment' || !p.sub || p.item || Date.parse(p.time) < Date.now() - WINDOW) continue
    if (all.some((x) => x.sub === p.sub && x.kind !== 'payment' && x.time >= p.time)) continue // refunded, disputed
    const missing = expectedBombs(s, p).filter((x) => !cmds.get(bombId(p.id, x))?.ok)
    if (!missing.length) continue
    const rec = s.subs[p.sub]
    const sent = missing.map((x) => cmds.get(bombId(p.id, x)))
    out.push({
      sale: p.id, sub: p.sub, pseudo: rec.pseudo, payer: rec.payerName ?? null, tier: PLAN_TIERS[rec.planId]?.name ?? '?', time: p.time,
      active: rec.status === 'ACTIVE', missing, pending: sent.every((c) => c && !c.doneAt), failed: sent.find((c) => c?.doneAt && !c.ok)?.message ?? null,
    })
  }
  return out.sort((a, b) => b.time.localeCompare(a.time))
}

/** Panel: sends the missing bombs of a payment, or notes that the staff already gave them (a late webhook then adds none). */
export function settleBombs(sale: string, how: 'send' | 'given') {
  return withStore((s) => {
    const o = owedBombs(s).find((x) => x.sale === sale)
    if (!o) return { error: 'Rien à donner pour ce paiement (déjà réglé ?)' }
    if (how === 'send' && !o.pseudo) return { error: 'Lie d\'abord un pseudo à cet abonnement' }
    for (const power of o.missing) {
      const id = bombId(sale, power)
      const old = s.commands.find((c) => c.id === id)
      if (old && !old.doneAt) {
        if (how === 'send') continue // already on its way
        return { error: 'Envoi déjà en cours vers le serveur : recharge dans 2 minutes' }
      }
      s.commands = s.commands.filter((c) => c.id !== id)
      s.commands.push({
        id, sub: o.sub, pseudo: o.pseudo ?? '?', action: 'bomb', tier: power, days: 1, reason: 'BOMBE', createdAt: Date.now(),
        ...(how === 'given' ? { doneAt: Date.now(), ok: true, message: 'Déjà donnée à la main (noté dans le panneau)' } : {}),
      })
    }
    return { ok: true as const, pseudo: o.pseudo, powers: o.missing }
  })
}

/** For the panel: last check, and whether PayPal still calls us (a payment found by the check after the last webhook). */
export function paymentCheckState(s: Store) {
  const pays = Object.values(s.payments).filter((p) => p.kind === 'payment' && p.sub)
  const newest = (src: 'webhook' | 'check') => pays.filter((p) => (p.source ?? 'webhook') === src).map((p) => p.time).sort().pop() ?? null
  const webhook = newest('webhook')
  const missed = pays.filter((p) => p.source === 'check' && Date.parse(p.time) > Date.parse(webhook ?? '1970-01-01')).length
  return { last, lastWebhookPayment: webhook, missed }
}
