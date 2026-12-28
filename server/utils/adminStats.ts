import { promises as fs } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { PayPalTxn } from './paypal'
import type { Store } from './gradeOrders'
// explicit: the auto-import dropped it once (dashboard "PLAN_TIERS is not defined", 2026-12-10)
import { PLAN_TIERS } from './gradeOrders'
import type { ShopPack } from './shopPacks'

// Admin dashboard figures: PayPal transaction history (Transaction Search API, cached month by month in
// .data/paypal-transactions.json; closed months are never fetched again) + payments seen by the webhook + subscription
// details (PayPal) + grade commands (Ranks).

const MIN = 60_000
const DAY = 86_400_000

interface MonthCache { fetchedAt: number; final: boolean; txns: PayPalTxn[] }
interface TxnCache { months: Record<string, MonthCache>; error?: { status: number; message: string; at: number } | null }

let cache: TxnCache | null = null
let syncing: Promise<void> | null = null
let lastRanksPoll = 0
const startedAt = Date.now() // the last poll is kept in memory: just after a restart, "no contact" is not a failure

export function markRanksPoll() { lastRanksPoll = Date.now() }

function file() {
  return resolve(process.cwd(), dirname(useRuntimeConfig().gradesDataFile as string), 'paypal-transactions.json')
}

async function load(): Promise<TxnCache> {
  if (cache) return cache
  try { cache = JSON.parse(await fs.readFile(file(), 'utf8')) } catch { cache = { months: {} } }
  return cache!
}

async function save() {
  await fs.mkdir(dirname(file()), { recursive: true })
  await fs.writeFile(file() + '.tmp', JSON.stringify(cache))
  await fs.rename(file() + '.tmp', file())
}

/** "2026-12" in Paris time (the month a French admin expects). */
const parisMonth = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' })
export function monthOf(iso: string | number | Date): string {
  return parisMonth.format(new Date(iso)).slice(0, 7)
}
const parisDay = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', day: 'numeric' })
/** Day of the month (1-31) in Paris time. */
function dayOf(iso: string | number | Date): number {
  return Number(parisDay.format(new Date(iso)))
}

function utcMonths(from: string, until: Date): string[] {
  const out: string[] = []
  let [y, m] = from.split('-').map(Number)
  const endKey = until.getUTCFullYear() * 12 + until.getUTCMonth()
  while (y * 12 + (m - 1) <= endKey) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) { m = 1; y++ }
  }
  return out
}

/** Fetches the months not cached yet, and the recent ones when stale (15 min, or now when forced). */
export function syncTransactions(force = false): Promise<void> {
  if (syncing) return syncing
  syncing = (async () => {
    const c = await load()
    const now = new Date()
    const start = (useRuntimeConfig().paypalHistoryStart as string) || '2025-01'
    for (const key of utcMonths(start, now)) {
      const m = c.months[key]
      if (m?.final) continue
      if (m && !force && Date.now() - m.fetchedAt < 15 * MIN) continue
      const [y, mo] = key.split('-').map(Number)
      const from = new Date(Date.UTC(y, mo - 1, 1))
      const monthEnd = new Date(Date.UTC(y, mo, 1) - 1000)
      const to = monthEnd < now ? monthEnd : new Date(now.getTime() - MIN)
      try {
        const txns = await searchTransactions(from, to)
        c.months[key] = { fetchedAt: Date.now(), final: monthEnd.getTime() < Date.now() - 4 * DAY, txns }
        c.error = null
      } catch (e: any) {
        c.error = { status: e?.status ?? 0, message: String(e?.message ?? e), at: Date.now() }
        break // 403 (feature off) or PayPal down: keep what we have
      }
    }
    await save()
  })().finally(() => { syncing = null })
  return syncing
}

/** Subscriptions paid since a date according to PayPal's history (server/utils/paymentCheck.ts). */
export async function recentSubRefs(since: number): Promise<string[]> {
  const c = await load()
  return [...new Set(Object.values(c.months).flatMap((m) => m.txns)
    .filter((t) => t.ref?.startsWith('I-') && t.status === 'S' && t.gross > 0 && Date.parse(t.time) >= since).map((t) => t.ref!))]
}

