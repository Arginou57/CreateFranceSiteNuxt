export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ code?: string }>(event)
  await totpEnable(event, String(body?.code ?? ''))
  return { ok: true }
})
