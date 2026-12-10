import type { PayPalSubscription } from './paypal'

// Grade upgrade of a subscriber (owner 2026-12-10: "payer la différence maintenant", no downgrade online).
// PayPal cannot charge a difference when a plan is revised, so the upgrade is a NEW subscription created by the server:
//   - plan = the higher grade, start_time = the old subscription's next billing date (no double month),
//   - setup fee = price difference prorated on the days left, charged at once (it goes through the subscription
//     channel, which works, not through the one-time orders),
//   - custom_id "pseudo|up:<old I-...>:<fee>".
// Once PayPal shows it ACTIVE with the fee paid and the SAME payer as the old one, the old subscription is cancelled
// (nothing is removed in game: the new grade is sent at once). Anything unexpected: the old one is kept and the owner
// is told on Discord, never a silent loss.

const DAY = 86_400_000
const ORDER = ['mecene', 'bienfaiteur', 'patron']
/** Below this, PayPal's fixed fee eats the payment: the difference is rounded up to it. */
const MIN_FEE = 0.5

const UP_RE = /\|up:(I-[A-Z0-9]{6,30}):(\d+\.\d{2})$/
export function parseUpgrade(customId?: string | null): { from: string; fee: string } | null {
  const m = UP_RE.exec(String(customId ?? ''))
  return m ? { from: m[1], fee: m[2] } : null
}

const planOf = (tier: string) => Object.entries(PLAN_TIERS).find(([, v]) => v.tier === tier)?.[0] ?? null

/** The grade a pseudo pays for now (highest active subscription, re-read from PayPal). */
export async function currentGrade(pseudo: string): Promise<{ sub: PayPalSubscription; tier: string } | null> {
  const p = pseudo.toLowerCase()
  const ids = await readStore((s) => Object.values(s.subs)
    .filter((r) => r.pseudo?.toLowerCase() === p && r.status === 'ACTIVE' && r.tier && !r.upgradedTo)
    .sort((a, b) => ORDER.indexOf(b.tier!) - ORDER.indexOf(a.tier!))
    .map((r) => r.id))
  for (const id of ids) {
    const sub = await getSubscription(id)
    const tier = sub && sub.status === 'ACTIVE' ? PLAN_TIERS[sub.plan_id]?.tier : undefined
    if (sub && tier) return { sub, tier }
  }
  return null
}

export type UpgradeQuote = { fee: string; until: string; planId: string } | { error: 'not-higher' | 'renewal-soon' | 'unknown' }

/** Prorated difference to move `sub` to `target` today; the new price starts on the old next billing date. */
export function quoteUpgrade(sub: PayPalSubscription, target: string): UpgradeQuote {
  const cur = PLAN_TIERS[sub.plan_id]
  const planId = planOf(target)
  if (!cur || !planId) return { error: 'unknown' }
  if (ORDER.indexOf(target) <= ORDER.indexOf(cur.tier)) return { error: 'not-higher' }
  const until = Date.parse(sub.billing_info?.next_billing_time ?? '')
  // PayPal needs a start in the future; less than a day left: the renewal comes first
  if (!(until > Date.now() + DAY)) return { error: 'renewal-soon' }
  const last = Date.parse(sub.billing_info?.last_payment?.time ?? '')
  const period = until - last > 20 * DAY && until - last < 40 * DAY ? until - last : 30 * DAY
  const left = Math.min(1, (until - Date.now()) / period)
  const fee = Math.max(MIN_FEE, Math.round((PLAN_TIERS[planId].price - cur.price) * left * 100) / 100)
  return { fee: fee.toFixed(2), until: new Date(until).toISOString(), planId }
}

/** Creates the upgrade subscription (the buyer approves it in the PayPal window); returns its id. */
export async function startUpgrade(pseudo: string, target: string): Promise<{ id: string } | { error: string }> {
  const cur = await currentGrade(pseudo)
  if (!cur) return { error: 'no-subscription' }
  const q = quoteUpgrade(cur.sub, target)
  if ('error' in q) return q
  const id = await createUpgradeSubscription({ planId: q.planId, startTime: q.until, customId: `${pseudo}|up:${cur.sub.id}:${q.fee}`, setupFee: q.fee })
  return { id }
}

/**
 * Finishes an upgrade once PayPal took the difference: cancels the old subscription and sends the new grade. Called
 * by the buyer's browser (confirm) and by the webhook; does nothing until everything is checked, and only once.
 * feeSeen: the webhook saw the setup fee payment itself (PAYMENT.SALE.COMPLETED of that amount).
 * Returns true when subId is an upgrade subscription (finished now, earlier, or not yet).
 */
