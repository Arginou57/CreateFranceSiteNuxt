// Checks that a Minecraft username exists (Mojang, PlayerDB as a fallback) for the gift step of the Patron card: { found, name, id }.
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

  // two official Mojang endpoints (the first one refuses some hosting ranges); 404 / 204 = no such account
  const urls = [
    `https://api.minecraftservices.com/minecraft/profile/lookup/name/${encodeURIComponent(name)}`,
    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`,
  ]
  let data: { found: boolean; name?: string; id?: string } | null = null
  for (const url of urls) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'CreateFranceSite' } })
      if (res.status === 200) {
        const j: any = await res.json()
        data = { found: true, name: j.name, id: j.id }
        break
      }
      if (res.status === 204 || res.status === 404) { data = { found: false }; break }
    } catch { /* next endpoint */ }
  }
  if (!data) { // Mojang refuses hosting providers' addresses: PlayerDB (public Minecraft profile lookup) as a last resort
    try {
      const res = await fetch(`https://playerdb.co/api/player/minecraft/${encodeURIComponent(name)}`, { headers: { 'User-Agent': 'CreateFranceSite' } })
      const j: any = await res.json()
      if (j?.code === 'player.found' && j.data?.player) data = { found: true, name: j.data.player.username, id: j.data.player.raw_id }
      else if (j?.code === 'minecraft.invalid_username') data = { found: false }
    } catch { /* unreachable too */ }
  }
  if (!data) return { found: false, unknown: true } // Mojang unreachable: the step does not block the purchase
  cache.set(key, { at: Date.now(), data })
  if (cache.size > 5000) cache.clear()
  return data
})