/** Subscription a transaction belongs to: its own I-... reference, or (refund) the one of the payment it refunds. */
function subOf(t: PayPalTxn, byId: Map<string, PayPalTxn>): string | null {
  if (t.ref?.startsWith('I-')) return t.ref
  const orig = t.ref ? byId.get(t.ref) : undefined
  return orig?.ref?.startsWith('I-') ? orig.ref : null
}

/** Why a transaction is (not) counted as subscription money: null = counted. */
function ignoredReason(t: PayPalTxn, sub: string | null, shop?: Set<string>): string | null {
  if (shop?.has(t.id)) return t.status === 'S' || t.status === 'P' ? null : `statut PayPal « ${t.status} »` // shop pack (one-time)
  if (t.status !== 'S') return `statut PayPal « ${({ P: 'en attente', V: 'annulé', D: 'refusé' } as Record<string, string>)[t.status] ?? t.status} »`
  if (!sub && t.event !== 'T0002') return 'pas un paiement d\'abonnement'
  return null
}

interface Pay { id: string; sub: string | null; time: string; gross: number; fee: number; currency: string; refund: boolean; estimated?: boolean; shop?: boolean; item?: string; pseudo?: string }

/** Capture ids of the one-time shop packs (server/utils/shopPacks.ts): income too, without a subscription. */
function shopIds(store: Store): Set<string> {
  return new Set(Object.values(store.payments).filter((p) => p.item).map((p) => p.id))
}

/** PayPal's standard French rate, only for payments rebuilt from a subscription (no real amount known). */
const estFee = (gross: number) => Math.round((gross * 0.029 + 0.35) * 100) / 100

function addMonths(iso: string, n: number): string {
  const d = new Date(iso)
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + n)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, last))
  return d.toISOString()
}

