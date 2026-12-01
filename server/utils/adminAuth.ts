import { promises as fs } from 'node:fs'
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import type { H3Event } from 'h3'

// Admin panel (/panel) access: one password. The first one comes from NUXT_ADMIN_PASSWORD (GitHub Actions secret);
// once changed from the panel, its scrypt hash in .data/admin.json wins. Session = signed cookie (HMAC, 7 days),
// invalidated by every password or 2FA change. Login attempts are limited per IP.
// 2FA: TOTP (RFC 6238, the 6-digit codes of Google Authenticator / Authy / Microsoft Authenticator), set up from the
// panel with a QR code. Lost phone: on the VPS, delete "totp" from .data/admin.json and restart the site.

const COOKIE = 'cf_admin'
const SESSION_MS = 7 * 86_400_000
const MAX_FAILS = 8
const FAIL_WINDOW_MS = 15 * 60_000

interface AdminFile {
  hash?: string
  salt?: string
  version: number
  secret: string
  totp?: string // base32 secret, 2FA on
  totpPending?: string // shown as a QR code, waiting for a first valid code
  totpLast?: number // last accepted time step (a code works once)
  monthlyCost?: number // server costs per month, the panel's "ligne rouge" (euros)
  publicGoal?: number // monthly goal shown to players on the site (euros, net)
  promo?: Promo // Christmas offer: Patron payment = 1 month of Mecene for a friend
}

export interface Promo { enabled: boolean; start: string; end: string }

let state: AdminFile | null = null
const fails = new Map<string, { n: number; since: number }>()

function file(): string {
  return resolve(process.cwd(), dirname(useRuntimeConfig().gradesDataFile as string), 'admin.json')
}

async function load(): Promise<AdminFile> {
  if (state) return state
  try {
    state = JSON.parse(await fs.readFile(file(), 'utf8'))
  } catch (e: any) {
    if (e?.code !== 'ENOENT') throw e
    state = { version: 1, secret: randomBytes(32).toString('hex') }
    await save()
  }
  return state!
}

async function save() {
  await fs.mkdir(dirname(file()), { recursive: true })
  await fs.writeFile(file() + '.tmp', JSON.stringify(state, null, 2), { mode: 0o600 })
  await fs.rename(file() + '.tmp', file())
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

async function passwordOk(pw: string): Promise<boolean> {
  const s = await load()
  if (s.hash && s.salt) return sameText(scryptSync(pw, s.salt, 64).toString('hex'), s.hash)
  const env = (useRuntimeConfig().adminPassword as string) || ''
  return env.length > 0 && sameText(pw, env)
}

/** Monthly server costs the subscriptions must cover (owner figure 2026-12-01: 135 €). */
export async function getMonthlyCost(): Promise<number> {
  return (await load()).monthlyCost ?? 135
}

export async function setMonthlyCost(n: number) {
  const s = await load()
  s.monthlyCost = Math.round(n * 100) / 100
  await save()
}

/** Christmas offer window (dates YYYY-MM-DD, end included). Off until the owner switches it on in the panel. */
export async function getPromo(): Promise<Promo> {
  return (await load()).promo ?? { enabled: false, start: '2026-12-01', end: '2027-01-06' }
}

export async function setPromo(p: Promo) {
  const s = await load()
  s.promo = p
  await save()
}

/** Monthly goal shown on the site (owner 2026-12-01: 165 €, above the 135 € of real costs). */
export async function getPublicGoal(): Promise<number> {
  return (await load()).publicGoal ?? 165
}

export async function setPublicGoal(n: number) {
  const s = await load()
  s.publicGoal = Math.round(n * 100) / 100
  await save()
}

export async function adminConfigured(): Promise<boolean> {
  const s = await load()
  return !!(s.hash || useRuntimeConfig().adminPassword)
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

/** 'ok', 'bad' (password or code wrong), 'code' (password right, 2FA code still needed). */
export async function adminLogin(event: H3Event, pw: string, code?: string): Promise<'ok' | 'bad' | 'code'> {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const f = fails.get(ip)
  const now = Date.now()
  if (f && now - f.since < FAIL_WINDOW_MS && f.n >= MAX_FAILS) {
    throw createError({ statusCode: 429, statusMessage: 'Trop d\'essais, réessayez dans 15 minutes' })
  }
  const s = await load()
  const pwOk = await passwordOk(pw)
  if (pwOk && s.totp && !code) return 'code'
  if (!pwOk || (s.totp && !(await useTotp(s.totp, code!)))) {
    const cur = f && now - f.since < FAIL_WINDOW_MS ? f : { n: 0, since: now }
    cur.n++
    fails.set(ip, cur)
    console.warn(`[admin] failed login from ${ip} (${cur.n})`)
    return 'bad'
  }
  fails.delete(ip)
  await startSession(event)
  return 'ok'
}

async function startSession(event: H3Event) {
  const s = await load()
  const now = Date.now()
  const payload = Buffer.from(JSON.stringify({ exp: now + SESSION_MS, v: s.version })).toString('base64url')
  setCookie(event, COOKIE, `${payload}.${sign(payload, s.secret)}`, {
    httpOnly: true, secure: !import.meta.dev, sameSite: 'strict', path: '/', maxAge: SESSION_MS / 1000,
  })
}

export function adminLogout(event: H3Event) {
  deleteCookie(event, COOKIE, { path: '/' })
}

export async function isAdmin(event: H3Event): Promise<boolean> {
  const raw = getCookie(event, COOKIE) ?? ''
  const [payload, sig] = raw.split('.')
  if (!payload || !sig) return false
  const s = await load()
  if (!sameText(sig, sign(payload, s.secret))) return false
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString())
    return p.exp > Date.now() && p.v === s.version
  } catch {
    return false
  }
}

