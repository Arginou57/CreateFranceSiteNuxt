// nginx `auth_request` of /admin/ (the modpack and launcher panel, shown in the "Modpack & launcher" tab of /panel):
// 204 when this browser has a valid /panel session (password + 2FA), 401 otherwise. nginx then adds its secret header
// and the panel needs no password of its own.
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  setResponseStatus(event, (await isAdmin(event)) ? 204 : 401)
  return null
})
