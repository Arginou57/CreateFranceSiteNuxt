// Called by the buyer's browser right after PayPal approved the subscription (components/GradeCard.vue): the grade is
// queued at once instead of waiting for the webhook. Safe to expose: only the subscription id is taken from the caller,
// everything else (status, plan, pseudo) is read from the PayPal API.

const recent = new Map<string, number>() // ip → last call, light flood guard

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  if ((recent.get(ip) ?? 0) > now - 3000) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  recent.set(ip, now)
  if (recent.size > 5000) recent.clear()

  const body = await readBody<{ subscriptionID?: string }>(event)
  const id = body?.subscriptionID ?? ''
  if (!SUB_ID_RE.test(id)) throw createError({ statusCode: 400, statusMessage: 'Bad subscription id' })
  if (!paypalConfigured()) return { ok: false, queued: false }

  const out = await syncSubscription(id, 'BROWSER_CONFIRM')
  if (!out.ok) throw createError({ statusCode: 404, statusMessage: 'Unknown subscription' })
  if (out.isNew) {
    await notifyDiscord(`🎉 Nouvel abonnement **${tierName(out.rec)}** pour ${out.rec.pseudo ? `**${out.rec.pseudo}**` : '⚠️ *pseudo inconnu*'}`
      + `${out.queued ? ' → grade envoyé au serveur' : ` (statut PayPal : ${out.rec.status})`} — ${id}`)
  }
  return { ok: true, queued: !!out.queued, status: out.rec.status }
})
