// Creates the PayPal order of a shop pack (components/BombPacks.vue): the server sets the amount; the buyer must have
// ticked the adult / parent box and the two withdrawal-waiver boxes (digital content delivered at once).

const recent = new Map<string, number>()

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? '?'
  const now = Date.now()
  if ((recent.get(ip) ?? 0) > now - 2000) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  recent.set(ip, now)
  if (recent.size > 5000) recent.clear()

  const b = await readBody<{ pack?: string; pseudo?: string; consent?: boolean; immediate?: boolean; waiver?: boolean }>(event)
  const pack = SHOP_PACKS[String(b?.pack ?? '')]
  const pseudo = String(b?.pseudo ?? '')
  if (!pack) throw createError({ statusCode: 400, statusMessage: 'Unknown pack' })
  if (!PSEUDO_RE.test(pseudo)) throw createError({ statusCode: 400, statusMessage: 'Bad pseudo' })
  if (!b?.consent || !b?.immediate || !b?.waiver) throw createError({ statusCode: 400, statusMessage: 'Boxes not ticked' })
  if (!paypalConfigured()) throw createError({ statusCode: 503, statusMessage: 'PayPal not configured' })

  const id = await createOrder({
    amount: pack.price,
    name: `${pack.name} (Create France)`,
    // shown on the buyer's PayPal receipt: the durable record of the waiver (Code de la consommation L221-13)
    description: `Pour ${pseudo}. Contenu numérique livré immédiatement : renonciation au droit de rétractation acceptée.`,
    customId: shopCustomId(pack.id, pseudo),
    sku: pack.id,
  })
  return { id }
})
