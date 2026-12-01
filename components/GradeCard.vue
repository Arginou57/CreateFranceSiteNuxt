<template>
  <div class="grade-card" :class="{ featured, offer: giftOffer }" :data-tier="tier">
    <div v-if="featured" class="popular-badge">{{ t('grades.popular') }}</div>
    <div v-if="giftOffer" class="offer-ribbon">{{ t('grades.gift.ribbon') }}<span v-if="promo?.end"> · {{ t('grades.gift.until', { date: endDate }) }}</span></div>
    <div class="card-header">
      <div class="tier-badge">{{ tierLabel }}</div>
      <h3 class="grade-name">{{ name }}</h3>
      <div class="price">{{ t('grades.price', { price: displayPrice }) }}<span>{{ t('grades.period') }}</span></div>
      <p v-if="impact" class="impact">{{ impact }}</p>
      <p class="tagline">{{ tagline }}</p>
    </div>
    <div class="card-scene" :class="`scene-${slug}`">
      <div class="scene-bg"></div>
      <img :src="image" :alt="name" class="grade-img">
    </div>
    <ul class="perks-list">
      <li v-for="perk in shownPerks" :key="perk.text" :class="{ 'perk-gift': perk.icon === 'gift' }">
        <svg class="perk-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path :d="ICONS[perk.icon] || ICONS.sparkles" />
        </svg>
        <span>{{ perk.text }}</span>
      </li>
    </ul>

    <!-- gift step (Patron, only while an offer runs: server/api/promo.get.ts): who receives the month of Mecene -->
    <div v-if="giftOffer" class="gift" :class="{ invalid: giftError }" role="radiogroup" :aria-labelledby="`gift-title-${slug}`">
      <p :id="`gift-title-${slug}`" class="gift-title">🎁 {{ t('grades.gift.title') }}</p>
      <label class="gift-option">
        <input v-model="giftMode" type="radio" value="friend" @change="giftError = ''">
        <span>{{ t('grades.gift.friend') }}</span>
      </label>
      <div v-if="giftMode === 'friend'" class="gift-friend">
        <input v-model.trim="friend" type="text" maxlength="16" spellcheck="false" autocomplete="off" :placeholder="t('grades.gift.placeholder')" @input="onFriendInput">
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
      <div :id="`paypal-button-container-${planId}`" class="paypal-container"></div>
      <p class="recurring">{{ t('grades.recurring') }}</p>
    </template>
  </div>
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
const pseudo = useState('grade-pseudo', () => '')
const pseudoError = useState('grade-pseudo-error', () => false)
const consent = useState('grade-consent', () => false)
const consentError = useState('grade-consent-error', () => false)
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
const giftOffer = computed(() => props.slug === 'patron' && !!promo.value?.active)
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
  const renderPayPal = () => loadPayPal().then((paypal) => {
    paypal.Buttons({
      style: { shape: 'rect', color: 'gold', layout: 'vertical', label: 'subscribe' },
      // no pseudo, no payment: the field is highlighted and the PayPal window does not open
      onClick: (_d: any, actions: any) => {
        if (!PSEUDO_RE.test(pseudo.value)) {
          pseudoError.value = true
          document.querySelector('.pseudo-field input')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          return actions.reject()
        }
        if (!consent.value) { // adult, or a parent's agreement (a PayPal account is for adults)
          consentError.value = true
          document.querySelector('.consent')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          return actions.reject()
        }
        const why = giftProblem() // Patron during an offer: who receives the Mecene must be chosen first
        if (why) { giftError.value = why; return actions.reject() }
        return actions.resolve()
      },
      // the pseudo travels with the subscription (custom_id): the server reads it back from PayPal
      // "pseudo|friend" when a Patron names a friend for the Christmas Mecene (server/utils/gradeOrders.ts parseCustomId)
      createSubscription: (_d: any, actions: any) => actions.subscription.create({
        plan_id: props.planId,
        custom_id: giftOffer.value && giftMode.value === 'friend' && friendState.value === 'found' ? `${pseudo.value}|${friendName.value}` : pseudo.value,
      }),
      onApprove: async (data: any) => {
        let queued = false
        try {
          const r = await $fetch<{ queued: boolean }>('/api/paypal/confirm', { method: 'POST', body: { subscriptionID: data.subscriptionID } })
          queued = r.queued
        } catch { /* the PayPal webhook delivers the grade anyway */ }
        const gift = !giftOffer.value ? '' : giftMode.value === 'friend' ? t('grades.gift.thanks', { friend: friendName.value }) : t('grades.gift.thanksLater')
        thanksName.value = pseudo.value
        thanks.value = t(queued ? 'grades.thanks' : 'grades.thanksPending', { id: data.subscriptionID }) + gift
      },
    }).render(selector)
  }).catch(() => { /* PayPal blocked or offline: the card stays without its button */ })
  // the SDK is only fetched when the card gets close to the screen (composables/usePayPal.ts)
  const el = document.querySelector(selector)
  if (!el || !('IntersectionObserver' in window)) return renderPayPal()
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); renderPayPal() }
  }, { rootMargin: '600px 0px' })
  io.observe(el)
})
</script>

