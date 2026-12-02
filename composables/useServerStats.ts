export function useServerStats() {
  // numbers formatted for the page language: "13 421" in French, "13,421" in English ("--" = not loaded yet)
  const { locale } = useI18n()
  const fmt = (n: unknown) => {
    const v = Number(n ?? 0)
    return Number.isFinite(v) ? new Intl.NumberFormat(locale.value === 'en' ? 'en' : 'fr-FR').format(v) : String(n)
  }

  const playersOnline = ref('--')
  const votesToday = ref('--')
  const votesMonth = ref('--')
  const totalVotes = ref('--')

  async function fetchPlayerCount() {
    try {
      const res = await fetch('/api/server-status')
      const data = await res.json()
      playersOnline.value = fmt(data.players)
    } catch {
      playersOnline.value = '--'
    }
  }

  async function fetchDailyVotes() {
    try {
      const res = await fetch('/api/daily-votes')
      const data = await res.json()
      votesToday.value = fmt(data.votesToday)
      votesMonth.value = fmt(data.votesMonth)
    } catch {
      votesToday.value = '--'
      votesMonth.value = '--'
    }
  }

  // Fetch total votes via server proxy
  const { data: votesData } = useFetch('/api/server-votes', {
    server: true,
    lazy: true,
  })

  watch(votesData, (val) => {
    if (val && (val as any).totalVotes) {
      totalVotes.value = fmt((val as any).totalVotes)
    }
  }, { immediate: true })

  let playerInterval: ReturnType<typeof setInterval> | null = null
  let votesInterval: ReturnType<typeof setInterval> | null = null

  onMounted(() => {
    fetchPlayerCount()
    fetchDailyVotes()
    playerInterval = setInterval(fetchPlayerCount, 30000)
    votesInterval = setInterval(fetchDailyVotes, 60000)
  })

  onUnmounted(() => {
    if (playerInterval) clearInterval(playerInterval)
    if (votesInterval) clearInterval(votesInterval)
  })

  return { playersOnline, votesToday, votesMonth, totalVotes }
}
