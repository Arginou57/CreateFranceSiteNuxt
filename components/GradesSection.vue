<template>
  <section id="grades" class="grades-section">
    <template v-if="!page">
      <h2 class="section-title">{{ t('grades.title') }}</h2>
      <p class="section-subtitle">{{ t('grades.subtitle') }}</p>
      <GoalBar />
    </template>
    <!-- one pseudo for the three cards: sent to PayPal with the subscription (custom_id), then to the Ranks mod -->
    <div class="buy-box">
      <label class="pseudo-field" :class="{ invalid: pseudoError }">
        <span class="pseudo-label">{{ t('grades.pseudoLabel') }}</span>
        <span class="pseudo-row">
          <img v-if="buyerState === 'found'" :src="`https://mc-heads.net/avatar/${buyerId}/32`" alt="" width="32" height="32" class="head">
          <input
            v-model.trim="pseudo"
            type="text"
            maxlength="16"
            autocomplete="nickname"
            spellcheck="false"
            :placeholder="t('grades.pseudoPlaceholder')"
            @input="onPseudoInput"
          >
        </span>
        <span v-if="pseudoError" class="pseudo-error" role="alert">{{ t('grades.pseudoError') }}</span>
        <span v-else-if="buyerState === 'found'" class="pseudo-ok">✓ {{ t('grades.buyerFound', { name: buyerName }) }}</span>
        <span v-else-if="buyerState === 'missing'" class="pseudo-warn">{{ t('grades.buyerMissing') }}</span>
        <span v-else class="pseudo-hint">{{ t('grades.pseudoHint') }}</span>
      </label>
      <!-- a PayPal subscription needs a PayPal account (adults): asked before the PayPal window opens -->
      <label class="consent" :class="{ invalid: consentError }">
        <input v-model="consent" type="checkbox" @change="consentError = false">
        <span>{{ t('grades.consent') }}</span>
      </label>
      <span v-if="consentError" class="pseudo-error consent-error" role="alert">{{ t('grades.consentError') }}</span>
    </div>
    <!-- mobile: the three grades as compact rows (prices visible at once), only the chosen card below -->
    <div class="tier-pick" role="radiogroup" :aria-label="t('grades.pick')">
      <button
        v-for="g in pickOrder"
        :key="g.slug"
        type="button"
        role="radio"
        class="tier-row"
        :class="{ on: chosen === g.slug }"
        :aria-checked="chosen === g.slug"
        @click="chosen = g.slug"
      >
        <span class="tier-dot" aria-hidden="true" />
        <span class="tier-name">{{ g.name }}<em v-if="g.featured">{{ t('grades.popular') }}</em></span>
        <span class="tier-price">{{ priceOf(g.price) }} €<small>{{ t('grades.period') }}</small></span>
      </button>
    </div>
    <div class="grades-container">
      <GradeCard
        v-for="grade in grades"
        :key="grade.planId"
        v-bind="grade"
        :class="{ 'not-chosen': chosen !== grade.slug }"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
// page: the /boutique page draws its own heading and goal (no section title here)
defineProps<{ page?: boolean }>()
// shared with GradeCard.vue (PayPal buttons read them when clicked)
const pseudo = useState('grade-pseudo', () => '')
const pseudoError = useState('grade-pseudo-error', () => false)
const consent = useState('grade-consent', () => false)
const consentError = useState('grade-consent-error', () => false)
// Rank names are the in-game tags ([Mecene], [Bienfaiteur], [Patron]) and the PayPal plan ids never change;
// the perks come from the locale files (grades.perks.<slug>).
const { t, tm, rt, locale } = useI18n()
const route = useRoute()
const PSEUDO_RE = /^[A-Za-z0-9_]{3,16}$/

// the buyer's account is looked up (head shown); never blocking: Mojang may be down, a typo only gets a warning
const buyerState = ref<'' | 'found' | 'missing'>('')
const buyerName = ref('')
const buyerId = ref('')
let buyerTimer: ReturnType<typeof setTimeout> | undefined
function onPseudoInput() {
  pseudoError.value = false
  buyerState.value = ''
  clearTimeout(buyerTimer)
  const name = pseudo.value
  if (!PSEUDO_RE.test(name)) return
  buyerTimer = setTimeout(async () => {
    try {
      const r = await $fetch<{ found: boolean; name?: string; id?: string; unknown?: boolean }>('/api/mc/profile', { query: { name } })
      if (pseudo.value !== name || r.unknown) return
      if (r.found) { buyerState.value = 'found'; buyerName.value = r.name!; buyerId.value = r.id! } else buyerState.value = 'missing'
    } catch { /* lookup down: nothing shown */ }
  }, 450)
}

// mobile picker: most expensive first (Patron, the "Populaire" one, is chosen by default)
const chosen = ref('patron')
const priceOf = (p: string) => (locale.value === 'en' ? p : p.replace('.', ','))
// each perk: { icon, text } (icon names: components/GradeCard.vue ICONS)
const perksOf = (slug: string) => (tm(`grades.perks.${slug}`) as unknown as any[]).map((p) => ({ icon: rt(p.icon), text: rt(p.text) }))

