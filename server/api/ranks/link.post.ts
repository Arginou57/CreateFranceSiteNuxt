// Staff (in game: /rank admin boutique lier <I-…> <pseudo>, relayed by Ranks with its token) links a subscription to a
// pseudo: subscribers from before the pseudo field, or a typo. The subscription is re-read from PayPal and, if active,
// the grade is queued for that pseudo.
export default defineEventHandler(async (event) => {
  requireRanksToken(event)
  const body = await readBody<{ sub?: string; pseudo?: string; by?: string }>(event)
  const sub = body?.sub ?? ''
  const pseudo = body?.pseudo ?? ''
  if (!SUB_ID_RE.test(sub)) throw createError({ statusCode: 400, statusMessage: 'Identifiant d\'abonnement invalide (I-...)' })
  if (!PSEUDO_RE.test(pseudo)) throw createError({ statusCode: 400, statusMessage: 'Pseudo invalide' })
  const out = await syncSubscription(sub, 'STAFF_LINK', { pseudo })
  if (!out.ok) throw createError({ statusCode: 404, statusMessage: 'Abonnement inconnu chez PayPal' })
  await notifyDiscord(`🔗 Abonnement ${sub} (**${tierName(out.rec)}**, ${out.rec.status}) lié à **${pseudo}**`
    + `${body?.by ? ` par ${String(body.by).slice(0, 32)}` : ''}${out.queued ? ' → grade envoyé au serveur' : ''}`)
  return {
    ok: true,
    tier: out.rec.tier,
    status: out.rec.status,
    queued: !!out.queued,
    days: out.queued?.days ?? 0,
  }
})
