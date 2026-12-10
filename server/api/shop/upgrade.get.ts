// Shop: the grade a pseudo pays for and what an upgrade costs today (server/utils/gradeUpgrade.ts). Shown on the grade
// cards once the pseudo is typed. Only the grade and the renewal day go out (the grade is visible in game anyway).

const recent = new Map<string, number>()

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  if ((recent.get(ip) ?? 0) > now - 1000) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  recent.set(ip, now)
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
