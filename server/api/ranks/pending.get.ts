// Ranks (Minecraft server) polls this every ~90 s: grade commands not acknowledged yet.
export default defineEventHandler(async (event) => {
  requireRanksToken(event)
  markRanksPoll() // admin dashboard: last contact of the Minecraft server
  const commands = await readStore((s) => s.commands.filter((c) => !c.doneAt))
  return {
    commands: commands.map((c) => ({
      id: c.id, pseudo: c.pseudo, action: c.action, tier: c.tier ?? null, days: c.days ?? 0, sub: c.sub,
      months: c.months ?? null, friend: c.friend ?? null,
    })),
  }
})
