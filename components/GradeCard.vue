<template>
  <!-- four parts (header, portrait, perks, payment): GradesSection lays them on a shared grid so the three cards line up -->
  <article class="grade-card surface-card" :class="{ featured, offer: giftOffer }" :data-tier="tier" :aria-labelledby="`grade-name-${slug}`">
    <header class="card-header">
      <p v-if="giftOffer" class="offer-ribbon">{{ t('grades.gift.ribbon') }}<span v-if="promo?.end"> · {{ t('grades.gift.until', { date: endDate }) }}</span></p>
      <div class="title-row">
        <span class="tier-badge" :title="t('shop2.grades.tier', { n: tier })"><span class="sr-only">{{ t('shop2.grades.tier', { n: tier }) }}</span><span aria-hidden="true">{{ tierLabel }}</span></span>
        <h3 :id="`grade-name-${slug}`" class="grade-name">{{ name }}</h3>
        <span v-if="featured" class="popular-badge">{{ t('grades.popular') }}</span>
      </div>
      <!-- upgrade: the big figure is what this player pays today, the monthly price follows -->
      <p v-if="mode === 'upgrade'" class="price">
        <span class="price-amount">{{ t('grades.price', { price: upgradeFee }) }}</span><span class="price-period">{{ t('shop3.upgrade.today') }}</span>
      </p>
      <p v-else class="price">
        <span class="price-amount">{{ t('grades.price', { price: displayPrice }) }}</span><span class="price-period">{{ t('grades.period') }}</span>
      </p>
      <p v-if="mode === 'upgrade'" class="price-then">{{ t('shop3.upgrade.then', { price: t('grades.price', { price: displayPrice }), date: untilDate }) }}</p>
      <!-- for a pseudo that already pays a grade: said at the top of the card, where the eye is (details at the bottom) -->
      <p v-if="mode === 'current'" class="you you--current">✓ {{ t('shop3.upgrade.chipCurrent') }}</p>
      <p v-else-if="mode === 'upgrade'" class="you you--upgrade">{{ t('shop3.upgrade.chipUpgrade2', { from: currentName }) }}</p>
      <p v-else-if="mode === 'lower' || mode === 'soon'" class="you">{{ mode === 'lower' ? t('shop3.upgrade.chipLower') : t('shop3.upgrade.chipSoon') }}</p>
      <p v-if="impact" class="impact">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></svg>
        <span>{{ impact }}</span>
      </p>
      <p class="tagline">{{ tagline }}</p>
    </header>

    <!-- the cut-out portrait stands on a dark slate panel (theme D) -->
    <div class="card-scene" :class="`scene-${slug}`">
      <img :src="image" :srcset="`${image.replace(/\.webp$/, '-300.webp')} 300w, ${image} 600w`" sizes="220px" :alt="t('shop2.grades.portraitAlt', { name })" width="600" height="900" loading="lazy" decoding="async" class="grade-img">
    </div>

    <ul class="perks-list" :aria-label="t('shop2.grades.perksLabel', { name })">
      <li v-for="perk in shownPerks" :key="perk.text" :class="{ 'perk-gift': perk.icon === 'gift' }">
        <svg class="perk-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path :d="ICONS[perk.icon] || ICONS.sparkles" />
        </svg>
        <span>{{ perk.text }}</span>
      </li>
    </ul>

    <div class="card-foot">
      <!-- gift step (Patron, only while an offer runs: server/api/promo.get.ts): who receives the month of Mecene -->
      <div v-if="giftOffer" class="gift" :class="{ invalid: giftError }" role="radiogroup" :aria-labelledby="`gift-title-${slug}`">
        <p :id="`gift-title-${slug}`" class="gift-title"><span aria-hidden="true">🎁 </span>{{ t('grades.gift.title') }}</p>
        <label class="gift-option">
          <input v-model="giftMode" type="radio" value="friend" @change="giftError = ''">
          <span>{{ t('grades.gift.friend') }}</span>
        </label>
        <div v-if="giftMode === 'friend'" class="gift-friend">
          <input v-model.trim="friend" type="text" maxlength="16" spellcheck="false" autocomplete="off" :aria-label="t('grades.gift.placeholder')" :placeholder="t('grades.gift.placeholder')" @input="onFriendInput">
          <div class="gift-check" aria-live="polite">
            <template v-if="friendState === 'checking'">{{ t('grades.gift.checking') }}</template>
            <template v-else-if="friendState === 'self'"><span class="bad">{{ t('grades.gift.self') }}</span></template>
            <template v-else-if="friendState === 'found'">
              <img :src="`https://mc-heads.net/avatar/${friendId}/32`" alt="" width="32" height="32" class="head">
              <span class="ok">✓ {{ friendName }} — {{ t('grades.gift.found') }}</span>
            </template>
            <template v-else-if="friendState === 'missing'"><span class="bad">{{ t('grades.gift.notFound') }}</span></template>
          </div>
        </div>
        <label class="gift-option">
          <input v-model="giftMode" type="radio" value="later" @change="giftError = ''">
          <span>{{ t('grades.gift.later') }}</span>
        </label>
        <p v-if="giftMode === 'later'" class="gift-hint">{{ t('grades.gift.laterHint') }}</p>
        <p v-if="giftError" class="gift-error" role="alert">{{ giftError }}</p>
      </div>

      <p v-if="giftOffer && giftMode && pseudoOk" class="gift-summary">
        {{ giftMode === 'friend' && friendState === 'found'
          ? t('grades.gift.summary', { buyer: pseudo, friend: friendName })
          : t('grades.gift.summaryLater', { buyer: pseudo }) }}
      </p>
      <div v-if="thanks" class="thanks-box" role="status">
        <p class="thanks-title">{{ t('grades.thanksTitle', { name: thanksName }) }}</p>
        <p>{{ thanks }}</p>
      </div>
      <template v-else>
        <!-- the typed pseudo already pays a grade (components/ShopPseudoCard.vue): upgrade instead of a 2nd subscription -->
        <p v-if="mode === 'current'" class="mode-box current">✓ {{ t('shop3.upgrade.current', { date: untilDate }) }}</p>
        <p v-else-if="mode === 'lower'" class="mode-box">{{ t('shop3.upgrade.lower', { name: currentName }) }}</p>
        <p v-else-if="mode === 'soon'" class="mode-box">{{ current?.renewalSoon ? t('shop3.upgrade.soon') : t('shop3.upgrade.unavailable') }}</p>
        <p v-else-if="mode === 'upgrade'" class="mode-box upgrade">{{ t('shop3.upgrade.offer', { from: currentName, name, fee: upgradeFee, date: untilDate, price: displayPrice }) }}</p>
        <!-- the PayPal SDK draws its buttons here (kept in the page, only hidden): the height is reserved so nothing jumps -->
        <p v-if="cardError" class="mode-box" role="alert">{{ cardError }}</p>
        <div v-show="mode === 'new' || mode === 'upgrade'" class="pay-wrap">
          <div :id="`paypal-button-container-${planId}`" class="paypal-container"></div>
          <p class="recurring">{{ t('grades.recurring') }}</p>
        </div>
      </template>
    </div>
  </article>
