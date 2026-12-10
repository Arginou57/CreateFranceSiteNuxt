// Panel: sends Super clefs or bombs to a player without a payment (owner 2026-12-10: delivery test, goodwill gesture).
// Queued like a shop purchase (Ranks WebStoreLink polls it within ~90 s, player online or not); reason ADMIN_GIFT.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const b = await readBody<{ pseudo?: string; kind?: string; count?: number; power?: string }>(event)
  const pseudo = String(b?.pseudo ?? '').trim()
  const kind = b?.kind === 'bomb' ? 'bomb' : b?.kind === 'superkey' ? 'superkey' : null
  const count = Math.floor(Number(b?.count ?? 0))
  const power = String(b?.power ?? '')
  if (!PSEUDO_RE.test(pseudo)) throw createError({ statusCode: 400, statusMessage: 'Pseudo invalide (3 à 16 lettres, chiffres ou _)' })
  if (!kind) throw createError({ statusCode: 400, statusMessage: 'Choisis Super clefs ou bombes' })
  if (!(count >= 1 && count <= 64)) throw createError({ statusCode: 400, statusMessage: 'Quantité entre 1 et 64' })
  if (kind === 'bomb' && !['petite', 'moyenne', 'grosse'].includes(power)) throw createError({ statusCode: 400, statusMessage: 'Puissance de bombe inconnue' })

  // the id is also the Super clef transaction id in Ranks (its ledger refuses a second credit)
  const id = `admin-${kind}-${Date.now().toString(36)}`
  await withStore((s) => {
    s.commands.push(kind === 'superkey'
      ? { id, sub: 'admin', pseudo, action: 'superkey', days: count, reason: 'ADMIN_GIFT', createdAt: Date.now() }
      : { id, sub: 'admin', pseudo, action: 'bomb', tier: power, days: count, reason: 'ADMIN_GIFT', createdAt: Date.now() })
  })
  const what = kind === 'superkey' ? `${count} Super clef${count > 1 ? 's' : ''}` : `${count} bombe${count > 1 ? 's' : ''} ${power}`
  await notifyDiscord(`🎁 Panneau admin : ${what} offerte${count > 1 ? 's' : ''} à **${pseudo}** → envoyé au serveur (${id})`)
  return { ok: true, id }
})