export async function finishUpgrade(subId: string, feeSeen = false): Promise<boolean> {
  const sub = await getSubscription(subId)
  const up = parseUpgrade(sub?.custom_id)
  if (!sub || !up) return false
  if (sub.status !== 'ACTIVE') return true
  const done = await readStore((s) => s.subs[up.from]?.upgradedTo === subId || !!s.subs[subId]?.upgradeIssue)
  if (done) return true
  const paid = Number(sub.billing_info?.last_payment?.amount?.value ?? 0)
  if (!feeSeen && !(paid + 0.001 >= Number(up.fee))) return true // fee not seen yet: the webhook calls again when it is
  const old = await getSubscription(up.from)
  const pseudo = parseCustomId(sub.custom_id).pseudo ?? '?'
  const from = old ? PLAN_TIERS[old.plan_id]?.name ?? old.plan_id : '?'
  const to = PLAN_TIERS[sub.plan_id]?.name ?? sub.plan_id

  // someone else's PayPal paid: never cancel the player's own subscription without him
  const samePayer = !!old?.subscriber?.payer_id && old.subscriber.payer_id === sub.subscriber?.payer_id
  if (!old || !samePayer) {
    await withStore((s) => { if (s.subs[subId]) s.subs[subId].upgradeIssue = old ? 'payer' : 'old-unknown' })
    await notifyDiscord(`⚠️ Montée de grade de **${pseudo}** vers **${to}** payée (${up.fee} €) mais ${old ? 'par un autre compte PayPal' : 'ancien abonnement introuvable'} : l'ancien abonnement ${up.from} n'est PAS résilié, à vérifier (${subId})`)
    return true
  }

  // marked first: the CANCELLED webhook of the old one then says "remplacé" instead of "résilié"
  await withStore((s) => { if (s.subs[up.from]) s.subs[up.from].upgradedTo = subId })
  const cancelled = ['ACTIVE', 'SUSPENDED'].includes(old.status) ? await cancelSubscription(up.from, `Remplace par ${subId} (montee de grade ${from} -> ${to})`) : true
  await withStore((s) => {
    const rec = s.subs[subId]
    if (rec?.pseudo && rec.tier) enqueue(s, { sub: subId, pseudo: rec.pseudo, action: 'set', tier: rec.tier, days: daysUntil(rec.nextBilling), reason: 'UPGRADE' })
    if (!cancelled && rec) rec.upgradeIssue = 'cancel'
  })
  await notifyDiscord(cancelled
    ? `⬆️ **${pseudo}** passe de **${from}** à **${to}** (différence payée : ${up.fee} €) → grade envoyé au serveur ; ancien abonnement ${up.from} résilié, plus de double paiement (${subId})`
    : `⚠️ **${pseudo}** passe à **${to}** (${up.fee} €) mais PayPal a refusé de résilier l'ancien abonnement ${up.from} : à résilier à la main pour éviter un double paiement (${subId})`)
  return true
}

/**
 * Bombs of the upgrade payment: only the powers the new grade adds (the old grade already gave its own this month).
 * true = this sale is an upgrade fee (the caller then skips the usual bombs of the month and the Christmas gift).
 */
export async function upgradeFeeBombs(subId: string, saleId: string, amount: string | number): Promise<boolean> {
  const sub = await getSubscription(subId)
  const up = parseUpgrade(sub?.custom_id)
  if (!sub || !up) return false
  const regular = (sub.billing_info?.cycle_executions ?? []).find((c) => c.tenure_type === 'REGULAR')?.cycles_completed ?? 0
  if (regular > 0 || Math.abs(Number(amount) - Number(up.fee)) > 0.001) return false // a normal monthly payment
  const oldTier = await readStore((s) => s.subs[up.from]?.tier ?? null)
  const newPowers = GRADE_BOMBS[PLAN_TIERS[sub.plan_id]?.tier ?? ''] ?? []
  const had = new Set(GRADE_BOMBS[oldTier ?? ''] ?? [])
  await withStore((s) => {
    const rec = s.subs[subId]
    if (!rec?.pseudo) return
    for (const power of newPowers.filter((p) => !had.has(p)))
      enqueue(s, { sub: subId, pseudo: rec.pseudo, action: 'bomb', tier: power, days: 1, reason: 'BOMBE' }, `bomb-${saleId}-${power}`)
  })
  return true
}
