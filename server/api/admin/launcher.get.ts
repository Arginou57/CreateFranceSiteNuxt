// "Modpack & launcher" tab: what the players get right now, read from the public files the site serves
// (manifest of the modpack, latest.yml / latest-linux.yml of the Create France launcher). 1 min cache.

const BASE = 'https://create-france.com'
let cached: { at: number; data: unknown } | null = null

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  if (cached && Date.now() - cached.at < 60_000) return cached.data

  const text = (u: string) => fetch(u).then((r) => (r.ok ? r.text() : null)).catch(() => null)
  const [manifest, win, linux] = await Promise.all([
    fetch(`${BASE}/modpack/manifest.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    text(`${BASE}/launcher/latest.yml`),
    text(`${BASE}/launcher/latest-linux.yml`),
  ])
  const files: any[] = manifest?.files ?? []
  const yml = (src: string | null) => {
    if (!src) return null
    const get = (k: string) => src.match(new RegExp(`^${k}:\\s*'?([^'\\n]+)'?`, 'm'))?.[1] ?? null
    return { version: get('version'), releasedAt: get('releaseDate'), file: get('path') }
  }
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
          optional: Array.isArray(manifest.optional) ? manifest.optional.length : 0,
          fromCurseForge: files.filter((f) => /curseforge|forgecdn/.test(String(f.url))).length,
          sizeMb: Math.round(files.reduce((n, f) => n + (Number(f.size) || 0), 0) / 1048576),
        }
      : null,
    launcher: yml(win),
    launcherLinux: yml(linux),
    links: {
      modpackAdmin: '/admin/', // the modpack & launcher tool, shown in the tab (nginx: /panel session required)
      launcherDownload: 'https://create-france.com/launcher/CreateFrance-Launcher-Setup.exe',
      pterodactyl: 'https://admin.create-france.com/',
    },
  }
  cached = { at: Date.now(), data }
  return data
})
