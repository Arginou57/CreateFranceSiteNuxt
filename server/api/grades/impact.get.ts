// "≈ 14 h de serveur payées chaque mois" on each grade card (owner 2026-12-10: tied to the panel's "ligne rouge", the
// real monthly server cost, instead of a fixed text). What a month of each grade pays, after PayPal's standard fee
// (2.9 % + 0.35 €), in hours of server. Only the hours go out, never the cost itself.

const DAYS_PER_MONTH = 30.44

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'public, max-age=600')
  const cost = await getMonthlyCost()
  const hours: Record<string, number> = {}
  if (cost > 0) {
    for (const { tier, price } of Object.values(PLAN_TIERS)) {
      const net = price - (price * 0.029 + 0.35)
      hours[tier] = Math.round((net / cost) * DAYS_PER_MONTH * 24)
    }
  }
  return { hours }
})
