import type { PayPalSubscription } from './paypal'
import type { Store, SubRecord } from './gradeOrders'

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

export const planOf = (tier: string) => Object.entries(PLAN_TIERS).find(([, v]) => v.tier === tier)?.[0] ?? null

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

export type UpgradeQuote = { fee: string; until: string; planId: string } | { error: 'not-higher' | 'renewal-soon' | 'unpaid' | 'unknown' }

/** Prorated difference to move `sub` to `target` today; the new price starts on the old next billing date. */
export function quoteUpgrade(sub: PayPalSubscription, target: string): UpgradeQuote {
  const cur = PLAN_TIERS[sub.plan_id]
  const planId = planOf(target)
  if (!cur || !planId) return { error: 'unknown' }
  if (ORDER.indexOf(target) <= ORDER.indexOf(cur.tier)) return { error: 'not-higher' }
  // a payment owed on the old one would be wiped out by cancelling it: settle it first (the prorata assumes a paid period)
  if ((sub.billing_info?.failed_payments_count ?? 0) > 0 || Number(sub.billing_info?.outstanding_balance?.value ?? 0) > 0) return { error: 'unpaid' }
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
  const id = await createServerSubscription({ planId: q.planId, startTime: q.until, customId: `${pseudo}|up:${cur.sub.id}:${q.fee}`, setupFee: q.fee })
  return { id }
}

/**
 * Finishes an upgrade once PayPal took the difference: cancels the old subscription and sends the new grade. Called by
 * the buyer's browser (confirm), the webhook (activation, every payment of the new subscription) and the game server's
 * poll (stuck claims, retryStuckUpgrades). Rules (reviews 2026-12-10):
 *  - the work is claimed inside the store lock on BOTH subscriptions before any PayPal call: two calls never cancel
 *    twice, and a 2nd upgrade paid from the same old subscription is reported as a duplicate;
 *  - a PayPal error that may be temporary is thrown (claims released): the webhook answers 500 and PayPal retries;
 *  - whatever goes wrong after the difference is paid, the player gets the grade he paid for; the owner is told on
 *    Discord what to fix by hand (old subscription not cancelled, other payer, duplicate).
 * feeSeen: the webhook saw the setup fee payment itself (PAYMENT.SALE.COMPLETED of that amount).
 * Returns true when subId is an upgrade subscription (finished now, earlier, or not yet).
 */
