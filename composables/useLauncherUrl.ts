// Download link of the Create France Launcher for the visitor's computer: the Linux AppImage on Linux (since 0.4.5),
// the Windows installer everywhere else (also in the server render, before the browser is known). macOS and ChromeOS
// have no launcher: pages/jouer.vue sends them to CurseForge.
export function useLauncherUrl() {
  const url = ref(WIKI_LAUNCHER)
  onMounted(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
    const p = (nav.userAgentData?.platform || nav.userAgent || '').toLowerCase()
    const android = /android/.test(nav.userAgent || '')
    if (!android && !p.includes('cros') && (p.includes('linux') || p.includes('x11'))) url.value = WIKI_LAUNCHER_LINUX
  })
  return url
}