/** Everything the dashboard shows, from the caches (no PayPal call here except missing subscription details). */
export async function dashboard(force = false) {
  // PayPal history: first load waits, later loads refresh in the background
  const c = await load()
  if (force || !Object.keys(c.months).length) await syncTransactions(force)
  else syncTransactions().catch(() => {})

  // payments: Transaction Search, completed by what the webhook saw
  const txns = Object.values(c.months).flatMap((m) => m.txns)
  const byId = new Map(txns.map((t) => [t.id, t]))
  const pays = new Map<string, Pay>()
  const store = await readStore((s) => JSON.parse(JSON.stringify(s)) as Store)
  const shop = shopIds(store)
  for (const t of txns) {
    const sub = subOf(t, byId)
    if (ignoredReason(t, sub, shop)) continue // only completed subscription and shop money here (detail: monthDetail)
    pays.set(t.id, { id: t.id, sub, time: t.time, gross: t.gross, fee: t.fee, currency: t.currency, refund: t.gross < 0, shop: shop.has(t.id), item: store.payments[t.id]?.item, pseudo: store.payments[t.id]?.pseudo })
  }
  for (const p of Object.values(store.payments)) {
    if (!pays.has(p.id)) pays.set(p.id, { id: p.id, sub: p.sub, time: p.time, gross: p.gross, fee: p.fee, currency: p.currency, refund: p.gross < 0, shop: !!p.item, item: p.item, pseudo: p.pseudo })
  }

  // subscriptions known from payments but never read: details from PayPal (pseudo unknown until linked)
  const subIds = new Set<string>([...Object.keys(store.subs), ...[...pays.values()].map((p) => p.sub).filter((x): x is string => !!x)])
  const stale = [...subIds].filter((id) => {
    const r = store.subs[id]
    return !r || r.cycles === undefined || Date.now() - r.updatedAt > (force ? 5 * MIN : 6 * 3600_000)
  }).slice(0, 40)
  if (stale.length) {
    await refreshDetails(stale)
    Object.assign(store.subs, await readStore((s) => JSON.parse(JSON.stringify(s.subs))))
  }

  // payments PayPal counted (billing cycles) but that no history shows yet (Transaction Search off): rebuilt one per month
  // from the start date at the plan price, flagged as estimated. Once the real history is readable, NOTHING is rebuilt
  // (owner saw rebuilt and real payments added up, 2026-12-01).
  const historyOk = !c.error && Object.keys(c.months).length > 0
  if (!historyOk) {
    const realBySub = new Map<string, Set<string>>()
    for (const p of pays.values()) {
      if (!p.sub || p.refund) continue
      const set = realBySub.get(p.sub) ?? new Set<string>()
      set.add(monthOf(p.time))
      realBySub.set(p.sub, set)
    }
    for (const r of Object.values(store.subs)) {
      const price = PLAN_TIERS[r.planId]?.price
      const cycles = r.cycles ?? 0
      if (!price || !r.startTime || cycles <= 0) continue
      const real = realBySub.get(r.id) ?? new Set<string>()
      let missing = cycles - real.size
      for (let k = 0; k < cycles + 2 && missing > 0; k++) {
        const t = addMonths(r.startTime, k)
        if (Date.parse(t) > Date.now()) break
        if (real.has(monthOf(t))) continue
        pays.set(`est-${r.id}-${k}`, { id: `est-${r.id}-${k}`, sub: r.id, time: t, gross: price, fee: estFee(price), currency: 'EUR', refund: false, estimated: true })
        missing--
      }
    }
  }

  // money per month (Paris time), current month and the 11 before
  const nowKey = monthOf(Date.now())
  const keys: string[] = []
  {
    const [y, m] = nowKey.split('-').map(Number)
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 15))
      keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
    }
  }
  const months = Object.fromEntries(keys.map((k) => [k, { month: k, gross: 0, fee: 0, net: 0, payments: 0, refunds: 0, estimated: 0, shopGross: 0, shopFee: 0, shopNet: 0, shopPayments: 0 }]))
  // net money per day of this month and of the previous one (dashboard: day-by-day curve, "same date last month")
  const prevKeyD = keys[keys.length - 2]
  const days = { this: Array(31).fill(0) as number[], prev: Array(31).fill(0) as number[] }
  for (const p of pays.values()) {
    const k = monthOf(p.time)
    const m = months[k]
    if (!m || p.currency !== 'EUR') continue
    if (k === nowKey || k === prevKeyD) days[k === nowKey ? 'this' : 'prev'][dayOf(p.time) - 1] += p.gross - p.fee
    m.gross += p.gross
    m.fee += p.fee
    if (p.refund) m.refunds++
    else m.payments++
    if (p.estimated) m.estimated++
    if (p.shop) { // shop items (Super clefs, bombs): also counted apart, the grades are the rest
      m.shopGross += p.gross
      m.shopFee += p.fee
      if (!p.refund) m.shopPayments++
    }
  }
  for (const m of Object.values(months)) {
    m.gross = round(m.gross); m.fee = round(m.fee); m.net = round(m.gross - m.fee)
    m.shopGross = round(m.shopGross); m.shopFee = round(m.shopFee); m.shopNet = round(m.shopGross - m.shopFee)
  }

  // shop purchases of the current month, by kind, with their delivery in game (Ranks command `${kind}-${capture id}`)
  const cmdById = new Map(store.commands.map((x) => [x.id, x]))
  const shopKinds = { superkey: { purchases: 0, units: 0, net: 0 }, bomb: { purchases: 0, units: 0, net: 0 } }
  const shopPurchases = [...pays.values()]
    .filter((p) => p.shop && !p.refund && monthOf(p.time) === nowKey)
    .sort((a, b) => b.time.localeCompare(a.time))
    .map((p) => {
      const pack = p.item ? SHOP_PACKS[p.item] : undefined
      const k = pack ? shopKinds[pack.kind] : undefined
      if (pack && k) { k.purchases++; k.units += pack.count; k.net += p.gross - p.fee }
      const cmd = pack ? cmdById.get(`${pack.kind}-${p.id}`) : undefined
      return {
        id: p.id, time: p.time, pseudo: p.pseudo ?? null, item: p.item ?? null, kind: pack?.kind ?? null,
        label: pack ? itemLabel(pack) : p.item ?? '?', gross: p.gross,
        delivery: !cmd ? null : !cmd.doneAt ? 'pending' : cmd.ok ? 'done' : 'failed', message: cmd?.message ?? null,
      }
    })
  for (const k of Object.values(shopKinds)) k.net = round(k.net)

  // one row per subscription
  const perSub = new Map<string, { paid: number; total: number; first: string | null; last: string | null; list: { time: string; gross: number; refund: boolean; estimated: boolean }[] }>()
  for (const p of pays.values()) {
    if (!p.sub) continue
    const a = perSub.get(p.sub) ?? { paid: 0, total: 0, first: null, last: null, list: [] }
    a.total += p.gross
    a.list.push({ time: p.time, gross: p.gross, refund: p.refund, estimated: !!p.estimated })
    if (!p.refund) {
      a.paid++
      if (!a.first || p.time < a.first) a.first = p.time
      if (!a.last || p.time > a.last) a.last = p.time
    }
    perSub.set(p.sub, a)
  }
  const upFrom = new Map<string, string>() // new subscription -> grade it was upgraded from
  for (const r of Object.values(store.subs)) if (r.upgradedTo) upFrom.set(r.upgradedTo, PLAN_TIERS[r.planId]?.name ?? r.planId)
  const rank: Record<string, number> = { ACTIVE: 0, SUSPENDED: 1, APPROVED: 2, APPROVAL_PENDING: 3, CANCELLED: 4, EXPIRED: 5 }
  const subscribers = [...subIds].map((id) => {
    const r = store.subs[id]
    const a = perSub.get(id)
    const plan = r ? PLAN_TIERS[r.planId] : undefined
    return {
      id,
      pseudo: r?.pseudo ?? null,
      tier: plan?.name ?? r?.planId ?? '?',
      price: plan?.price ?? 0,
      status: r?.status ?? 'UNKNOWN',
      since: r?.startTime ?? a?.first ?? null,
      months: Math.max(r?.cycles ?? 0, a?.paid ?? 0),
      total: round(a?.total ?? 0),
      lastPayment: a?.last ?? r?.lastPayment ?? null,
      nextBilling: r?.status === 'ACTIVE' ? r?.nextBilling ?? null : null,
      payerName: r?.payerName ?? null,
      payerEmail: r?.payerEmail ?? null,
      // grade upgrades (server/utils/gradeUpgrade.ts): the old subscription points to the new one
      upgradedTo: r?.upgradedTo ?? null,
      upgradedFrom: upFrom.get(id) ?? null,
      upgradeIssue: r?.upgradeIssue ?? null,
      // the subscriber's card in the panel: last payments, newest first
      payments: (a?.list ?? []).sort((x, y) => y.time.localeCompare(x.time)).slice(0, 6),
      unpaid: !!r?.unpaid,
    }
  }).sort((x, y) => (rank[x.status] ?? 9) - (rank[y.status] ?? 9) || y.price - x.price || (x.since ?? '').localeCompare(y.since ?? ''))

  const active = subscribers.filter((s) => s.status === 'ACTIVE' && !s.upgradedTo) // replaced by an upgrade: not counted
  const paying = active.filter((s) => !s.unpaid) // PayPal "Impayés" stay ACTIVE while it retries: not counted as income
  const byTier: Record<string, number> = { Mecene: 0, Bienfaiteur: 0, Patron: 0 }
  for (const s of active) byTier[s.tier] = (byTier[s.tier] ?? 0) + 1
  const commands = [...store.commands].sort((a, b) => b.createdAt - a.createdAt)
  const prevKey = keys[keys.length - 2]

  return {
    generatedAt: Date.now(),
    thisMonth: months[nowKey],
    prevMonth: months[prevKey],
    months: keys.map((k) => months[k]),
    shop: { kinds: shopKinds, purchases: shopPurchases.slice(0, 50) },
    days: { this: days.this.map(round), prev: days.prev.map(round) },
    mrr: round(paying.reduce((n, s) => n + s.price, 0)),
    mrrNet: round(paying.reduce((n, s) => n + s.price - estFee(s.price), 0)), // after PayPal's standard fees
    unpaidCount: active.length - paying.length,
    activeCount: active.length,
    byTier,
    unlinked: active.filter((s) => !s.pseudo).length,
    subscribers,
    owedBombs: owedBombs(store),
    paymentCheck: paymentCheckState(store),
    pendingCommands: commands.filter((x) => !x.doneAt).length,
    commands: commands.slice(0, 30),
    ranksLastPoll: lastRanksPoll || null,
    siteStartedAt: startedAt,
    paypal: {
      syncedAt: Math.max(0, ...Object.values(c.months).map((m) => m.fetchedAt)) || null,
      historyFrom: (useRuntimeConfig().paypalHistoryStart as string) || '2025-01',
      historyOk,
      transactions: pays.size,
      unmatched: [...pays.values()].filter((p) => !p.sub && !p.estimated && !p.shop).length, // subscription money not tied to a subscription
      error: c.error ?? null,
    },
  }
}