</template>

<script setup lang="ts">
const props = defineProps<{
  tier: number
  tierLabel: string
  name: string
  slug: string
  price: string
  perks: { icon: string; text: string }[]
  tagline?: string
  impact?: string
  planId: string
  image: string
  featured?: boolean
}>()

const { t, locale } = useI18n()
const { pseudo, consent, current, currentFor } = useShopState()
const cardError = ref('') // why the PayPal window did not open / failed, shown on the card

// what this card offers to the typed pseudo: a new subscription, an upgrade of the current one (prorated difference
// paid today, server/utils/gradeUpgrade.ts), or nothing (his grade, a lower one: no downgrade online, owner 2026-12-10)
const ORDER = ['mecene', 'bienfaiteur', 'patron']
const mode = computed<'new' | 'current' | 'lower' | 'upgrade' | 'soon'>(() => {
  const c = current.value
  if (!c || !PSEUDO_RE.test(pseudo.value)) return 'new'
  const d = ORDER.indexOf(props.slug) - ORDER.indexOf(c.tier)
  if (d === 0) return 'current'
  if (d < 0) return 'lower'
  return c.quotes[props.slug] ? 'upgrade' : 'soon'
})
const NAMES: Record<string, string> = { mecene: 'Mécène', bienfaiteur: 'Bienfaiteur', patron: 'Patron' }
const currentName = computed(() => NAMES[current.value?.tier ?? ''] ?? '')
const upgradeFee = computed(() => { const f = current.value?.quotes[props.slug] ?? ''; return locale.value === 'en' ? f : f.replace('.', ',') })
const untilDate = computed(() => (current.value?.until ? new Date(current.value.until + 'T12:00:00').toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' }) : ''))
let upgrading = false
let clickedPseudo = '' // pseudo at the click: the subscription, the thanks and the refresh use it
// shown in place of the PayPal button once the subscription is approved (no browser alert)
const thanks = ref('')
const thanksName = ref('')
const PSEUDO_RE = /^[A-Za-z0-9_]{3,16}$/ // same rule as server/utils/gradeOrders.ts
const promo = useState<{ active: boolean; end: string } | null>('grade-promo', () => null)

// line icons of the perks (24 px grid, stroke)
const ICONS: Record<string, string> = {
  crown: 'M3 18h18M4 8l4 4 4-7 4 7 4-4-2 10H6z',
  sparkles: 'M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z',
  feather: 'M20 4c-6 0-12 5-13 13l-3 3M7 17c5 0 9-2 11-6M10 13h6',
  star: 'M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.6-4.1 6.1-.6z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  store: 'M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6',
  medal: 'M8 3l4 6 4-6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12z',
  flag: 'M5 21V4h11l-2 4 2 4H5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  gift: 'M4 10h16v10H4zM2 7h20v3H2zM12 7v13M12 7C10 3 6 3 6 6c0 1 1 1 6 1M12 7c2-4 6-4 6-1 0 1-1 1-6 1',
  bomb: 'M10 21a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM8 7.5V6h4v1.5M10 6c0-2 2-3 4-3M17 2l.6 1.6M20.5 4l-1.6.6M19.5 7.5l-1.2-1',
}

// gift (Patron, during an offer): explicit choice, friend's account checked at Mojang and shown with his head
const giftOffer = computed(() => props.slug === 'patron' && !!promo.value?.active && mode.value === 'new') // an upgrade fee is not a Patron month
const giftMode = ref<'' | 'friend' | 'later'>('')
const friend = ref('')
const friendState = ref<'' | 'checking' | 'found' | 'missing' | 'self'>('')
const friendName = ref('')
const friendId = ref('')
const giftError = ref('')
const pseudoOk = computed(() => PSEUDO_RE.test(pseudo.value))
const endDate = computed(() => (promo.value?.end ? new Date(promo.value.end + 'T12:00:00').toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' }) : ''))
// the "gift" perk line only shows while an offer runs
const shownPerks = computed(() => props.perks.filter((p) => p.icon !== 'gift' || giftOffer.value))
let checkTimer: ReturnType<typeof setTimeout> | undefined
function onFriendInput() {
  giftError.value = ''
  friendState.value = ''
  clearTimeout(checkTimer)
  const name = friend.value
  if (!PSEUDO_RE.test(name)) return
  if (name.toLowerCase() === pseudo.value.toLowerCase()) { friendState.value = 'self'; return }
  friendState.value = 'checking'
  checkTimer = setTimeout(async () => {
    try {
      const r = await $fetch<{ found: boolean; name?: string; id?: string; unknown?: boolean }>('/api/mc/profile', { query: { name } })
      if (friend.value !== name) return
      if (r.found) { friendState.value = 'found'; friendName.value = r.name!; friendId.value = r.id! }
      else if (r.unknown) { friendState.value = 'found'; friendName.value = name; friendId.value = name } // Mojang down: do not block
      else friendState.value = 'missing'
    } catch { friendState.value = 'missing' }
  }, 450)
}
/** Blocking message when the gift step is not done, '' when it is. */
function giftProblem(): string {
  if (!giftOffer.value) return ''
  if (!giftMode.value) return t('grades.gift.choose')
  if (giftMode.value === 'friend') {
    if (friendState.value === 'self') return t('grades.gift.self')
    if (friendState.value !== 'found') return t('grades.gift.notFound')
  }
  return ''
}
// 2,99 in French, 2.99 in English
const displayPrice = computed(() => (locale.value === 'en' ? props.price : props.price.replace('.', ',')))

onMounted(() => {
  if (props.slug === 'patron' && promo.value === null) $fetch<any>('/api/promo').then((r) => (promo.value = r)).catch(() => {})
  const selector = `#paypal-button-container-${props.planId}`
  const renderPayPal = () => loadPayPal(locale.value).then((paypal) => {
    paypal.Buttons({
      style: { shape: 'rect', color: 'gold', layout: 'vertical', label: 'subscribe' },
      // no pseudo, no payment: the field is highlighted and the PayPal window does not open
      onClick: (_d: any, actions: any) => {
        // pseudo + adult / parent box of the shop's pseudo card (components/ShopPseudoCard.vue)
        if (!shopBuyerReady()) return actions.reject()
        // the grade lookup of this pseudo must be finished: a subscriber gets an upgrade, never a 2nd subscription
        if (currentFor.value !== pseudo.value) {
          cardError.value = t('shop3.upgrade.checking')
          lookupCurrent(pseudo.value).then((ok) => { cardError.value = ok ? '' : t('shop3.upgrade.checkFailed') })
          return actions.reject()
        }
        cardError.value = ''
        if (mode.value !== 'new' && mode.value !== 'upgrade') return actions.reject()
        clickedPseudo = pseudo.value
        const why = giftProblem() // Patron during an offer: who receives the Mecene must be chosen first
        if (why) { giftError.value = why; return actions.reject() }
        return actions.resolve()
      },
      // the pseudo travels with the subscription (custom_id): the server reads it back from PayPal
      // "pseudo|friend" when a Patron names a friend for the Christmas Mecene (server/utils/gradeOrders.ts parseCustomId)
      // both kinds are created by the server: an upgrade (amount and start date decided there) and a new subscription,
      // which the server refuses to a pseudo that already pays a grade (no second full subscription, whatever this
      // page shows)
      createSubscription: async () => {
        upgrading = mode.value === 'upgrade'
        try {
          if (upgrading) {
            return (await $fetch<{ id: string }>('/api/shop/upgrade', { method: 'POST', body: { pseudo: clickedPseudo, tier: props.slug, consent: consent.value } })).id
          }
          const friend = giftOffer.value && giftMode.value === 'friend' && friendState.value === 'found' ? friendName.value : ''
          return (await $fetch<{ id: string }>('/api/shop/subscribe', { method: 'POST', body: { pseudo: clickedPseudo, tier: props.slug, friend, consent: consent.value } })).id
        } catch (e: any) {
          if (e?.data?.data?.reason === 'subscribed') {
            cardError.value = t('shop3.upgrade.already')
            lookupCurrent(clickedPseudo)
          }
          throw e
        }
      },
      onApprove: async (data: any) => {
        let queued = false
        try {
          const r = await $fetch<{ queued: boolean }>('/api/paypal/confirm', { method: 'POST', body: { subscriptionID: data.subscriptionID } })
          queued = r.queued
        } catch { /* the PayPal webhook delivers the grade anyway */ }
        thanksName.value = clickedPseudo || pseudo.value
        // this pseudo now pays this grade: the cards must know it before any other click (no 2nd subscription)
        currentFor.value = ''
        lookupCurrent(thanksName.value)
        if (upgrading) {
          // the old subscription is cancelled by the server once PayPal confirms the difference (gradeUpgrade.ts):
          // not promised as done here
          thanks.value = t('shop3.upgrade.thanks', { grade: props.name })
          return
        }
        const gift = !giftOffer.value ? '' : giftMode.value === 'friend' ? t('grades.gift.thanks', { friend: friendName.value }) : t('grades.gift.thanksLater')
        thanks.value = t(queued ? 'grades.thanks' : 'grades.thanksPending', { id: data.subscriptionID }) + gift
      },
      // the upgrade could not be prepared (flood guard, renewal too close) or PayPal failed: nothing was charged
      onError: () => { if (!cardError.value) cardError.value = t('shop3.payError') },
    }).render(selector)
  }).catch(() => { /* PayPal blocked or offline: the card stays without its button */ })
  // The SDK is only fetched when the grades get close to the screen (composables/usePayPal.ts), and the buttons are
  // drawn once this card is actually displayed: on phones only the chosen grade is shown (GradesSection.vue), and a
  // card hidden with display:none never intersects the screen, so it would stay without its button once chosen.
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) return renderPayPal()
  let near = !('IntersectionObserver' in window)
  let drawn = false
  let ro: ResizeObserver | null = null
  let io: IntersectionObserver | null = null
  const tryRender = () => {
    if (drawn || !near || el.offsetWidth === 0) return
    drawn = true
    ro?.disconnect()
    renderPayPal()
  }
  if ('ResizeObserver' in window) { ro = new ResizeObserver(tryRender); ro.observe(el) }
  if (!near) {
    io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io?.disconnect(); near = true; tryRender() }
    }, { rootMargin: '600px 0px' })
    // watch the whole grid: a hidden card never intersects by itself
    io.observe(el.closest('.grades-container') ?? el)
  }
  tryRender()
  stopObserving = () => { ro?.disconnect(); io?.disconnect() }
})
let stopObserving = () => {}
onBeforeUnmount(() => stopObserving())
</script>

