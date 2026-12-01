export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ monthlyCost?: number; publicGoal?: number; promo?: { enabled?: boolean; start?: string; end?: string } }>(event)
  const valid = (v: unknown) => v !== undefined && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100000
  const day = /^\d{4}-\d{2}-\d{2}$/
  if (body?.monthlyCost === undefined && body?.publicGoal === undefined && !body?.promo) throw createError({ statusCode: 400, statusMessage: 'Rien à enregistrer' })
  if (body?.monthlyCost !== undefined) {
    if (!valid(body.monthlyCost)) throw createError({ statusCode: 400, statusMessage: 'Montant invalide' })
    await setMonthlyCost(Number(body.monthlyCost))
  }
  if (body?.publicGoal !== undefined) {
    if (!valid(body.publicGoal)) throw createError({ statusCode: 400, statusMessage: 'Objectif invalide' })
    await setPublicGoal(Number(body.publicGoal))
    clearGoalCache()
  }
  if (body?.promo) {
    const { enabled, start, end } = body.promo
    if (!day.test(String(start)) || !day.test(String(end)) || String(end) < String(start)) {
      throw createError({ statusCode: 400, statusMessage: 'Dates de l\'offre invalides' })
    }
    await setPromo({ enabled: !!enabled, start: String(start), end: String(end) })
  }
  return { ok: true, monthlyCost: await getMonthlyCost(), publicGoal: await getPublicGoal(), promo: await getPromo() }
})
