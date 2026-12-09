// Ranks reports what it did with each command: ok (applied or queued for the player's next login) or failed (message).
export default defineEventHandler(async (event) => {
  requireRanksToken(event)
  const body = await readBody<{ results?: { id: string; ok: boolean; message?: string }[] }>(event)
  const results = Array.isArray(body?.results) ? body.results.slice(0, 200) : []
  const failed: { id: string; pseudo: string; sub: string; action: string; days: number; message: string }[] = []
  const done = await withStore((s) => {
    let n = 0
    for (const r of results) {
      const c = s.commands.find((x) => x.id === r.id && !x.doneAt)
      if (!c) continue
      c.doneAt = Date.now()
      c.ok = !!r.ok
      c.message = String(r.message ?? '').slice(0, 300)
      if (!c.ok) failed.push({ id: c.id, pseudo: c.pseudo, sub: c.sub, action: c.action, days: c.days ?? 1, message: c.message })
      n++
    }
    return n
  })
  for (const f of failed) {
    // shop purchases (one-time): given by hand; the Super clef transaction id keeps a later re-delivery from crediting twice
    const fix = f.action === 'superkey' ? `\`/rank admin superclef donner <bon pseudo> ${f.days} ${f.id}\``
      : f.action === 'bomb' ? '`/bombe admin donner` au bon pseudo'
      : `\`/rank admin boutique lier ${f.sub} <bon pseudo>\``
    const what = f.action === 'superkey' ? `${f.days} Super clef(s)` : f.action === 'bomb' ? `${f.days} bombe(s)` : 'le grade'
    await notifyDiscord(`❌ Le serveur n'a pas pu donner ${what} à **${f.pseudo}** (${f.sub}) : ${f.message || 'erreur inconnue'}. `
      + `Corriger avec ${fix}.`)
  }
  return { ok: true, acknowledged: done }
})
