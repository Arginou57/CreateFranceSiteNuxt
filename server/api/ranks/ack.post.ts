// Ranks reports what it did with each command: ok (applied or queued for the player's next login) or failed (message).
export default defineEventHandler(async (event) => {
  requireRanksToken(event)
  const body = await readBody<{ results?: { id: string; ok: boolean; message?: string }[] }>(event)
  const results = Array.isArray(body?.results) ? body.results.slice(0, 200) : []
  const failed: { pseudo: string; sub: string; message: string }[] = []
  const done = await withStore((s) => {
    let n = 0
    for (const r of results) {
      const c = s.commands.find((x) => x.id === r.id && !x.doneAt)
      if (!c) continue
      c.doneAt = Date.now()
      c.ok = !!r.ok
      c.message = String(r.message ?? '').slice(0, 300)
      if (!c.ok) failed.push({ pseudo: c.pseudo, sub: c.sub, message: c.message })
      n++
    }
    return n
  })
  for (const f of failed) {
    await notifyDiscord(`❌ Le serveur n'a pas pu donner le grade à **${f.pseudo}** (${f.sub}) : ${f.message || 'erreur inconnue'}. `
      + `Corriger avec \`/rank admin boutique lier ${f.sub} <bon pseudo>\`.`)
  }
  return { ok: true, acknowledged: done }
})
