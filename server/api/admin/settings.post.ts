export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ monthlyCost?: number }>(event)
  const n = Number(body?.monthlyCost)
  if (!Number.isFinite(n) || n < 0 || n > 100000) throw createError({ statusCode: 400, statusMessage: 'Montant invalide' })
  await setMonthlyCost(n)
  return { ok: true, monthlyCost: await getMonthlyCost() }
})
