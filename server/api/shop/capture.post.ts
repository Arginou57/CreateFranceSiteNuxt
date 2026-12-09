// Called by the buyer's browser once PayPal approved a shop order: captures it, then queues the bombs / Super clefs for Ranks.
// Safe to expose: only the order id comes from the caller; amount, pack and pseudo are read back from PayPal.

const ORDER_RE = /^[A-Z0-9]{10,24}$/
const recent = new Map<string, number>()

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  if ((recent.get(ip) ?? 0) > now - 2000) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  recent.set(ip, now)
  if (recent.size > 5000) recent.clear()

  const id = String((await readBody<{ orderID?: string }>(event))?.orderID ?? '')
  if (!ORDER_RE.test(id)) throw createError({ statusCode: 400, statusMessage: 'Bad order id' })
  const order = await captureOrder(id)
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Unknown order' })
  const out = await deliverShopCapture(order)
  if (!out.ok) {
    console.warn(`[shop] order ${id} not delivered: ${out.why}`)
    throw createError({ statusCode: 409, statusMessage: 'Order not completed' })
  }
  const icon = out.pack!.kind === 'superkey' ? '♦' : '💣'
  if (out.isNew) await notifyDiscord(`${icon} Boutique : **${out.pseudo}** a acheté ${shopPackLabel(out.pack!)} → envoyé au serveur (${id})`)
  return { ok: true, kind: out.pack!.kind, count: out.pack!.count }
})
