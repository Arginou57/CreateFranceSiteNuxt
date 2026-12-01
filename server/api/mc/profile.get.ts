// Checks that a Minecraft username exists (Mojang) for the gift step of the Patron card: { found, name, id }.
// Cached 1 h per name; light flood guard per IP (Mojang rate-limits the server's address).

const cache = new Map<string, { at: number; data: { found: boolean; name?: string; id?: string } }>()
const recent = new Map<string, number[]>()

export default defineEventHandler(async (event) => {
  const name = String(getQuery(event).name ?? '')
  if (!PSEUDO_RE.test(name)) return { found: false }
  const key = name.toLowerCase()
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < 3600_000) return hit.data

  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  const calls = (recent.get(ip) ?? []).filter((t) => t > now - 60_000)
  if (calls.length >= 20) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  calls.push(now)
  recent.set(ip, calls)
  if (recent.size > 5000) recent.clear()

  let data: { found: boolean; name?: string; id?: string } = { found: false }
  try {
    const res = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`)
    if (res.status === 200) {
      const j: any = await res.json()
      data = { found: true, name: j.name, id: j.id }
    } else if (res.status !== 204 && res.status !== 404) {
      return { found: false, unknown: true } // Mojang down: the step does not block the purchase
    }
  } catch {
    return { found: false, unknown: true }
  }
  cache.set(key, { at: Date.now(), data })
  if (cache.size > 5000) cache.clear()
  return data
})