<style scoped>
/* ---- card: white, sand border; its 4 parts sit on the 4 rows of GradesSection's grid (subgrid) ---- */
.grade-card {
    position: relative; display: grid; grid-row: span 4; grid-template-rows: subgrid; row-gap: 0;
    background: var(--c-white); color: var(--color-text);
    border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-card);
    overflow: hidden; transition: border-color var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out);
}
.grade-card:hover { border-color: var(--c-ink-muted); }
/* browsers without subgrid: plain column, the header keeps a fixed height so the cards still line up */
@supports not (grid-template-rows: subgrid) {
    .grade-card { display: flex; flex-direction: column; }
    .perks-list { flex: 1 1 auto; }
    @media (min-width: 960px) { .card-header { min-height: 15rem; } }
}

/* Patron: "featured" treatment shared with GradesTeaser and BombPacks: 2px copper frame (4.91:1 on white, where brass
   only reached 1.89:1) + the brass "Populaire" badge */
.grade-card.featured { border: 2px solid var(--c-copper); }
.grade-card.featured:hover { border-color: var(--c-copper-dark); }

/* ---- header ---- */
.card-header { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-5); }
.title-row { display: flex; align-items: center; gap: var(--space-3); min-height: 36px; }
.tier-badge {
    flex: none; display: inline-grid; place-items: center; min-width: 36px; height: 36px; padding: 0 var(--space-2);
    border-radius: var(--radius-sm); background: var(--c-slate-900); color: var(--c-brass);
    font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-base); letter-spacing: 0.04em;
}
.grade-name {
    margin: 0; font-family: var(--font-heading); font-size: var(--fs-xl); font-weight: var(--fw-black);
    line-height: 1; text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
.popular-badge {
    margin-left: auto; flex: none; padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill);
    background: var(--c-brass); color: var(--c-brass-ink);
    font-size: var(--fs-xs); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.price { display: flex; align-items: baseline; gap: var(--space-1); margin-top: var(--space-2); }
.price-amount {
    font-family: var(--font-heading); font-size: clamp(2.25rem, 1.9rem + 1vw, 2.75rem); font-weight: var(--fw-black);
    line-height: 1; color: var(--c-copper);
}
.price-period { font-size: var(--fs-sm); color: var(--color-text-muted); }
.price-then { margin: calc(-1 * var(--space-1)) 0 0; font-size: var(--fs-sm); color: var(--color-text-muted); }
.you {
    margin: 0; align-self: flex-start; padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill);
    font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--color-text-muted); background: var(--c-paper-200);
}
.you--current { color: var(--color-success); background: var(--c-emerald-50); border: 1px solid var(--c-emerald-200); }
.you--upgrade { color: var(--c-brass-ink); background: var(--c-brass); }
.impact {
    display: flex; align-items: center; gap: var(--space-2);
    font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--color-success);
}
.impact svg { flex: none; }
.tagline { font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted); }