<style scoped>
.grade-card {
    position: relative; border-radius: 16px; padding: 2rem; display: flex; flex-direction: column;
    background: var(--glass); border: 1px solid var(--glass-border);
    backdrop-filter: blur(12px); transition: all 0.4s ease;
    opacity: 0; transform: translateY(20px); overflow: hidden;
}

.grade-card.visible { opacity: 1; transform: translateY(0); }
.grade-card:hover { border-color: rgba(212, 118, 78, 0.18); }

.grade-card.featured { border-color: rgba(212, 118, 78, 0.2); box-shadow: 0 0 30px rgba(212, 118, 78, 0.06); }
/* same size as the others (aligned row): the glow, the border and the badge make it stand out */
.grade-card.featured { border-color: rgba(212, 118, 78, 0.45); box-shadow: 0 0 34px rgba(212, 118, 78, 0.12); }
.grade-card:hover { transform: translateY(-3px); }

.popular-badge {
    position: absolute; top: 1rem; right: 1rem;
    background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine));
    color: #fff; font-size: 0.65rem; font-weight: 700;
    text-transform: uppercase; letter-spacing: 1px;
    padding: 0.25rem 0.7rem; border-radius: 20px; z-index: 3;
}

.card-header { text-align: center; margin-bottom: 1.5rem; }
/* side by side: headers of one height so the portraits and the perk lists start on the same line */
@media (min-width: 769px) { .card-header { min-height: 15.5rem; } }

.tier-badge {
    display: inline-flex; align-items: center; justify-content: center;
    width: 36px; height: 36px; border-radius: 50%;
    border: 2px solid var(--terre-cuite); color: var(--terre-cuite);
    font-family: 'Orbitron', sans-serif; font-weight: 700; font-size: 0.8rem; margin-bottom: 0.6rem;
}

.grade-name {
    font-family: 'Orbitron', sans-serif; font-size: 1.2rem; font-weight: 700;
    color: var(--text-primary); text-transform: uppercase; letter-spacing: 2px; margin-bottom: 0.4rem;
}

.price { font-family: 'Orbitron', sans-serif; font-size: 2rem; font-weight: 900; color: var(--terre-cuite); }
.price span { font-size: 0.8rem; font-weight: 400; color: var(--text-muted); }

/* Scenes */
.card-scene {
    position: relative; width: 100%; height: 340px; border-radius: 12px; overflow: hidden;
    margin-bottom: 1.5rem; background: rgba(212, 118, 78, 0.03); border: 1px solid var(--border);
}

.scene-bg { position: absolute; inset: 0; background: radial-gradient(circle at 50% 80%, rgba(212, 118, 78, 0.06) 0%, transparent 60%); }

/* cut-out portraits (transparent background): whole character, soft shadow */
.grade-img {
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    height: 96%; width: auto; max-width: 100%; object-fit: contain;
    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.45));
    transition: transform 0.4s ease;
}

.grade-card:hover .grade-img { transform: translate(-50%, -50%) scale(1.05); }

/* Perks */
.perks-list { list-style: none; margin-bottom: 1.5rem; flex: 1 1 auto; }
.perks-list li { display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem 0; color: var(--text-secondary); font-size: 0.85rem; border-bottom: 1px solid var(--border-light); font-weight: 300; }
.perks-list li:last-child { border-bottom: none; }
.perk-icon { color: var(--terre-cuite); font-size: 0.7rem; flex-shrink: 0; }

