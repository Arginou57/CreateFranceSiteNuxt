export default defineEventHandler((event) => {
  adminLogout(event)
  return { ok: true }
})
