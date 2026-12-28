import type { PayPalSubscription } from './paypal'
import { promises as fs } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { H3Event } from 'h3'

// Grade subscriptions bought on the site → commands for the Ranks mod on the Minecraft server.
// PayPal (webhook, or the buyer's browser right after paying) tells us a subscription changed; we always re-read it from
// the PayPal API (never trust the caller), then queue "set <pseudo> <tier> <days>" for Ranks, which polls
// /api/ranks/pending, applies (online or offline player) and acknowledges with /api/ranks/ack.
// Store: one JSON file on the VPS (runtimeConfig.gradesDataFile, default .data/grade-orders.json, outside git).

// PayPal plan → in-game tier (same ids as components/GradesSection.vue)
export const PLAN_TIERS: Record<string, { tier: string; name: string; price: number }> = {
  'P-0MC85129CX493101DNHDRBOA': { tier: 'mecene', name: 'Mecene', price: 2.99 },
  'P-48M95932LE9502235NHDRDCY': { tier: 'bienfaiteur', name: 'Bienfaiteur', price: 5.99 },
  'P-3DT928258J300445TNHDRFMA': { tier: 'patron', name: 'Patron', price: 9.99 },
}

export const PSEUDO_RE = /^[A-Za-z0-9_]{3,16}$/
export const SUB_ID_RE = /^I-[A-Z0-9]{6,30}$/

const DAY = 86_400_000
/** Days of grade kept after the next billing date: a renewal paid a bit late never drops the grade. */
const GRACE_DAYS = 3
/** Acknowledged commands kept that long (history), then dropped. */
const KEEP_DONE_MS = 120 * DAY

export interface SubRecord {
  id: string
  pseudo: string | null
  planId: string
  tier: string | null
  status: string
  nextBilling: string | null
  sales: string[]
  createdAt: number
  updatedAt: number
  // details read from PayPal (admin dashboard)
  startTime?: string | null
  cycles?: number // billing cycles paid, as counted by PayPal
  lastPayment?: string | null
  payerName?: string | null
  payerEmail?: string | null
  unpaid?: boolean // PayPal "Impayés": a payment failed and is still owed (outstanding balance)
  upgradedTo?: string // replaced by this subscription (grade upgrade, server/utils/gradeUpgrade.ts): cancelled on purpose
  upgradeIssue?: string // upgrade not finished (different payer, cancel refused): the owner was told on Discord
  upgradeDone?: boolean // upgrade finished (old subscription cancelled, grade sent)
  upgradeBusy?: number // finishUpgrade working on it (claim, so two calls never cancel twice)
  upgradeClaim?: string // (old subscription) the upgrade subscription finishing it right now
}

/** A payment seen by the webhook (amounts in the plan currency; refunds negative). */
export interface PaymentRecord {
  id: string
  sub: string | null
  time: string
  gross: number
  fee: number
  currency: string
  kind: 'payment' | 'refund' | 'reversal'
  pseudo?: string // shop pack: who it was bought for
  source?: 'webhook' | 'check' // who told us (subscriptions): PayPal, or our own check (server/utils/paymentCheck.ts)
  item?: string // one-time shop pack (server/utils/shopPacks.ts), counted as income like the subscriptions
}

export interface GradeCommand {
  id: string
  sub: string
  pseudo: string
  action: 'set' | 'remove' | 'gift' | 'bomb' | 'superkey' // superkey: days = how many Super clefs (shop pack)
  tier?: string
  days?: number
  months?: number // months paid in all by this pseudo (Ranks seniority badge)
  friend?: string // gift: who receives the Mecene ('' = the buyer picks him in game)
  reason: string
  createdAt: number
  doneAt?: number
  ok?: boolean
  message?: string
}

export interface Store { subs: Record<string, SubRecord>; commands: GradeCommand[]; payments: Record<string, PaymentRecord> }

let cache: Store | null = null
let chain: Promise<unknown> = Promise.resolve()

function file(): string {
  return resolve(process.cwd(), useRuntimeConfig().gradesDataFile as string)
}

async function load(): Promise<Store> {
  if (cache) return cache
  try {
    const s = JSON.parse(await fs.readFile(file(), 'utf8'))
    cache = { subs: s.subs ?? {}, commands: s.commands ?? [], payments: s.payments ?? {} }
  } catch (e: any) {
    if (e?.code !== 'ENOENT') throw e // an unreadable file must not be silently replaced by an empty one
    cache = { subs: {}, commands: [], payments: {} }
  }
  return cache
}

async function save(s: Store) {
  const f = file()
  await fs.mkdir(dirname(f), { recursive: true })
  await fs.writeFile(f + '.tmp', JSON.stringify(s, null, 2))
  await fs.rename(f + '.tmp', f)
}

/** Runs fn with the store, one at a time (webhook, browser confirm and Ranks polls can overlap), then saves. */
export function withStore<T>(fn: (s: Store) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const s = await load()
    const out = await fn(s)
    const cut = Date.now() - KEEP_DONE_MS
    s.commands = s.commands.filter((c) => !c.doneAt || c.doneAt > cut)
    await save(s)
    return out
  })
  chain = run.catch(() => {})
  return run
}

