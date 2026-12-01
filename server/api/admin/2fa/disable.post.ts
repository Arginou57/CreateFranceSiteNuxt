export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ password?: string; code?: string }>(event)
  await totpDisable(event, String(body?.password ?? ''), String(body?.code ?? ''))
  return { ok: true }
})