/* offer ribbon (Patron during an offer): full width on top of the card */
.offer-ribbon {
    margin: calc(-1 * var(--space-5)) calc(-1 * var(--space-5)) var(--space-2); padding: var(--space-2) var(--space-4);
    text-align: center; font-size: var(--fs-sm); font-weight: var(--fw-semibold);
    color: var(--c-white); background: var(--c-emerald-dark);
}

/* ---- portrait panel on dark slate ---- */
.card-scene {
    position: relative; height: 320px; overflow: hidden;
    background: var(--c-slate-900); border-block: 1px solid var(--c-slate-700);
}
/* a floor and a soft contact shadow under the feet: the character stands, it does not float */
.card-scene::before {
    content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 20%;
    background: var(--c-slate-800); border-top: 1px solid var(--c-slate-700);
}
.card-scene::after {
    content: ''; position: absolute; left: 50%; bottom: 7%; width: 44%; height: 14px; transform: translateX(-50%);
    border-radius: 50%; background: rgba(0, 0, 0, 0.35); filter: blur(6px);
}
.grade-img {
    position: absolute; z-index: 1; left: 50%; bottom: 5%; transform: translateX(-50%);
    height: 92%; width: auto; max-width: none; object-fit: contain;
    transition: transform var(--dur-slow) var(--ease-out);
}
.grade-card:hover .grade-img { transform: translateX(-50%) translateY(-4px); }
@media (prefers-reduced-motion: reduce) { .grade-card:hover .grade-img { transform: translateX(-50%); } }

