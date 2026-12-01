// Panel version of /rank admin boutique lier: links a subscription to a pseudo and, if active, sends the grade.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ sub?: string; pseudo?: string }>(event)
  const sub = String(body?.sub ?? '').trim()
  const pseudo = String(body?.pseudo ?? '').trim()
  if (!SUB_ID_RE.test(sub)) throw createError({ statusCode: 400, statusMessage: 'Identifiant d\'abonnement invalide (I-...)' })
  if (!PSEUDO_RE.test(pseudo)) throw createError({ statusCode: 400, statusMessage: 'Pseudo invalide (3 à 16 lettres, chiffres ou _)' })
  const out = await syncSubscription(sub, 'ADMIN_LINK', { pseudo })
  if (!out.ok) throw createError({ statusCode: 404, statusMessage: 'Abonnement inconnu chez PayPal' })
  await notifyDiscord(`🔗 Abonnement ${sub} (**${tierName(out.rec)}**, ${out.rec.status}) lié à **${pseudo}** depuis le panneau admin`
    + `${out.queued ? ' → grade envoyé au serveur' : ''}`)
  return { ok: true, status: out.rec.status, queued: !!out.queued, days: out.queued?.days ?? 0 }
})
