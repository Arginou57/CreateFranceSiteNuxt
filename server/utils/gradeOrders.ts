import { promises as fs } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { H3Event } from 'h3'

// Grade subscriptions bought on the site → commands for the Ranks mod on the Minecraft server.
// PayPal (webhook, or the buyer's browser right after paying) tells us a subscription changed; we always re-read it from
// the PayPal API (never trust the caller), then queue "set <pseudo> <tier> <days>" for Ranks, which polls
// /api/ranks/pending, applies (online or offline player) and acknowledges with /api/ranks/ack.
// Store: one JSON file on the VPS (runtimeConfig.gradesDataFile, default .data/grade-orders.json, outside git).

// PayPal plan → in-game tier (same ids as components/GradesSection.vue)
export const PLAN_TIERS: Record<string, { tier: string; name: string }> = {
  'P-0MC85129CX493101DNHDRBOA': { tier: 'mecene', name: 'Mecene' },
  'P-48M95932LE9502235NHDRDCY': { tier: 'bienfaiteur', name: 'Bienfaiteur' },
  'P-3DT928258J300445TNHDRFMA': { tier: 'patron', name: 'Patron' },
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
}

export interface GradeCommand {
  id: string
  sub: string
  pseudo: string
  action: 'set' | 'remove'
  tier?: string
  days?: number
  reason: string
  createdAt: number
  doneAt?: number
  ok?: boolean
  message?: string
}

interface Store { subs: Record<string, SubRecord>; commands: GradeCommand[] }

let cache: Store | null = null
let chain: Promise<unknown> = Promise.resolve()

function file(): string {
  return resolve(process.cwd(), useRuntimeConfig().gradesDataFile as string)
}

async function load(): Promise<Store> {
  if (cache) return cache
  try {
    const s = JSON.parse(await fs.readFile(file(), 'utf8'))
    cache = { subs: s.subs ?? {}, commands: s.commands ?? [] }
  } catch (e: any) {
    if (e?.code !== 'ENOENT') throw e // an unreadable file must not be silently replaced by an empty one
    cache = { subs: {}, commands: [] }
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

function daysUntil(nextBilling: string | null): number {
  const t = nextBilling ? Date.parse(nextBilling) : NaN
  if (Number.isNaN(t)) return 30 + GRACE_DAYS
  return Math.min(400, Math.max(1, Math.ceil((t - Date.now()) / DAY) + GRACE_DAYS))
}

/** Queues a command; an unsent command of the same subscription is replaced (only the latest state matters). */
function enqueue(s: Store, c: Omit<GradeCommand, 'id' | 'createdAt'>) {
  s.commands = s.commands.filter((o) => o.doneAt || o.sub !== c.sub)
  s.commands.push({ ...c, id: `${c.sub}-${Date.now().toString(36)}`, createdAt: Date.now() })
}

/**
 * Re-reads the subscription from PayPal and queues what Ranks must do. ACTIVE → grade until the next billing date
 * (+ grace); CANCELLED / SUSPENDED / EXPIRED → nothing (the grade already given ends by itself at the end of the paid
 * period). `pseudo` links a subscription made without one (old subscribers, staff command).
 */
export async function syncSubscription(subId: string, reason: string, opts: { pseudo?: string; sale?: string } = {}) {
  const sub = await getSubscription(subId)
  if (!sub) return { ok: false as const, error: 'unknown subscription' }
  const plan = PLAN_TIERS[sub.plan_id]
  const fromPayPal = sub.custom_id && PSEUDO_RE.test(sub.custom_id) ? sub.custom_id : null

  return withStore((s) => {
    const prev = s.subs[subId]
    const pseudo = opts.pseudo ?? prev?.pseudo ?? fromPayPal
    const rec: SubRecord = {
      id: subId,
      pseudo,
      planId: sub.plan_id,
      tier: plan?.tier ?? null,
      status: sub.status,
      nextBilling: sub.billing_info?.next_billing_time ?? null,
      sales: [...new Set([...(prev?.sales ?? []), ...(opts.sale ? [opts.sale] : [])])].slice(-60),
      createdAt: prev?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    }
    s.subs[subId] = rec
    let queued: GradeCommand | null = null
    if (sub.status === 'ACTIVE' && pseudo && rec.tier) {
      enqueue(s, { sub: subId, pseudo, action: 'set', tier: rec.tier, days: daysUntil(rec.nextBilling), reason })
      queued = s.commands[s.commands.length - 1]
    }
    return { ok: true as const, rec, isNew: !prev, statusChanged: prev?.status !== rec.status, queued }
  })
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
