// Shop: the grade a pseudo pays for and what an upgrade costs today (server/utils/gradeUpgrade.ts). Shown on the grade
// cards once the pseudo is typed. Only the grade and the renewal day go out (the grade is visible in game anyway).

// flood guard: 10 lookups per 10 s and per IP (a pseudo typed with pauses asks several times in a row)
const recent = new Map<string, number[]>()

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  const hits = (recent.get(ip) ?? []).filter((t) => t > now - 10_000)
  if (hits.length >= 10) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  hits.push(now)
  recent.set(ip, hits)
  if (recent.size > 5000) recent.clear()

  const pseudo = String(getQuery(event).pseudo ?? '')
  if (!PSEUDO_RE.test(pseudo)) throw createError({ statusCode: 400, statusMessage: 'Bad pseudo' })
  if (!paypalConfigured()) return { current: null }
  const cur = await currentGrade(pseudo)
  if (!cur) return { current: null }
  const quotes: Record<string, string> = {}
  let renewalSoon = false
  for (const tier of ['bienfaiteur', 'patron']) {
    const q = quoteUpgrade(cur.sub, tier)
    if ('fee' in q) quotes[tier] = q.fee
    else if (q.error === 'renewal-soon') renewalSoon = true
  }
  return { current: { tier: cur.tier, until: cur.sub.billing_info?.next_billing_time?.slice(0, 10) ?? null }, quotes, renewalSoon }
})
