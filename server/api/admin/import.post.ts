// Adds subscriptions to the panel from their PayPal ids (I-..., pasted from paypal.com → Abonnements): their details are
// read from PayPal (payer, start, billing cycles paid, next billing). Works without Transaction Search; no grade is sent.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ text?: string }>(event)
  const ids = [...new Set(String(body?.text ?? '').toUpperCase().match(/I-[A-Z0-9]{6,30}/g) ?? [])].slice(0, 100)
  if (!ids.length) throw createError({ statusCode: 400, statusMessage: 'Aucun identifiant I-… trouvé dans le texte' })
  const found = await refreshDetails(ids)
  return { ok: true, asked: ids.length, found }
})
