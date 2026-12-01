// Detail of one month of the dashboard chart (?m=YYYY-MM): every PayPal transaction, counted or ignored and why.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  const m = String(getQuery(event).m ?? '')
  if (!/^\d{4}-\d{2}$/.test(m)) throw createError({ statusCode: 400, statusMessage: 'Mois invalide' })
  return monthDetail(m)
})
