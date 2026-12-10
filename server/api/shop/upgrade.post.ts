// Shop: creates the upgrade subscription of a subscriber (server/utils/gradeUpgrade.ts); the PayPal button of the grade
// card returns its id to PayPal, which shows the buyer the difference charged today and the new monthly price.
// The amount and the start date are decided here, never by the browser.

const recent = new Map<string, number>()

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  if ((recent.get(ip) ?? 0) > now - 3000) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  recent.set(ip, now)
  if (recent.size > 5000) recent.clear()

  const b = await readBody<{ pseudo?: string; tier?: string; consent?: boolean }>(event)
  const pseudo = String(b?.pseudo ?? '')
  const tier = String(b?.tier ?? '')
  if (!PSEUDO_RE.test(pseudo)) throw createError({ statusCode: 400, statusMessage: 'Bad pseudo' })
  if (!['bienfaiteur', 'patron'].includes(tier)) throw createError({ statusCode: 400, statusMessage: 'Bad grade' })
  if (!b?.consent) throw createError({ statusCode: 400, statusMessage: 'Box not ticked' })
  if (!paypalConfigured()) throw createError({ statusCode: 503, statusMessage: 'PayPal not configured' })

  const out = await startUpgrade(pseudo, tier)
  if ('error' in out) throw createError({ statusCode: 409, statusMessage: 'Upgrade not possible', data: { reason: out.error } })
  return out
})
