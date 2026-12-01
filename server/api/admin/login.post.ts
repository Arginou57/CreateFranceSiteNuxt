export default defineEventHandler(async (event) => {
  if (!(await adminConfigured())) {
    throw createError({ statusCode: 503, statusMessage: 'Mot de passe admin non configuré (secret NUXT_ADMIN_PASSWORD)' })
  }
  const body = await readBody<{ password?: string; code?: string }>(event)
  const r = await adminLogin(event, String(body?.password ?? ''), body?.code ? String(body.code) : undefined)
  if (r === 'code') return { ok: false, needCode: true }
  if (r === 'bad') throw createError({ statusCode: 401, statusMessage: body?.code ? 'Mot de passe ou code incorrect' : 'Mot de passe incorrect' })
  return { ok: true }
})