/* ---- perks ---- */
.perks-list { list-style: none; margin: 0; padding: var(--space-4) var(--space-5) var(--space-2); }
.perks-list li {
    display: flex; align-items: flex-start; gap: var(--space-3); padding: var(--space-2) 0;
    font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--color-text);
    border-bottom: 1px solid var(--color-divider);
}
.perks-list li:last-child { border-bottom: none; }
.perks-list .perk-icon { width: 18px; height: 18px; flex-shrink: 0; margin-top: 1px; color: var(--c-copper); }
.perks-list li.perk-gift { font-weight: var(--fw-semibold); }
.perks-list li.perk-gift .perk-icon { color: var(--color-success); }

/* ---- payment (bottom of the card: the buttons sit on one line across the cards) ---- */
.card-foot {
    display: flex; flex-direction: column; justify-content: flex-end; gap: var(--space-3); padding: var(--space-4) var(--space-5) var(--space-5);
    container-type: inline-size;
}
/* PayPal's two vertical subscription buttons (PayPal + card) are 114 px high, 140 px once the container is 300 px wide
   or more (measured): reserved so the page does not jump when they load */
.paypal-container { position: relative; z-index: 1; min-height: 114px; }
@container (min-width: 300px) { .paypal-container { min-height: 140px; } }
.mode-box {
    margin: 0; padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm);
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text);
    background: var(--c-paper); border: 1px solid var(--color-border);
}
.mode-box.current { color: var(--color-success); font-weight: var(--fw-semibold); background: var(--c-emerald-50); border-color: var(--c-emerald-200); }
.mode-box.upgrade { border-color: var(--c-copper); border-left-width: 4px; }
.pay-wrap { display: flex; flex-direction: column; gap: var(--space-3); }
.recurring { font-size: var(--fs-xs); line-height: var(--lh-snug); color: var(--color-text-muted); text-align: center; }
.thanks-box {
    padding: var(--space-4); border-radius: var(--radius-sm);
    background: var(--c-emerald-50); border: 1px solid var(--color-success); border-left-width: 4px;
}
.thanks-box p { font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text); margin: 0; }
.thanks-box .thanks-title {
    font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); text-transform: uppercase;
    color: var(--color-success); margin-bottom: var(--space-1);
}

