// Ranks (Minecraft server) polls this every ~90 s: grade commands not acknowledged yet.
export default defineEventHandler(async (event) => {
  requireRanksToken(event)
  markRanksPoll() // admin dashboard: last contact of the Minecraft server
  retryStuckUpgrades().catch(() => {}) // an upgrade left half done by a restart is finished (not awaited)
  // actions added after the first Ranks builds are only sent to a build that says it applies them (header
  // X-Ranks-Actions): an older one would answer "action inconnue" and the purchase would be marked failed for good
  const known = new Set(String(getHeader(event, 'x-ranks-actions') ?? '').split(',').map((a) => a.trim()))
  const LATER_ACTIONS = ['superkey']
  const commands = await readStore((s) => s.commands.filter((c) => !c.doneAt && (!LATER_ACTIONS.includes(c.action) || known.has(c.action))))
  return {
    commands: commands.map((c) => ({
      id: c.id, pseudo: c.pseudo, action: c.action, tier: c.tier ?? null, days: c.days ?? 0, sub: c.sub,
      months: c.months ?? null, friend: c.friend ?? null,
    })),
  }
})