export async function finishUpgrade(subId: string, feeSeen = false): Promise<boolean> {
  const sub = await getSubscription(subId)
  const up = parseUpgrade(sub?.custom_id)
  if (!sub || !up) return false
  if (sub.status !== 'ACTIVE') return true
  const paid = Number(sub.billing_info?.last_payment?.amount?.value ?? 0)
  if (!feeSeen && !(paid + 0.001 >= Number(up.fee))) return true // fee not seen yet: the webhook calls again when it is
  const pseudo = parseCustomId(sub.custom_id).pseudo ?? '?'
  const to = PLAN_TIERS[sub.plan_id]?.name ?? sub.plan_id

  const claim = await withStore((s) => {
    const rec = s.subs[subId]
    if (!rec) return 'missing'
    if (rec.upgradeDone || rec.upgradeIssue) return 'done'
    if (rec.upgradeBusy && Date.now() - rec.upgradeBusy < 2 * 60_000) return 'busy'
    const old = s.subs[up.from]
    const taken = old?.upgradedTo ?? old?.upgradeClaim
    if (taken && taken !== subId) {
      rec.upgradeIssue = 'duplicate'
      grantUpgrade(s, subId)
      return 'duplicate'
    }
    rec.upgradeBusy = Date.now()
    if (old) old.upgradeClaim = subId
    return 'go'
  })
  if (claim === 'duplicate') {
    await notifyDiscord(`⚠️ **${pseudo}** a payé une 2e montée de grade (${subId}, ${to}) alors que ${up.from} était déjà remplacé : DEUX abonnements prélèvent. Grade donné ; résilie l'un des deux dans PayPal et rembourse la différence`)
  }
  if (claim !== 'go') return true

  /** Ends the claim: patch the new record, give the grade unless told not to. */
  const finish = (patch: (rec: SubRecord, s: Store) => void) => withStore((s) => {
    const rec = s.subs[subId]
    if (rec) { patch(rec, s); delete rec.upgradeBusy }
  })
  try {
    const old = await getSubscription(up.from) // throws on a PayPal error: retried later (claims released below)
    const from = old ? PLAN_TIERS[old.plan_id]?.name ?? old.plan_id : '?'
    // someone else's PayPal paid: never cancel the player's own subscription without him (he keeps both, he is told)
    if (!old || !old.subscriber?.payer_id || old.subscriber.payer_id !== sub.subscriber?.payer_id) {
      await finish((rec, s) => { rec.upgradeIssue = old ? 'payer' : 'old-unknown'; if (s.subs[up.from]?.upgradeClaim === subId) delete s.subs[up.from].upgradeClaim; grantUpgrade(s, subId) })
      await notifyDiscord(`⚠️ Montée de grade de **${pseudo}** vers **${to}** payée (${up.fee} €) ${old ? 'par un autre compte PayPal' : 'mais ancien abonnement introuvable'} : grade donné, mais l'ancien abonnement ${up.from} n'est PAS résilié, à vérifier (${subId})`)
      return true
    }
    // already ended (cancelled by the player himself, expired): nothing to cancel
    const cancelled = ['ACTIVE', 'SUSPENDED'].includes(old.status) ? await cancelSubscription(up.from, `Remplace par ${subId} (montee de grade ${from} -> ${to})`) : true
    if (!cancelled) {
      // PayPal refused: the old one is NOT marked replaced, it stays counted live in the panel and the owner is told
      await finish((rec, s) => { rec.upgradeIssue = 'cancel'; grantUpgrade(s, subId) })
      await notifyDiscord(`⚠️ **${pseudo}** passe à **${to}** (${up.fee} €, grade donné) mais PayPal a refusé de résilier l'ancien abonnement ${up.from} : résilie-le à la main pour éviter un double paiement (${subId})`)
      return true
    }
    await finish((rec, s) => {
      if (s.subs[up.from]) { s.subs[up.from].upgradedTo = subId; delete s.subs[up.from].upgradeClaim }
      rec.upgradeDone = true
      grantUpgrade(s, subId)
    })
    await notifyDiscord(`⬆️ **${pseudo}** passe de **${from}** à **${to}** (différence payée : ${up.fee} €) → grade envoyé au serveur ; ancien abonnement ${up.from} résilié, plus de double paiement (${subId})`)
    return true
  } catch (e) {
    // temporary failure (network, PayPal 5xx, token): release the claims so the next call (PayPal's retry) redoes it
    await withStore((s) => {
      const rec = s.subs[subId]
      if (rec) delete rec.upgradeBusy
      if (s.subs[up.from]?.upgradeClaim === subId) delete s.subs[up.from].upgradeClaim
    })
    throw e
  }
}

/** Queues the grade of an upgrade subscription (days until its first regular payment, seniority kept). */
function grantUpgrade(s: Store, subId: string) {
  const rec = s.subs[subId]
  if (rec?.pseudo && rec.tier) enqueue(s, { sub: subId, pseudo: rec.pseudo, action: 'set', tier: rec.tier, days: daysUntil(rec.nextBilling), months: monthsOf(s, rec.pseudo), reason: 'UPGRADE' })
}

/** Upgrades claimed by a call that crashed (restart, deploy) more than 2 min ago: finished again (game server poll). */
let lastStuckCheck = 0
export async function retryStuckUpgrades(): Promise<void> {
  if (Date.now() - lastStuckCheck < 60_000) return
  lastStuckCheck = Date.now()
  const ids = await readStore((s) => Object.values(s.subs)
    .filter((r) => r.upgradeBusy && Date.now() - r.upgradeBusy > 2 * 60_000 && !r.upgradeDone && !r.upgradeIssue)
    .map((r) => r.id))
  for (const id of ids) await finishUpgrade(id).catch(() => { /* still failing: next poll */ })
}

/** A new (not upgrade) subscription for a pseudo that already pays another one: the owner is told, once. */
const twinAlerted = new Set<string>()
export async function warnIfDoubleSub(subId: string): Promise<void> {
  if (twinAlerted.has(subId)) return
  const twin = await readStore((s) => {
    const rec = s.subs[subId]
    if (!rec?.pseudo || rec.status !== 'ACTIVE') return null
    const p = rec.pseudo.toLowerCase()
    return Object.values(s.subs).find((r) => r.id !== subId && r.pseudo?.toLowerCase() === p && r.status === 'ACTIVE' && !r.upgradedTo) ?? null
  })
  if (twin) {
    twinAlerted.add(subId)
    await notifyDiscord(`⚠️ **${twin.pseudo}** a maintenant DEUX abonnements actifs (${twin.id} ${PLAN_TIERS[twin.planId]?.name ?? ''} et ${subId}) : double paiement probable, vérifie et résilie l'un des deux`)
  }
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
