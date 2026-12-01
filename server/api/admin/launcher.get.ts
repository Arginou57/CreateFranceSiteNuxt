// "Modpack & launcher" tab: what the players get right now, read from the public files of the launcher VPS
// (manifest of the modpack, latest.yml of the Create France launcher). 5 min cache.

const BASE = 'https://deadzonemc.com'
let cached: { at: number; data: unknown } | null = null

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.data

  const [manifest, latest] = await Promise.all([
    fetch(`${BASE}/modpack-createfrance/manifest.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`${BASE}/launcher-createfrance/latest.yml`).then((r) => (r.ok ? r.text() : null)).catch(() => null),
  ])
  const files: any[] = manifest?.files ?? []
  const yml = (k: string) => latest?.match(new RegExp(`^${k}:\\s*'?([^'\\n]+)'?`, 'm'))?.[1] ?? null
  const data = {
    modpack: manifest
      ? {
          publishedAt: manifest.version ?? null,
          minecraft: manifest.minecraft ?? null,
          loader: manifest.loader ?? null,
          loaderVersion: manifest.forge ?? null,
          files: files.length,
          mods: files.filter((f) => String(f.path).startsWith('mods/')).length,
          configs: files.filter((f) => String(f.path).startsWith('config/')).length,
          fromCurseForge: files.filter((f) => /curseforge|forgecdn/.test(String(f.url))).length,
          sizeMb: Math.round(files.reduce((n, f) => n + (Number(f.size) || 0), 0) / 1048576),
        }
      : null,
    launcher: latest ? { version: yml('version'), releasedAt: yml('releaseDate'), file: yml('path') } : null,
    links: {
      modpackAdmin: 'https://create-france.com/admin/', // the modpack tool (VPS nginx → createfrance-admin container)
      launcherDownload: 'https://create-france.com/launcher/CreateFrance-Launcher-Setup.exe',
      pterodactyl: 'https://admin.create-france.com/',
    },
  }
  cached = { at: Date.now(), data }
  return data
})