const gradeData = [
  {
    tier: 1,
    tierLabel: 'I',
    name: 'Mecene',
    slug: 'mecene',
    price: '2.99',
    image: '/images/mecene-v3.webp',
    planId: 'P-0MC85129CX493101DNHDRBOA',
  },
  {
    tier: 2,
    tierLabel: 'II',
    name: 'Bienfaiteur',
    slug: 'bienfaiteur',
    price: '5.99',
    image: '/images/bienfaiteur-v3.webp',
    planId: 'P-48M95932LE9502235NHDRDCY',
  },
  {
    tier: 3,
    tierLabel: 'III',
    name: 'Patron',
    slug: 'patron',
    price: '9.99',
    image: '/images/patron-v3.webp',
    planId: 'P-3DT928258J300445TNHDRFMA',
    featured: true, // best seller (owner 2026-12-01)
  },
]
const grades = computed(() => gradeData.map((g) => ({ ...g, perks: perksOf(g.slug), tagline: t(`grades.tagline.${g.slug}`), impact: t(`grades.impact.${g.slug}`) })))
const pickOrder = [...gradeData].reverse()

onMounted(() => {
  // in-game / launcher link: /boutique?pseudo=Steve fills the field (and picks a grade with &grade=mecene)
  const q = String(route.query.pseudo ?? '')
  if (!pseudo.value && PSEUDO_RE.test(q)) { pseudo.value = q; onPseudoInput() }
  const g = String(route.query.grade ?? '')
  if (gradeData.some((d) => d.slug === g)) chosen.value = g

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('visible'), i * 100)
      }
    })
  }, { threshold: 0.1 })

  document.querySelectorAll('.grade-card').forEach(c => observer.observe(c))

})
</script>

<style scoped>
.grades-section { position: relative; z-index: 2; padding: 5rem 2rem; max-width: 1100px; margin: 0 auto; }

.grades-container { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.5rem; align-items: stretch; }

.donate-notice {
    display: flex; align-items: center; gap: 0.6rem;
    background: rgba(242, 166, 90, 0.08); border: 1px solid rgba(242, 166, 90, 0.25);
    border-radius: 10px; padding: 0.8rem 1.2rem; margin-bottom: 2rem;
    font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5;
    text-align: left;
}
.donate-notice .notice-icon { color: var(--mandarine); font-size: 1.2rem; flex-shrink: 0; }
.donate-notice :deep(strong) { color: var(--terre-cuite); }

.buy-box { max-width: 420px; margin: 0 auto 2rem; display: flex; flex-direction: column; gap: 0.7rem; text-align: left; }
.pseudo-field { display: flex; flex-direction: column; gap: 0.4rem; }
.pseudo-label { font-size: 0.85rem; font-weight: 600; color: var(--text-primary); }
.pseudo-row { display: flex; align-items: center; gap: 0.6rem; }
.pseudo-row .head { border-radius: 6px; image-rendering: pixelated; flex-shrink: 0; }
.pseudo-field input {
    flex: 1; min-width: 0; font: inherit; font-size: 1rem; padding: 0.7rem 0.9rem; border-radius: 10px;
    background: var(--glass); border: 1px solid var(--glass-border); color: var(--text-primary);
    outline: none; transition: border-color 0.2s ease;
}
.pseudo-field input:focus { border-color: var(--terre-cuite); }
.pseudo-field.invalid input { border-color: #d9534f; }
.pseudo-error { font-size: 0.8rem; color: #d9534f; }
.pseudo-ok { font-size: 0.8rem; color: var(--sauge-dark, #7fb27f); }
.pseudo-warn { font-size: 0.8rem; color: var(--mandarine); }
.pseudo-hint { font-size: 0.78rem; color: var(--text-muted); }
.consent { display: flex; gap: 0.55rem; align-items: flex-start; font-size: 0.82rem; line-height: 1.45; color: var(--text-secondary); cursor: pointer; }
.consent input { margin-top: 0.15rem; accent-color: var(--terre-cuite); width: 16px; height: 16px; flex-shrink: 0; }
.consent.invalid span { color: #d9534f; }
.consent-error { margin-top: -0.3rem; }

/* compact picker: mobile only (desktop shows the three cards side by side) */
.tier-pick { display: none; }
.tier-row {
    display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 0.7rem; width: 100%;
    font: inherit; text-align: left; cursor: pointer; padding: 0.8rem 1rem; border-radius: 12px;
    background: var(--glass); border: 1px solid var(--glass-border); color: var(--text-primary);
}
.tier-row.on { border-color: var(--terre-cuite); box-shadow: 0 0 0 1px var(--terre-cuite) inset; }
.tier-dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--text-muted); }
.tier-row.on .tier-dot { border-color: var(--terre-cuite); background: radial-gradient(circle, var(--terre-cuite) 45%, transparent 50%); }
.tier-name { font-family: 'Orbitron', sans-serif; font-weight: 700; font-size: 0.9rem; display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
.tier-name em {
    font-style: normal; font-family: inherit; font-size: 0.58rem; text-transform: uppercase; letter-spacing: 1px; color: #fff;
    background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine)); padding: 0.15rem 0.5rem; border-radius: 20px;
}
.tier-price { font-family: 'Orbitron', sans-serif; font-weight: 800; color: var(--terre-cuite); white-space: nowrap; }
.tier-price small { font-size: 0.7rem; font-weight: 400; color: var(--text-muted); }

@media (max-width: 768px) {
    .grades-section { padding: 2.5rem 1rem 4rem; }
    .tier-pick { display: flex; flex-direction: column; gap: 0.5rem; max-width: 420px; margin: 0 auto 1.2rem; }
    .grades-container { grid-template-columns: 1fr; max-width: 420px; margin: 0 auto; }
    .grades-container > .not-chosen { display: none; }
}
</style>