export function readStore<T>(fn: (s: Store) => T): Promise<T> {
  const run = chain.then(async () => fn(await load()))
  chain = run.catch(() => {})
  return run
}

export function daysUntil(nextBilling: string | null): number {
  const t = nextBilling ? Date.parse(nextBilling) : NaN
  if (Number.isNaN(t)) return 30 + GRACE_DAYS
  return Math.min(400, Math.max(1, Math.ceil((t - Date.now()) / DAY) + GRACE_DAYS))
}

/** Queues a command; an unsent command of the same subscription is replaced (only the latest state matters). */
export function enqueue(s: Store, c: Omit<GradeCommand, 'id' | 'createdAt'>, id?: string) {
  // an unsent grade command of the same subscription is replaced (only the latest state matters); gifts and bombs are
  // kept, one per payment (their id is the payment id: Ranks refuses a second delivery of the same one)
  const perPayment = (a: GradeCommand['action']) => a === 'gift' || a === 'bomb' || a === 'superkey'
  if (!perPayment(c.action)) s.commands = s.commands.filter((o) => o.doneAt || o.sub !== c.sub || perPayment(o.action))
  else if (s.commands.some((o) => o.id === id)) return
  s.commands.push({ ...c, id: id ?? `${c.sub}-${Date.now().toString(36)}`, createdAt: Date.now() })
}

/** custom_id of a subscription: "pseudo" or "pseudo|friend" (Christmas gift field of the Patron card). */
export function parseCustomId(v?: string | null): { pseudo: string | null; friend: string | null } {
  const [p, f] = String(v ?? '').split('|')
  return { pseudo: PSEUDO_RE.test(p ?? '') ? p : null, friend: f && PSEUDO_RE.test(f) ? f : null }
}

/** Months paid in all by a pseudo, every subscription of his counted (gaps allowed): PayPal's billing cycles. */
export function monthsOf(s: Store, pseudo: string): number {
  const p = pseudo.toLowerCase()
  return Object.values(s.subs).filter((r) => r.pseudo?.toLowerCase() === p).reduce((n, r) => n + (r.cycles ?? 0), 0)
}

/** Merges what PayPal says about a subscription into its record (never queues anything). */
function storeDetails(s: Store, sub: PayPalSubscription, opts: { pseudo?: string; sale?: string } = {}): { rec: SubRecord; prev?: SubRecord } {
  const prev = s.subs[sub.id]
  const fromPayPal = parseCustomId(sub.custom_id).pseudo
  const name = sub.subscriber?.name
  const rec: SubRecord = {
    id: sub.id,
    pseudo: opts.pseudo ?? prev?.pseudo ?? fromPayPal,
    planId: sub.plan_id,
    tier: PLAN_TIERS[sub.plan_id]?.tier ?? null,
    status: sub.status,
    nextBilling: sub.billing_info?.next_billing_time ?? null,
    sales: [...new Set([...(prev?.sales ?? []), ...(opts.sale ? [opts.sale] : [])])].slice(-60),
    createdAt: prev?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
    startTime: sub.start_time ?? prev?.startTime ?? null,
    cycles: (sub.billing_info?.cycle_executions ?? []).reduce((n, c) => n + (c.cycles_completed ?? 0), 0),
    lastPayment: sub.billing_info?.last_payment?.time ?? prev?.lastPayment ?? null,
    payerName: name ? [name.given_name, name.surname].filter(Boolean).join(' ') : prev?.payerName ?? null,
    payerEmail: sub.subscriber?.email_address ?? prev?.payerEmail ?? null,
    unpaid: (sub.billing_info?.failed_payments_count ?? 0) > 0 || Number(sub.billing_info?.outstanding_balance?.value ?? 0) > 0,
    upgradedTo: prev?.upgradedTo,
    upgradeIssue: prev?.upgradeIssue,
    upgradeDone: prev?.upgradeDone,
    upgradeBusy: prev?.upgradeBusy,
    upgradeClaim: prev?.upgradeClaim,
  }
  s.subs[sub.id] = rec
  return { rec, prev }
}

/** Re-reads subscriptions from PayPal for the admin dashboard (no grade command). */
export async function refreshDetails(ids: string[]) {
  const subs: PayPalSubscription[] = []
  for (let i = 0; i < ids.length; i += 4) { // a few at a time: PayPal rate limits
    const got = await Promise.all(ids.slice(i, i + 4).map((id) => getSubscription(id).catch(() => null)))
    for (const g of got) if (g) subs.push(g)
  }
  if (subs.length) await withStore((s) => { for (const sub of subs) storeDetails(s, sub) })
  return subs.length
}

/**
 * Re-reads the subscription from PayPal and queues what Ranks must do. ACTIVE → grade until the next billing date
 * (+ grace); CANCELLED / SUSPENDED / EXPIRED → nothing (the grade already given ends by itself at the end of the paid
 * period). `pseudo` links a subscription made without one (old subscribers, staff command).
 */
