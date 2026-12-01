<template>
  <div class="grade-card" :class="{ featured }" :data-tier="tier">
    <div v-if="featured" class="popular-badge">{{ t('grades.popular') }}</div>
    <div class="card-header">
      <div class="tier-badge">{{ tierLabel }}</div>
      <h3 class="grade-name">{{ name }}</h3>
      <div class="price">{{ t('grades.price', { price: displayPrice }) }}<span>{{ t('grades.period') }}</span></div>
    </div>
    <div class="card-scene" :class="`scene-${slug}`">
      <div class="scene-bg"></div>
      <img :src="image" :alt="name" class="grade-img">
    </div>
    <ul class="perks-list">
      <li v-for="perk in perks" :key="perk">
        <span class="perk-icon">&#9881;</span> {{ perk }}
      </li>
    </ul>
    <!-- Christmas offer (server/api/promo.get.ts): a Patron offers one month of Mecene to a friend -->
    <div v-if="slug === 'patron' && promo?.active" class="gift">
      <span class="gift-title">🎁 {{ t('grades.giftTitle') }}</span>
      <input v-model.trim="friend" type="text" maxlength="16" spellcheck="false" :placeholder="t('grades.giftPlaceholder')">
      <span class="gift-hint">{{ t('grades.giftHint') }}</span>
    </div>
    <div :id="`paypal-button-container-${planId}`" class="paypal-container"></div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  tier: number
  tierLabel: string
  name: string
  slug: string
  price: string
  perks: string[]
  planId: string
  image: string
  featured?: boolean
}>()

const { t, locale } = useI18n()
const pseudo = useState('grade-pseudo', () => '')
const pseudoError = useState('grade-pseudo-error', () => false)
const PSEUDO_RE = /^[A-Za-z0-9_]{3,16}$/ // same rule as server/utils/gradeOrders.ts
const promo = useState<{ active: boolean; end: string } | null>('grade-promo', () => null)
const friend = ref('')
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
        if (PSEUDO_RE.test(pseudo.value)) return actions.resolve()
        pseudoError.value = true
        document.querySelector('.pseudo-field input')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        return actions.reject()
      },
      // the pseudo travels with the subscription (custom_id): the server reads it back from PayPal
      // "pseudo|friend" when a Patron names a friend for the Christmas Mecene (server/utils/gradeOrders.ts parseCustomId)
      createSubscription: (_d: any, actions: any) => actions.subscription.create({
        plan_id: props.planId,
        custom_id: props.slug === 'patron' && promo.value?.active && PSEUDO_RE.test(friend.value) ? `${pseudo.value}|${friend.value}` : pseudo.value,
      }),
      onApprove: async (data: any) => {
        let queued = false
        try {
          const r = await $fetch<{ queued: boolean }>('/api/paypal/confirm', { method: 'POST', body: { subscriptionID: data.subscriptionID } })
          queued = r.queued
        } catch { /* the PayPal webhook delivers the grade anyway */ }
        alert(t(queued ? 'grades.thanks' : 'grades.thanksPending', { id: data.subscriptionID }))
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
    position: relative; border-radius: 16px; padding: 2rem;
    background: var(--glass); border: 1px solid var(--glass-border);
    backdrop-filter: blur(12px); transition: all 0.4s ease;
    opacity: 0; transform: translateY(20px); overflow: hidden;
}

.grade-card.visible { opacity: 1; transform: translateY(0); }
.grade-card:hover { border-color: rgba(212, 118, 78, 0.18); }

.grade-card.featured { border-color: rgba(212, 118, 78, 0.2); box-shadow: 0 0 30px rgba(212, 118, 78, 0.06); }
.grade-card.featured.visible { transform: scale(1.02); }
.grade-card.featured:hover { transform: scale(1.04); }

.popular-badge {
    position: absolute; top: 1rem; right: 1rem;
    background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine));
    color: #fff; font-size: 0.65rem; font-weight: 700;
    text-transform: uppercase; letter-spacing: 1px;
    padding: 0.25rem 0.7rem; border-radius: 20px; z-index: 3;
}

.card-header { text-align: center; margin-bottom: 1.5rem; }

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

.grade-img {
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    height: 100%; width: auto; object-fit: contain;
    filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.3));
    transition: transform 0.4s ease;
}

.grade-card:hover .grade-img { transform: translate(-50%, -50%) scale(1.05); }

/* Perks */
.perks-list { list-style: none; margin-bottom: 1.5rem; }
.perks-list li { display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem 0; color: var(--text-secondary); font-size: 0.85rem; border-bottom: 1px solid var(--border-light); font-weight: 300; }
.perks-list li:last-child { border-bottom: none; }
.perk-icon { color: var(--terre-cuite); font-size: 0.7rem; flex-shrink: 0; }

.paypal-container { position: relative; z-index: 3; margin-top: 0.5rem; }
.gift { position: relative; z-index: 3; display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 0.9rem; padding: 0.8rem; border-radius: 10px;
    background: rgba(143, 174, 139, 0.08); border: 1px dashed rgba(143, 174, 139, 0.45); }
.gift-title { font-size: 0.85rem; font-weight: 600; color: var(--text-primary); }
.gift input { font: inherit; font-size: 0.9rem; padding: 0.5rem 0.7rem; border-radius: 8px; background: var(--glass); border: 1px solid var(--glass-border); color: var(--text-primary); outline: none; }
.gift input:focus { border-color: var(--sauge); }
.gift-hint { font-size: 0.75rem; color: var(--text-secondary); line-height: 1.4; }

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
