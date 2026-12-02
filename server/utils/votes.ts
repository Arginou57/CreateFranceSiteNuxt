// Votes for Create France on the voting sites, shared by /api/server-votes (year total) and /api/daily-votes.
//
// Sources (checked 2026-12-02):
// - liste-serveurs-minecraft.org: hourly JSON (about the last 11 months), the most reliable source.
// - top-serveurs.net: the page embeds the votes of each month of the current year ("monthly" chart).
// - serveur-prive.net: the page shows the votes of the current month (its counter resets every month) and a
//   7-day history in data-votes="[...]".
//
// The sites block requests that pretend to be a browser from the VPS (that is why the total showed 0): always
// announce ourselves as a bot. Each site's last good figures are kept in .data/votes.json, so a site that is down
// or a restart of the site never brings a counter back to 0.
import { promises as fs } from 'node:fs'
import { dirname, resolve } from 'node:path'

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; CreateFranceBot/1.0; +https://create-france.com)' }
const LSM_JSON = 'https://www.liste-serveurs-minecraft.org/wp-content/themes/DL/mcstat-master/stats/207127.json'
const TOP_SERVEURS = 'https://top-serveurs.net/minecraft/serveur-create-france'
const SERVEUR_PRIVE = 'https://serveur-prive.net/minecraft/serveur-create-france'

export interface SiteVotes { today: number; month: number; year: number }
interface Saved { day: string; sites: Record<string, SiteVotes> }

// Paris dates: the voting sites are French and reset at midnight Paris time
function parisParts(d = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(d).reduce<Record<string, string>>((a, x) => ({ ...a, [x.type]: x.value }), {})
  return { year: p.year, month: `${p.year}-${p.month}`, day: `${p.year}-${p.month}-${p.day}`, monthIndex: Number(p.month) - 1 }
}

async function get(url: string) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  return res
}

async function listeServeurs(): Promise<SiteVotes> {
  const data = await (await get(LSM_JSON)).json() as Record<string, { votes?: number }>
  const { year, month, day } = parisParts()
  const out = { today: 0, month: 0, year: 0 }
  for (const [key, v] of Object.entries(data)) {
    const n = Number(v?.votes) || 0
    if (key.startsWith(year)) out.year += n
    if (key.startsWith(month)) out.month += n
    if (key.startsWith(day)) out.today += n
  }
  if (!Object.keys(data).length) throw new Error('liste-serveurs: empty JSON')
  return out
}

async function topServeurs(): Promise<SiteVotes> {
  const html = await (await get(TOP_SERVEURS)).text()
  // the chart data: "monthly":{"labels":[...],"series":[{"name":"Votes","data":[...]}, ...]}, same for "weekly"
  const m = html.match(/"monthly":\{"labels":\[[^\]]*\],"series":\[\{"name":"Votes","data":\[([\d,]+)\]/)
  if (!m) throw new Error('top-serveurs: monthly votes not found')
  const months = m[1].split(',').map((x) => Number(x) || 0)
  const { monthIndex } = parisParts()
  const w = html.match(/"weekly":\{"labels":\[[^\]]*\],"series":\[\{"name":"Votes","data":\[([\d,]+)\]/)
  const week = w ? w[1].split(',').map((x) => Number(x) || 0) : []
  return {
    today: week.length ? week[week.length - 1] : 0,
    month: months[monthIndex] || 0,
    year: months.slice(0, monthIndex + 1).reduce((a, b) => a + b, 0),
  }
}

async function serveurPrive(): Promise<SiteVotes> {
  const html = await (await get(SERVEUR_PRIVE)).text()
  // <h2>…Votes</h2> <strong class="color-primary">12</strong> = votes of the current month
  const m = html.match(/Votes\s*<\/h2>\s*<strong[^>]*>\s*([\d\s ]+)</i)
  if (!m) throw new Error('serveur-prive: vote counter not found')
  const month = Number(m[1].replace(/\D/g, '')) || 0
  const h = html.match(/data-votes="\[([\d,\s]*)\]"/)
  const days = h ? h[1].split(',').map((x) => Number(x) || 0) : []
  // only the current month is known: it is the part of this year we can count without double counting
  return { today: days.length ? days[days.length - 1] : 0, month, year: month }
}

const SOURCES: Record<string, () => Promise<SiteVotes>> = {
  'liste-serveurs': listeServeurs,
  'top-serveurs': topServeurs,
  'serveur-prive': serveurPrive,
}

function file() {
  return resolve(process.cwd(), dirname(useRuntimeConfig().gradesDataFile as string), 'votes.json')
}

let saved: Saved | null = null
let fetchedAt = 0
let pending: Promise<Saved> | null = null
const TTL = 60_000

async function load(): Promise<Saved> {
  if (saved) return saved
  try { saved = JSON.parse(await fs.readFile(file(), 'utf8')) as Saved } catch { saved = { day: '', sites: {} } }
  return saved!
}

async function refresh(): Promise<Saved> {
  const prev = await load()
  const { day, month, year } = parisParts()
  const sites: Record<string, SiteVotes> = {}
  await Promise.all(Object.entries(SOURCES).map(async ([name, fn]) => {
    try {
      sites[name] = await fn()
    } catch (e) {
      console.warn('[votes]', name, (e as Error).message)
      // keep the last good figures of a site that did not answer, dropping what belongs to an older day/month/year
      const old = prev.sites[name]
      if (old) {
        sites[name] = {
          today: prev.day === day ? old.today : 0,
          month: prev.day.startsWith(month) ? old.month : 0,
          year: prev.day.startsWith(year) ? old.year : 0,
        }
      }
    }
  }))
  saved = { day, sites }
  fetchedAt = Date.now()
  try {
    await fs.mkdir(dirname(file()), { recursive: true })
    await fs.writeFile(file(), JSON.stringify(saved, null, 2))
  } catch (e) { console.warn('[votes] cannot save', (e as Error).message) }
  return saved
}

/** Votes summed over every site: today, this month, this year (Paris time). */
export async function getVotes() {
  if (!saved || Date.now() - fetchedAt > TTL) {
    pending ??= refresh().finally(() => { pending = null })
    // a fresh start serves the saved figures at once and refreshes in the background, unless there are none yet
    if (saved?.day || (await load()).day) {
      pending.catch(() => {})
    } else {
      await pending
    }
  }
  const s = saved!
  const sum = (k: keyof SiteVotes) => Object.values(s.sites).reduce((a, v) => a + (v[k] || 0), 0)
  return { today: sum('today'), month: sum('month'), year: sum('year'), day: s.day, sites: s.sites }
}
