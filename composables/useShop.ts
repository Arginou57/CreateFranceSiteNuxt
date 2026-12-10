// Shared state of the /boutique page (owner 2026-12-10: tabs Grades / Bombes / Super clefs, one pseudo card, one PayPal
// button per family). Every piece reads the same useState keys, so the pseudo, the boxes and the choices survive a tab switch.

export type ShopTab = 'grades' | 'bombes' | 'superclefs'
export type BombPower = 'petite' | 'moyenne' | 'grosse'
export const SHOP_TABS: ShopTab[] = ['grades', 'bombes', 'superclefs']
/** Same rule as server/utils/gradeOrders.ts PSEUDO_RE. */
export const SHOP_PSEUDO_RE = /^[A-Za-z0-9_]{3,16}$/

/** The grade the typed pseudo already pays for, and the prorated price of each upgrade (server/api/shop/upgrade.get.ts). */
export interface ShopCurrentGrade { tier: string; until: string | null; quotes: Record<string, string>; renewalSoon?: boolean }

export function useShopState() {
  return {
    tab: useState<ShopTab>('shop-tab', () => 'grades'),
    pseudo: useState('grade-pseudo', () => ''),
    pseudoError: useState('grade-pseudo-error', () => false),
    consent: useState('grade-consent', () => false),
    consentError: useState('grade-consent-error', () => false),
    // account looked up at Mojang (head in the pseudo card and in the mobile pill); never blocking
    buyer: useState('shop-buyer', () => ({ state: '' as '' | 'found' | 'missing', name: '', id: '' })),
    // the two legal boxes of one-time purchases: asked once for the bombs and the Super clefs
    immediate: useState('shop-immediate', () => false),
    waiver: useState('shop-waiver', () => false),
    waiverError: useState('shop-waiver-error', () => false),
    // choices (also set by the "À la une" cards)
    grade: useState('grade-chosen', () => 'patron'),
    bombPower: useState<BombPower>('shop-bomb-power', () => 'moyenne'),
    bombSize: useState('shop-bomb-size', () => 1), // 0 = 1, 1 = 3 + 1, 2 = 10 + 4
    keySize: useState('shop-key-size', () => 1),
    current: useState<ShopCurrentGrade | null>('shop-current-grade', () => null),
    // pseudo whose grade lookup has finished: a grade card never sells a new subscription before it (an existing
    // subscriber would pay twice; reviewer 2026-12-10)
    currentFor: useState('shop-current-for', () => ''),
  }
}

/**
 * Looks up the grade a pseudo already pays for (server/api/shop/upgrade.get.ts); true once the answer is known (a
 * subscriber or not). One retry: the server's flood guard can refuse a lookup made right after another.
 */
export async function lookupCurrent(name: string, retry = true): Promise<boolean> {
  const { pseudo, current, currentFor } = useShopState()
  try {
    const r = await $fetch<{ current: ShopCurrentGrade | null; quotes?: Record<string, string>; renewalSoon?: boolean }>('/api/shop/upgrade', { query: { pseudo: name } })
    if (pseudo.value !== name) return false
    current.value = r.current ? { ...r.current, quotes: r.quotes ?? {}, renewalSoon: r.renewalSoon } : null
    currentFor.value = name
    return true
  } catch {
    if (!retry || pseudo.value !== name) return false
    await new Promise((ok) => setTimeout(ok, 1500))
    return pseudo.value === name ? lookupCurrent(name, false) : false
  }
}

/** Scrolls to the pseudo card and puts the cursor in the field. */
export function focusPseudo() {
  const input = document.querySelector<HTMLInputElement>('#pseudo-input')
  if (!input) return
  input.scrollIntoView({ behavior: 'smooth', block: 'center' })
  input.focus({ preventScroll: true })
}

/**
 * Before a PayPal window opens: a valid pseudo and the adult / parent box. Shows the error and scrolls to what is
 * missing; false = the purchase must not start.
 */
export function shopBuyerReady(): boolean {
  const s = useShopState()
  if (!SHOP_PSEUDO_RE.test(s.pseudo.value)) {
    s.pseudoError.value = true
    focusPseudo()
    return false
  }
  if (!s.consent.value) {
    s.consentError.value = true
    document.querySelector('#pseudo .consent')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return false
  }
  return true
}

/**
 * Runs fn once el is displayed (width > 0: a hidden tab measures 0) and near the screen; PayPal draws its buttons at
 * the width of their box, so they are only drawn then. Returns a function that stops watching.
 */
export function whenShown(el: HTMLElement, fn: () => void, rootMargin = '600px 0px'): () => void {
  let near = !('IntersectionObserver' in window)
  let done = false
  let ro: ResizeObserver | null = null
  let io: IntersectionObserver | null = null
  const stop = () => { ro?.disconnect(); io?.disconnect() }
  const tryRun = () => {
    if (done || !near || el.offsetWidth === 0) return
    done = true
    stop()
    fn()
  }
  if ('ResizeObserver' in window) { ro = new ResizeObserver(tryRun); ro.observe(el) }
  if (!near) {
    io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { near = true; tryRun() } }, { rootMargin })
    io.observe(el)
  }
  tryRun()
  return stop
}
