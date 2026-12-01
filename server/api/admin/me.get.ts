export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const admin = await isAdmin(event)
  return { admin, configured: await adminConfigured(), twoFactor: admin ? await totpEnabled() : undefined }
})