export async function syncSubscription(subId: string, reason: string, opts: { pseudo?: string; sale?: string } = {}) {
  const sub = await getSubscription(subId)
  if (!sub) return { ok: false as const, error: 'unknown subscription' }

  return withStore((s) => {
    const { rec, prev } = storeDetails(s, sub, opts)
    let queued: GradeCommand | null = null
    // an upgrade subscription gets its grade from finishUpgrade, once the difference is seen paid (gradeUpgrade.ts)
    // (upgrades finished before the upgradeDone flag existed: their old subscription points to them)
    const upgradePending = /\|up:I-/.test(sub.custom_id ?? '') && !rec.upgradeDone && !rec.upgradeIssue && !Object.values(s.subs).some((r) => r.upgradedTo === sub.id)
    if (sub.status === 'ACTIVE' && rec.pseudo && rec.tier && !upgradePending) {
      enqueue(s, { sub: subId, pseudo: rec.pseudo, action: 'set', tier: rec.tier, days: daysUntil(rec.nextBilling), months: monthsOf(s, rec.pseudo), reason })
      queued = s.commands[s.commands.length - 1]
    }
    return { ok: true as const, rec, isNew: !prev, statusChanged: prev?.status !== rec.status, queued }
  })
}

/**
 * Resource bombs of the month: every grade payment (new subscription or renewal) gives bombs in game, cumulative by grade
 * (Mecene: 1 Petite; Bienfaiteur: + 1 Moyenne; Patron: + 1 Grosse); the kind is chosen when one is set off (/bombe lancer,
 * Ranks ResourceBombService). One command per payment and power (Ranks refuses a replayed id).
 */
export async function maybeBomb(subId: string, saleId: string) {
  const sub = await getSubscription(subId)
  const powers = sub ? GRADE_BOMBS[PLAN_TIERS[sub.plan_id]?.tier ?? ''] : undefined
  if (!powers?.length) return null
  return withStore((s) => {
    const rec = s.subs[subId]
    if (!rec?.pseudo) return null // unlinked subscription: the staff gives them by hand (/bombe admin donner)
    for (const power of powers)
      enqueue(s, { sub: subId, pseudo: rec.pseudo, action: 'bomb', tier: power, days: 1, reason: 'BOMBE' }, `bomb-${saleId}-${power}`)
    return { pseudo: rec.pseudo, powers }
  })
}

/**
 * Christmas offer: a Patron payment (new subscription or renewal) inside the promo window gives one month of Mecene to
 * a friend (named on the site, else picked in game by the buyer). One gift per payment id.
 */
export async function maybeGift(subId: string, saleId: string, paidAt: string) {
  const promo = await getPromo()
  const t = Date.parse(paidAt)
  if (!promo.enabled || !(t >= Date.parse(promo.start)) || !(t < Date.parse(promo.end) + 86_400_000)) return null
  const sub = await getSubscription(subId)
  if (!sub || PLAN_TIERS[sub.plan_id]?.tier !== 'patron') return null
  const { friend } = parseCustomId(sub.custom_id)
  return withStore((s) => {
    const rec = s.subs[subId]
    if (!rec?.pseudo) return null // gift waits for the subscription to be linked (staff is told on Discord)
    enqueue(s, { sub: subId, pseudo: rec.pseudo, action: 'gift', days: 30, friend: friend ?? '', reason: 'NOEL' }, `gift-${saleId}`)
    return { pseudo: rec.pseudo, friend }
  })
}

/** Keeps the amount of a payment / refund seen by the webhook (admin dashboard, even without Transaction Search). */
export function recordPayment(p: PaymentRecord) {
  return withStore((s) => { s.payments[p.id] = p })
}

/** Refund / reversal of a payment: the grade is taken back at once. */
export function revokeForSale(saleId: string, reason: string) {
  return withStore((s) => {
    const rec = Object.values(s.subs).find((r) => r.sales.includes(saleId))
    if (!rec?.pseudo) return null
    enqueue(s, { sub: rec.id, pseudo: rec.pseudo, action: 'remove', reason })
    return rec
  })
}

/** Ranks authenticates with "Authorization: Bearer <NUXT_RANKS_TOKEN>". */
export function requireRanksToken(event: H3Event) {
  const expected = useRuntimeConfig().ranksToken as string
  const got = getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  if (!expected || got.length !== expected.length || !timingSafeEq(got, expected)) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
}

function timingSafeEq(a: string, b: string): boolean {
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

/** Optional staff notice in a Discord channel (NUXT_DISCORD_GRADES_WEBHOOK); never blocks or fails the caller. */
export async function notifyDiscord(text: string) {
  const url = useRuntimeConfig().discordGradesWebhook as string
  if (!url) return
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.slice(0, 1900), allowed_mentions: { parse: [] } }),
    })
  } catch { /* Discord down: the order is stored anyway */ }
}

export function tierName(rec: { planId: string }): string {
  return PLAN_TIERS[rec.planId]?.name ?? rec.planId
}
