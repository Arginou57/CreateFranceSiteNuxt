import type { SubRecord } from '../../utils/gradeOrders'

// PayPal webhook (declared on developer.paypal.com → Live → Default App → Webhooks, URL https://create-france.com/api/paypal/webhook).
// Every call is checked with PayPal (signature) before anything is done; the subscription itself is then re-read from the API.
// 200 = handled or ignored; 4xx/5xx = PayPal retries later (up to 3 days).

const SUB_EVENTS = new Set([
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.UPDATED',
  'BILLING.SUBSCRIPTION.RE-ACTIVATED',
  'BILLING.SUBSCRIPTION.CANCELLED',
  'BILLING.SUBSCRIPTION.SUSPENDED',
  'BILLING.SUBSCRIPTION.EXPIRED',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED',
])

export default defineEventHandler(async (event) => {
  const raw = (await readRawBody(event, 'utf8')) ?? ''
  if (!raw) throw createError({ statusCode: 400, statusMessage: 'Empty body' })
  const headers = getHeaders(event)
  if (!(await verifyWebhook(headers, raw))) {
    console.warn('[grades] webhook with an invalid PayPal signature refused')
    throw createError({ statusCode: 401, statusMessage: 'Invalid signature' })
  }

  const ev = JSON.parse(raw)
  const type: string = ev.event_type ?? ''
  const res = ev.resource ?? {}

  if (SUB_EVENTS.has(type)) {
    const out = await syncSubscription(res.id, type)
    if (type === 'BILLING.SUBSCRIPTION.ACTIVATED') {
      if (await finishUpgrade(res.id)) return { ok: true } // told by finishUpgrade
      await warnIfDoubleSub(res.id)
    }
    if (out.ok) await tell(type, out.rec, !!out.queued)
    return { ok: true }
  }

  if (type === 'PAYMENT.SALE.COMPLETED' && res.billing_agreement_id) {
    await recordPayment({
      id: res.id, sub: res.billing_agreement_id, time: res.create_time ?? new Date().toISOString(),
      gross: Number(res.amount?.total ?? 0), fee: Math.abs(Number(res.transaction_fee?.value ?? 0)),
      currency: res.amount?.currency ?? 'EUR', kind: 'payment',
    })
    const out = await syncSubscription(res.billing_agreement_id, type, { sale: res.id })
    if (out.ok) await tell(type, out.rec, !!out.queued, res.amount?.total, res.amount?.currency)
    // grade upgrade: this payment is the prorated difference; only the bombs the new grade adds, no Christmas gift
    const isFee = await upgradeFeeBombs(res.billing_agreement_id, res.id, res.amount?.total ?? 0)
    // every payment of an upgrade subscription may finish it (a fee seen late, or the first regular month)
    await finishUpgrade(res.billing_agreement_id, isFee)
    if (isFee) return { ok: true }
    await maybeBomb(res.billing_agreement_id, res.id) // every grade: its bomb of the month (power by grade), set off in game
    const gift = await maybeGift(res.billing_agreement_id, res.id, res.create_time ?? new Date().toISOString())
    if (gift) {
      await notifyDiscord(`🎁 Noël : **${gift.pseudo}** offre 1 mois de Mécène à ${gift.friend ? `**${gift.friend}**` : 'un ami (à choisir en jeu : /rank parrain <pseudo>)'}`)
    }
    return { ok: true }
  }

  // shop pack (one-time order): backup of the browser call (closed tab, network cut); delivered once per capture id
  if (type === 'PAYMENT.CAPTURE.COMPLETED') {
    const orderId = res.supplementary_data?.related_ids?.order_id
    const order = orderId ? await getOrder(orderId) : null
    if (order) {
      const out = await deliverShopCapture(order)
      if (out.ok && out.isNew) await notifyDiscord(`${out.pack!.kind === 'superkey' ? '♦' : '💣'} Boutique : **${out.pseudo}** a acheté ${shopPackLabel(out.pack!)} → envoyé au serveur (${orderId})`)
    }
    return { ok: true }
  }

  // shop pack held or refused by PayPal (only sent if these events are ticked on the webhook): the owner is told
  if (type === 'PAYMENT.CAPTURE.PENDING' || type === 'PAYMENT.CAPTURE.DENIED') {
    const orderId = res.supplementary_data?.related_ids?.order_id
    const order = orderId ? await getOrder(orderId) : null
    const shop = parseShopCustomId(order?.purchase_units?.[0]?.custom_id)
    if (shop) {
      await notifyDiscord(type === 'PAYMENT.CAPTURE.PENDING'
        ? `⏳ Boutique : paiement de **${shop.pseudo}** (${shopPackLabel(shop.pack)}) retenu par PayPal (${res.status_details?.reason ?? 'en attente'}) : livré quand PayPal le libère (${orderId})`
        : `⚠️ Boutique : paiement de **${shop.pseudo}** (${shopPackLabel(shop.pack)}) refusé par PayPal : rien n'est livré (${orderId})`)
    }
    return { ok: true }
  }

  if (type === 'PAYMENT.SALE.REFUNDED' || type === 'PAYMENT.SALE.REVERSED') {
    // refund: resource = the refund (sale_id); reversal: resource = the sale itself
    const rec = await revokeForSale(res.sale_id ?? res.id, type)
    await recordPayment({
      id: res.id, sub: rec?.id ?? null, time: res.create_time ?? new Date().toISOString(),
      gross: -Math.abs(Number(res.amount?.total ?? 0)), fee: 0, currency: res.amount?.currency ?? 'EUR',
      kind: type === 'PAYMENT.SALE.REFUNDED' ? 'refund' : 'reversal',
    })
    await notifyDiscord(rec
      ? `↩️ **${type === 'PAYMENT.SALE.REFUNDED' ? 'Remboursement' : 'Paiement annulé (litige)'}** : grade ${tierName(rec)} retiré à **${rec.pseudo}** (${rec.id}).`
      : `↩️ ${type} reçu pour un paiement inconnu (${res.sale_id ?? res.id}) : rien retiré, à vérifier dans PayPal.`)
    return { ok: true }
  }

  return { ok: true, ignored: type }
})

