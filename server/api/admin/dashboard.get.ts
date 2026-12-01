// Admin dashboard data (?refresh=1 re-reads PayPal now instead of using the caches).
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  if (!paypalConfigured()) throw createError({ statusCode: 503, statusMessage: 'PayPal non configuré (NUXT_PAYPAL_CLIENT_SECRET)' })
  return { ...(await dashboard(getQuery(event).refresh === '1')), monthlyCost: await getMonthlyCost(), publicGoal: await getPublicGoal(), promo: await getPromo() }
})