/* ---- gift step (Patron during an offer) ---- */
.gift {
    display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-border); border-left: 4px solid var(--color-success); border-radius: var(--radius-sm);
    background: var(--c-paper);
}
.gift.invalid { border-color: var(--color-danger); }
.gift-title { font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--color-text); margin-bottom: var(--space-1); }
.gift-option { display: flex; align-items: center; gap: var(--space-3); min-height: var(--tap); font-size: var(--fs-sm); color: var(--color-text); cursor: pointer; }
.gift-option input { accent-color: var(--c-copper); width: 20px; height: 20px; flex: none; cursor: pointer; }
.gift-friend { display: flex; flex-direction: column; gap: var(--space-2); padding-left: var(--space-6); }
.gift-friend input {
    min-height: var(--tap); padding: 0 var(--space-3); font-size: var(--fs-base); border-radius: var(--radius-sm);
    background: var(--c-white); border: 1px solid var(--color-text-muted); color: var(--color-text);
}
.gift-friend input:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.gift-check { display: flex; align-items: center; gap: var(--space-2); min-height: 32px; font-size: var(--fs-sm); color: var(--color-text-muted); }
.gift-check .head { border-radius: 4px; image-rendering: pixelated; }
.gift-check .ok { color: var(--color-success); font-weight: var(--fw-medium); }
.gift-check .bad, .gift-error { color: var(--color-danger); }
.gift-hint { font-size: var(--fs-xs); line-height: var(--lh-snug); color: var(--color-text-muted); padding-left: var(--space-6); }
.gift-error { font-size: var(--fs-sm); font-weight: var(--fw-medium); }
.gift-summary {
    font-size: var(--fs-sm); text-align: center; color: var(--color-text); margin: 0;
    padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); background: var(--c-paper-200);
}

/* narrow cards (the grid of GradesSection is a size container: next to the shop's pseudo card, or a mid-size screen) */
@container grades (max-width: 900px) and (min-width: 600px) {
    .card-header, .perks-list, .card-foot { padding-inline: var(--space-4); }
    .offer-ribbon { margin-inline: calc(-1 * var(--space-4)); }
    .card-scene { height: 280px; }
    .popular-badge { padding-inline: var(--space-2); }
}
@media (max-width: 479px) {
    .card-header, .perks-list, .card-foot { padding-inline: var(--space-4); }
    .offer-ribbon { margin-inline: calc(-1 * var(--space-4)); }
}
@container grades (max-width: 860px) and (min-width: 600px) {
    /* three narrow cards: the badge goes under the name instead of squeezing it */
    .title-row { flex-wrap: wrap; }
    .popular-badge { margin-left: 0; order: 3; }
}
</style>