function round(n: number) { return Math.round(n * 100) / 100 }

/** "Boutique : 4 Super clefs" for the month detail (column Grade). */
function shopTier(item?: string) {
  const pack = item ? SHOP_PACKS[item] : undefined
  return pack ? `Boutique : ${itemLabel(pack)}` : `Boutique (${item ?? '?'})`
}

/** "4 Super clefs", "3 bombes moyennes". */
function itemLabel(pack: ShopPack) {
  const s = pack.count > 1 ? 's' : ''
  return pack.kind === 'superkey' ? shopPackLabel(pack) : `${pack.count} bombe${s} ${pack.power}${s}`
}

/**
 * Every PayPal transaction of a month (Paris time) with what the dashboard does with it: counted (subscription money)
 * or ignored and why - the "click a bar" detail of the admin panel, to explain a monthly figure.
 */
export async function monthDetail(month: string) {
  const c = await load()
  const all = Object.values(c.months).flatMap((m) => m.txns)
  const byId = new Map(all.map((t) => [t.id, t]))
  const store = await readStore((s) => JSON.parse(JSON.stringify(s)) as Store)
  const who = (sub: string | null) => (sub ? store.subs[sub] : undefined)
  const shop = shopIds(store)
  const rows = all.filter((t) => monthOf(t.time) === month).map((t) => {
    const sub = subOf(t, byId)
    const reason = ignoredReason(t, sub, shop)
    return {
      id: t.id, time: t.time, sub, pseudo: who(sub)?.pseudo ?? store.payments[t.id]?.pseudo ?? null, payer: t.payer ?? who(sub)?.payerName ?? null,
      tier: shop.has(t.id) ? shopTier(store.payments[t.id]?.item) : who(sub) ? PLAN_TIERS[who(sub)!.planId]?.name ?? null : null,
      event: t.event, status: t.status, gross: t.gross, fee: t.fee, currency: t.currency, counted: !reason, reason, source: 'PayPal',
    }
  })
  // payments only the webhook saw (not in the history yet: PayPal's history lags a few hours)
  for (const p of Object.values(store.payments)) {
    if (monthOf(p.time) !== month || byId.has(p.id)) continue
    rows.push({
      id: p.id, time: p.time, sub: p.sub, pseudo: who(p.sub)?.pseudo ?? p.pseudo ?? null, payer: who(p.sub)?.payerName ?? null,
      tier: p.item ? shopTier(p.item) : who(p.sub) ? PLAN_TIERS[who(p.sub)!.planId]?.name ?? null : null,
      event: p.kind === 'payment' ? 'T0002' : 'T1107', status: 'S', gross: p.gross, fee: p.fee, currency: p.currency,
      counted: true, reason: null, source: 'webhook',
    })
  }
  rows.sort((a, b) => a.time.localeCompare(b.time))
  // active subscriptions with no counted payment this month (did not pay, or paid another month)
  const paid = new Set(rows.filter((r) => r.counted && r.sub && r.gross > 0).map((r) => r.sub))
  const notPaid = Object.values(store.subs).filter((r) => r.status === 'ACTIVE' && !paid.has(r.id)).map((r) => ({
    sub: r.id, pseudo: r.pseudo, payer: r.payerName ?? null, tier: PLAN_TIERS[r.planId]?.name ?? null,
    since: r.startTime ?? null, lastPayment: r.lastPayment ?? null,
  }))
  return { month, historyOk: !c.error, rows, notPaid }
}
