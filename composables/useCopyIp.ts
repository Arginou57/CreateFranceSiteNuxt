// Copy the server IP to the clipboard with a short "copied" feedback (same logic as the old HeroBento card, shared by
// UiIpChip and MobileBottomBar). `copied` turns true for `resetMs` after a successful copy, `failed` when the browser
// refuses (no clipboard API / not a secure context and the execCommand fallback failed): show the IP to type by hand.
export const SERVER_IP = 'play.create-france.com'

export function useCopyIp(resetMs = 1800) {
  const copied = ref(false)
  const failed = ref(false)
  let timer: ReturnType<typeof setTimeout> | null = null

  function fallbackCopy(text: string): boolean {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(area)
      return ok
    } catch {
      return false
    }
  }

  function flag(ok: boolean) {
    copied.value = ok
    failed.value = !ok
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { copied.value = false; failed.value = false }, ok ? resetMs : resetMs * 2)
  }

  async function copy(text: string = SERVER_IP) {
    if (import.meta.server) return
    try {
      await navigator.clipboard.writeText(text)
      flag(true)
    } catch {
      flag(fallbackCopy(text))
    }
  }

  onUnmounted(() => { if (timer) clearTimeout(timer) })

  return { ip: SERVER_IP, copied, failed, copy }
}
