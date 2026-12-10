// Called by the buyer's browser once PayPal approved a shop order: captures it, then queues the bombs / Super clefs for Ranks.
// Safe to expose: only the order id comes from the caller; amount, pack and pseudo are read back from PayPal.
// Not delivered: 409 with data.reason ('declined' = PayPal refused the capture, no money taken, the buyer may pick another
// way to pay; 'pending' = money taken but held by PayPal, delivered by the webhook once released) and a Discord alert,
// so the owner always knows (owner 2026-12-10: a refused capture left no trace at all).

const ORDER_RE = /^[A-Z0-9]{10,24}$/
const recent = new Map<string, number>()
// PayPal's advice: these refusals are fixed by the buyer choosing another card / funding source (actions.restart())
const RETRY = new Set(['INSTRUMENT_DECLINED', 'PAYER_ACTION_REQUIRED', 'TRANSACTION_REFUSED'])
// one Discord alert per order (a refused order id replayed must not flood the channel)
const alerted = new Set<string>()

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
    console.warn(`[shop] order ${id} not delivered: ${out.why}${order.captureIssue ? ` (${order.captureIssue})` : ''}`)
    const shop = parseShopCustomId(order.purchase_units?.[0]?.custom_id)
    const capStatus = order.purchase_units?.[0]?.payments?.captures?.[0]?.status
    const reason = capStatus === 'PENDING' ? 'pending' : capStatus === 'COMPLETED' ? 'paid' : order.captureIssue || order.status === 'APPROVED' ? 'declined' : 'other'
    if (alerted.size > 2000) alerted.clear()
    if (shop && !alerted.has(id + reason)) {
      alerted.add(id + reason)
      const payer = [order.payer?.name?.given_name, order.payer?.name?.surname].filter(Boolean).join(' ')
      await notifyDiscord(reason === 'paid'
        ? `⚠️ Boutique : achat de **${shop.pseudo}** (${shopPackLabel(shop.pack)}) ENCAISSÉ mais pas livré (${out.why}) : livre-le à la main (panneau, Grades en jeu › Offrir) ou rembourse (${id})`
        : reason === 'pending'
        ? `⏳ Boutique : paiement de **${shop.pseudo}** (${shopPackLabel(shop.pack)}, ${shop.pack.price} €) **retenu par PayPal** : livré automatiquement quand PayPal le libère (${id})`
        : `⚠️ Boutique : achat de **${shop.pseudo}** (${shopPackLabel(shop.pack)}, ${shop.pack.price} €) **non encaissé**, aucun argent prélevé. PayPal : ${order.captureIssue ?? out.why}${payer ? ` · payeur ${payer}` : ''} (${id})`)
    }
    throw createError({ statusCode: 409, statusMessage: 'Order not completed', data: { reason, retry: RETRY.has(order.captureIssue ?? ''), issue: order.captureIssue ?? null } })
  }
  const icon = out.pack!.kind === 'superkey' ? '♦' : '💣'
  if (out.isNew) await notifyDiscord(`${icon} Boutique : **${out.pseudo}** a acheté ${shopPackLabel(out.pack!)} → envoyé au serveur (${id})`)
  return { ok: true, kind: out.pack!.kind, count: out.pack!.count }
})