.paypal-container { position: relative; z-index: 3; margin-top: 0.5rem; }
.impact { margin-top: 0.35rem; font-size: 0.8rem; font-weight: 600; color: var(--sauge-dark); }
.impact::before { content: '\23F1\FE0E\00A0'; }
.recurring { margin-top: 0.6rem; font-size: 0.72rem; line-height: 1.45; color: var(--text-muted); text-align: center; }
.thanks-box { margin-top: 1rem; padding: 1rem 1.1rem; border-radius: 12px; background: rgba(127, 178, 127, 0.1); border: 1px solid rgba(127, 178, 127, 0.4); }
.thanks-box p { font-size: 0.85rem; line-height: 1.55; color: var(--text-secondary); margin: 0; }
.thanks-box .thanks-title { font-family: 'Orbitron', sans-serif; font-weight: 700; color: var(--sauge-dark, #7fb27f); margin-bottom: 0.4rem; }
.tagline { margin-top: 0.6rem; font-size: 0.82rem; line-height: 1.45; color: var(--text-secondary); font-weight: 300; }
.perks-list .perk-icon { width: 16px; height: 16px; flex-shrink: 0; color: var(--terre-cuite); }
.perks-list li.perk-gift { color: var(--text-primary); font-weight: 500; }
.perks-list li.perk-gift .perk-icon { color: var(--sauge); }
.offer-ribbon {
    position: relative; z-index: 3; margin: -2rem -2rem 1.2rem; padding: 0.55rem 1rem; text-align: center;
    font-size: 0.8rem; font-weight: 600; color: #fff; background: linear-gradient(90deg, var(--sauge-dark), var(--sauge));
}
.grade-card.offer { border-color: rgba(143, 174, 139, 0.45); }
.grade-card.offer .popular-badge { top: 3.6rem; }
.gift { position: relative; z-index: 3; border: 1px solid rgba(143, 174, 139, 0.45); border-radius: 12px; padding: 0.9rem 1rem; margin: 0 0 0.8rem;
    background: rgba(143, 174, 139, 0.07); display: flex; flex-direction: column; gap: 0.5rem; }
.gift.invalid { border-color: #d9534f; }
.gift-title { font-size: 0.9rem; font-weight: 600; color: var(--text-primary); }
.gift-option { display: flex; align-items: center; gap: 0.55rem; font-size: 0.88rem; color: var(--text-primary); cursor: pointer; }
.gift-option input { accent-color: var(--sauge); width: 16px; height: 16px; }
.gift-friend { display: flex; flex-direction: column; gap: 0.4rem; padding-left: 1.6rem; }
.gift-friend input { font: inherit; font-size: 0.9rem; padding: 0.5rem 0.7rem; border-radius: 8px; background: var(--glass); border: 1px solid var(--glass-border); color: var(--text-primary); outline: none; }
.gift-friend input:focus { border-color: var(--sauge); }
.gift-check { display: flex; align-items: center; gap: 0.5rem; min-height: 32px; font-size: 0.8rem; color: var(--text-secondary); }
.gift-check .head { border-radius: 4px; image-rendering: pixelated; }
.gift-check .ok { color: var(--sauge); font-weight: 500; }
.gift-check .bad, .gift-error { color: #e57373; }
.gift-hint { font-size: 0.76rem; color: var(--text-secondary); padding-left: 1.6rem; }
.gift-error { font-size: 0.8rem; }
.gift-summary { position: relative; z-index: 3; font-size: 0.82rem; text-align: center; color: var(--text-primary); margin: 0 0 0.6rem;
    padding: 0.5rem; border-radius: 8px; background: rgba(255, 255, 255, 0.04); }

/* Patron - accent sauge */
.grade-card[data-tier="3"] .tier-badge { border-color: var(--sauge); color: var(--sauge); }
.grade-card[data-tier="3"] .grade-name { color: var(--sauge-dark); }
.grade-card[data-tier="3"] .price { color: var(--sauge-dark); }
.grade-card[data-tier="3"] .perk-icon { color: var(--sauge); }

@media (max-width: 768px) {
    .grade-card.featured.visible { transform: scale(1); }
    .grade-card.featured:hover { transform: translateY(-4px); }
}
</style>
