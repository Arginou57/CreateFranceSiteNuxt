export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody<{ current?: string; next?: string }>(event)
  await changePassword(event, String(body?.current ?? ''), String(body?.next ?? ''))
  return { ok: true }
})
