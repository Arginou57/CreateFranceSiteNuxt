export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ monthlyCost?: number; publicGoal?: number }>(event)
  const valid = (v: unknown) => v !== undefined && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100000
  if (body?.monthlyCost === undefined && body?.publicGoal === undefined) throw createError({ statusCode: 400, statusMessage: 'Rien à enregistrer' })
  if (body?.monthlyCost !== undefined) {
    if (!valid(body.monthlyCost)) throw createError({ statusCode: 400, statusMessage: 'Montant invalide' })
    await setMonthlyCost(Number(body.monthlyCost))
  }
  if (body?.publicGoal !== undefined) {
    if (!valid(body.publicGoal)) throw createError({ statusCode: 400, statusMessage: 'Objectif invalide' })
    await setPublicGoal(Number(body.publicGoal))
    clearGoalCache()
  }
  return { ok: true, monthlyCost: await getMonthlyCost(), publicGoal: await getPublicGoal() }
})
