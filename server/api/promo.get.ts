// Christmas offer shown on the grades (Patron card: "offer a Mecene to a friend"): on / off and dates only.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'public, max-age=300')
  const p = await getPromo()
  const now = Date.now()
  const active = p.enabled && now >= Date.parse(p.start) && now < Date.parse(p.end) + 86_400_000
  return { active, end: p.end }
})
