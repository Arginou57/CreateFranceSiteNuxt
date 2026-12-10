// Shop: creates a NEW grade subscription (review 2026-12-10). Server-side, so a pseudo that already pays a grade is
// refused here whatever the browser shows: he upgrades instead (server/utils/gradeUpgrade.ts), never pays a second full
// subscription. The PayPal button of the grade card (components/GradeCard.vue) returns the id to PayPal for approval.

const recent = new Map<string, number>()

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  if ((recent.get(ip) ?? 0) > now - 3000) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  recent.set(ip, now)
  if (recent.size > 5000) recent.clear()

  const b = await readBody<{ pseudo?: string; tier?: string; friend?: string; consent?: boolean }>(event)
  const pseudo = String(b?.pseudo ?? '')
  const tier = String(b?.tier ?? '')
  const friend = String(b?.friend ?? '')
  if (!PSEUDO_RE.test(pseudo)) throw createError({ statusCode: 400, statusMessage: 'Bad pseudo' })
  const planId = planOf(tier)
  if (!planId) throw createError({ statusCode: 400, statusMessage: 'Bad grade' })
  if (friend && (!PSEUDO_RE.test(friend) || friend.toLowerCase() === pseudo.toLowerCase())) throw createError({ statusCode: 400, statusMessage: 'Bad friend' })
  if (!b?.consent) throw createError({ statusCode: 400, statusMessage: 'Box not ticked' })
  if (!paypalConfigured()) throw createError({ statusCode: 503, statusMessage: 'PayPal not configured' })

  const cur = await currentGrade(pseudo)
  if (cur) throw createError({ statusCode: 409, statusMessage: 'Already subscribed', data: { reason: 'subscribed', tier: cur.tier } })
  // "pseudo|friend": the Christmas Mecene of a Patron (server/utils/gradeOrders.ts parseCustomId)
  const id = await createServerSubscription({ planId, customId: friend ? `${pseudo}|${friend}` : pseudo })
  return { id }
})
