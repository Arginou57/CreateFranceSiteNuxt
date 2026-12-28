// Panel, "Bombes non livrées": sends the bombs of a grade payment, or notes them as already given by hand.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const b = await readBody<{ sale?: string; how?: string }>(event)
  const sale = String(b?.sale ?? '')
  if (!/^[A-Z0-9]{3,50}$/.test(sale) || (b?.how !== 'send' && b?.how !== 'given')) throw createError({ statusCode: 400, statusMessage: 'Demande invalide' })
  const out = await settleBombs(sale, b.how)
  if ('error' in out) throw createError({ statusCode: 409, statusMessage: out.error })
  await notifyDiscord(b.how === 'send'
    ? `💣 Panneau admin : bombes ${out.powers.join(', ')} envoyées à **${out.pseudo}** (paiement ${sale})`
    : `✅ Panneau admin : bombes ${out.powers.join(', ')} de **${out.pseudo ?? '?'}** notées déjà données (paiement ${sale})`)
  return { ok: true }
})