export async function requireAdmin(event: H3Event) {
  if (!(await isAdmin(event))) throw createError({ statusCode: 401, statusMessage: 'Non connecté' })
}

/** New password: stored hashed, every open session (other browsers included) is logged out, this one gets a new cookie. */
export async function changePassword(event: H3Event, current: string, next: string) {
  if (!(await passwordOk(current))) throw createError({ statusCode: 403, statusMessage: 'Mot de passe actuel incorrect' })
  if (next.length < 10) throw createError({ statusCode: 400, statusMessage: 'Le nouveau mot de passe doit faire au moins 10 caractères' })
  const s = await load()
  s.salt = randomBytes(16).toString('hex')
  s.hash = scryptSync(next, s.salt, 64).toString('hex')
  s.version++
  await save()
  await startSession(event)
}

// ---------------------------------------------------------------- 2FA (TOTP)

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function base32(buf: Buffer): string {
  let bits = 0, value = 0, out = ''
  for (const byte of buf) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

function unbase32(s: string): Buffer {
  let bits = 0, value = 0
  const out: number[] = []
  for (const ch of s.replace(/=+$/, '').toUpperCase()) {
    const i = B32.indexOf(ch)
    if (i < 0) continue
    value = (value << 5) | i
    bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8 }
  }
  return Buffer.from(out)
}

function totpAt(secret: string, step: number): string {
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(step))
  const h = createHmac('sha1', unbase32(secret)).update(msg).digest()
  const o = h[h.length - 1] & 15
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]
  return String(n % 1_000_000).padStart(6, '0')
}

/** Step of a valid code (±30 s for clock drift), or -1. */
function matchTotp(secret: string, code: string): number {
  const c = String(code).replace(/\s/g, '')
  if (!/^\d{6}$/.test(c)) return -1
  const now = Math.floor(Date.now() / 30_000)
  for (const step of [now, now - 1, now + 1]) if (sameText(totpAt(secret, step), c)) return step
  return -1
}

/** Checks a login code; a code already used is refused (replay). */
async function useTotp(secret: string, code: string): Promise<boolean> {
  const s = await load()
  const step = matchTotp(secret, code)
  if (step < 0 || step <= (s.totpLast ?? 0)) return false
  s.totpLast = step
  await save()
  return true
}

export async function totpEnabled(): Promise<boolean> {
  return !!(await load()).totp
}

/** New secret to scan (QR code), kept pending until a first valid code. */
export async function totpSetup(): Promise<{ secret: string; uri: string }> {
  const s = await load()
  s.totpPending = base32(randomBytes(20))
  await save()
  const uri = `otpauth://totp/${encodeURIComponent('Create France:admin')}?secret=${s.totpPending}&issuer=${encodeURIComponent('Create France')}&algorithm=SHA1&digits=6&period=30`
  return { secret: s.totpPending, uri }
}

export async function totpEnable(event: H3Event, code: string) {
  const s = await load()
  if (!s.totpPending) throw createError({ statusCode: 400, statusMessage: 'Scannez d\'abord le QR code' })
  const step = matchTotp(s.totpPending, code)
  if (step < 0) throw createError({ statusCode: 400, statusMessage: 'Code incorrect : vérifiez l\'heure du téléphone et réessayez' })
  s.totp = s.totpPending
  s.totpLast = step
  delete s.totpPending
  s.version++ // other sessions must log in again, now with a code
  await save()
  await startSession(event)
}

export async function totpDisable(event: H3Event, pw: string, code: string) {
  const s = await load()
  if (!(await passwordOk(pw))) throw createError({ statusCode: 403, statusMessage: 'Mot de passe incorrect' })
  if (!s.totp || !(await useTotp(s.totp, code))) throw createError({ statusCode: 403, statusMessage: 'Code 2FA incorrect' })
  delete s.totp
  delete s.totpLast
  s.version++
  await save()
  await startSession(event)
}