async function tell(type: string, rec: SubRecord, queued: boolean, amount?: string, currency?: string) {
  const who = rec.pseudo ? `**${rec.pseudo}**` : '⚠️ *pseudo inconnu* (le lier en jeu : `/rank admin boutique lier ' + rec.id + ' <pseudo>`)'
  const grade = tierName(rec)
  const line = {
    'BILLING.SUBSCRIPTION.ACTIVATED': `🎉 Nouvel abonnement **${grade}** pour ${who}`,
    'PAYMENT.SALE.COMPLETED': `💶 Paiement reçu${amount ? ` (${amount} ${currency ?? ''})` : ''} : **${grade}** de ${who}`,
    'BILLING.SUBSCRIPTION.CANCELLED': rec.upgradedTo
      ? `🔁 Abonnement **${grade}** de ${who} remplacé par ${rec.upgradedTo} (montée de grade)`
      : `🛑 Abonnement **${grade}** de ${who} résilié (le grade reste jusqu'à la fin de la période payée)`,
    'BILLING.SUBSCRIPTION.SUSPENDED': `⏸️ Abonnement **${grade}** de ${who} suspendu (paiement en échec)`,
    'BILLING.SUBSCRIPTION.PAYMENT.FAILED': `⚠️ Paiement en échec pour **${grade}** de ${who}`,
    'BILLING.SUBSCRIPTION.EXPIRED': `⌛ Abonnement **${grade}** de ${who} expiré`,
  }[type]
  if (!line) return
  await notifyDiscord(`${line}${queued ? ' → grade envoyé au serveur' : ''} — ${rec.id}`)
}
