import QRCode from 'qrcode'

// New 2FA secret as a QR code (and the text key, for typing it in by hand). Nothing changes until /enable gets a code.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  const { secret, uri } = await totpSetup()
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 240, errorCorrectionLevel: 'M' })
  return { qr, secret: secret.replace(/(.{4})/g, '$1 ').trim() }
})
