<template>
  <UiSection
    id="grades"
    class="grades-section"
    tone="light"
    align="center"
    :eyebrow="page ? t('shop2.grades.eyebrow') : undefined"
    :title="page ? t('shop2.grades.title') : t('grades.title')"
    :lead="t('grades.subtitle')"
  >
    <GoalBar v-if="!page" class="grades-goal" />

    <!-- one pseudo for the three cards (and the bomb packs): sent to PayPal with the subscription (custom_id), then to the Ranks mod -->
    <div id="pseudo" class="buy-box">
      <p class="step"><span class="step-num step-num--sm" aria-hidden="true">1</span>{{ t('shop2.grades.step1') }}</p>
      <!-- the label only names the field; the help / error / account messages are linked by aria-describedby -->
      <div class="pseudo-field" :class="{ invalid: pseudoError }">
        <label for="pseudo-input" class="pseudo-label">{{ t('grades.pseudoLabel') }}</label>
        <span class="pseudo-row">
          <span class="head-slot" aria-hidden="true">
            <img v-if="buyerState === 'found'" :src="`https://mc-heads.net/avatar/${buyerId}/32`" alt="" width="32" height="32" class="head">
            <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
          </span>
          <input
            id="pseudo-input"
            v-model.trim="pseudo"
            type="text"
            :aria-describedby="pseudoError ? 'pseudo-err' : 'pseudo-msg'"
            maxlength="16"
            autocomplete="nickname"
            spellcheck="false"
            :aria-invalid="pseudoError || undefined"
            :placeholder="t('grades.pseudoPlaceholder')"
            @input="onPseudoInput"
          >
        </span>
        <p v-if="pseudoError" id="pseudo-err" class="pseudo-msg pseudo-error" role="alert">{{ t('grades.pseudoError') }}</p>
        <p v-else-if="buyerState === 'found'" id="pseudo-msg" class="pseudo-msg pseudo-ok">✓ {{ t('grades.buyerFound', { name: buyerName }) }}</p>
        <p v-else-if="buyerState === 'missing'" id="pseudo-msg" class="pseudo-msg pseudo-warn"><span aria-hidden="true">⚠ </span>{{ t('grades.buyerMissing') }}</p>
        <p v-else id="pseudo-msg" class="pseudo-msg pseudo-hint">{{ t('grades.pseudoHint') }}</p>
      </div>
      <!-- a PayPal subscription needs a PayPal account (adults): asked before the PayPal window opens -->
      <label class="consent" :class="{ invalid: consentError }">
        <input v-model="consent" type="checkbox" :aria-invalid="consentError || undefined" :aria-describedby="consentError ? 'consent-err' : undefined" @change="consentError = false">
        <span>{{ t('grades.consent') }}</span>
      </label>
      <span v-if="consentError" id="consent-err" class="pseudo-msg pseudo-error consent-error" role="alert">{{ t('grades.consentError') }}</span>
    </div>

    <p class="step step--grades"><span class="step-num step-num--sm" aria-hidden="true">2</span>{{ t('shop2.grades.step2') }}</p>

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
  </UiSection>
</template>

<script setup lang="ts">
// page: the /boutique page draws its own monthly goal (in its header band); the section keeps its h2 either way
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
    name: 'Mécène',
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
})
</script>

<style scoped>
.grades-goal { margin: 0 auto var(--space-7); }

/* step labels: 1 = pseudo + consent, 2 = grade + PayPal */
.step {
  display: flex; align-items: center; justify-content: center; gap: var(--space-2);
  font-family: var(--font-heading); font-size: var(--fs-md); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-heading);
}
.step--grades { margin: var(--space-7) 0 var(--space-5); }

/* ---- pseudo + consent ---- */
.buy-box {
  max-width: 520px; margin: 0 auto; padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3);
  text-align: left; background: var(--c-white); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  box-shadow: var(--shadow-card); scroll-margin-top: calc(var(--nav-h) + var(--space-4));
}
.buy-box > .step { justify-content: flex-start; margin-bottom: var(--space-1); }
.pseudo-field { display: flex; flex-direction: column; gap: var(--space-2); }
.pseudo-label { font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--color-text); }
.pseudo-row { display: flex; align-items: center; gap: var(--space-3); }
/* the head's place is kept, so the field does not move when the account is found */
.head-slot {
  flex: none; width: 44px; height: 44px; display: grid; place-items: center; border-radius: var(--radius-sm);
  background: var(--c-slate-900); color: var(--c-mist);
}
.head-slot .head { border-radius: 4px; image-rendering: pixelated; }
.pseudo-field input {
  flex: 1; min-width: 0; min-height: var(--tap); padding: 0 var(--space-3); font-size: var(--fs-base);
  border-radius: var(--radius-sm); background: var(--c-white); border: 1px solid var(--color-text-muted); color: var(--color-text);
  transition: border-color var(--dur-fast) var(--ease-out);
}
.pseudo-field input::placeholder { color: var(--color-text-muted); }
.pseudo-field input:hover { border-color: var(--color-text); }
.pseudo-field input:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; border-color: var(--color-text); }
.pseudo-field.invalid input { border-color: var(--color-danger); border-width: 2px; }
.pseudo-msg { font-size: var(--fs-sm); line-height: var(--lh-snug); }
.pseudo-error { color: var(--color-danger); font-weight: var(--fw-medium); }
.pseudo-ok { color: var(--color-success); font-weight: var(--fw-medium); }
.pseudo-warn { color: var(--color-warning); font-weight: var(--fw-medium); }
.pseudo-hint { color: var(--color-text-muted); }
.consent {
  display: flex; gap: var(--space-3); align-items: flex-start; min-height: var(--tap); padding: var(--space-2) 0;
  font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--color-text); cursor: pointer;
}
.consent input { margin-top: 1px; accent-color: var(--c-copper); width: 20px; height: 20px; flex-shrink: 0; cursor: pointer; }
.consent.invalid span { color: var(--color-danger); }
.consent-error { margin-top: calc(-1 * var(--space-2)); }

/* ---- compact picker: mobile only (desktop shows the three cards side by side) ---- */
.tier-pick { display: none; }
.tier-row {
  display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: var(--space-3); width: 100%;
  min-height: 56px; padding: var(--space-3) var(--space-4); text-align: left; border-radius: var(--radius-md);
  background: var(--c-white); border: 1px solid var(--color-border); color: var(--color-text);
  transition: border-color var(--dur-fast) var(--ease-out);
}
.tier-row:hover { border-color: var(--color-text-muted); }
.tier-row.on { border-color: var(--c-copper); box-shadow: inset 0 0 0 1px var(--c-copper); }
.tier-dot { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--color-text-muted); display: grid; place-items: center; }
.tier-row.on .tier-dot { border-color: var(--c-copper); }
.tier-row.on .tier-dot::after { content: ''; width: 10px; height: 10px; border-radius: 50%; background: var(--c-copper); }
.tier-name {
  display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap;
  font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-md); text-transform: uppercase; letter-spacing: 0.03em;
}
.tier-name em {
  font-style: normal; font-family: var(--font-body); font-size: var(--fs-xs); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--c-brass-ink);
  background: var(--c-brass); padding: 2px var(--space-2); border-radius: var(--radius-pill);
}
.tier-price { font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-lg); color: var(--c-copper-dark); white-space: nowrap; }
.tier-price small { font-family: var(--font-body); font-size: var(--fs-xs); font-weight: var(--fw-regular); color: var(--color-text-muted); margin-left: 2px; }

/* ---- the three cards: each card spans 4 rows of a shared grid (subgrid), so headers, portraits, perk lists and
   PayPal buttons line up across the cards whatever the text length ---- */
.grades-container {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: auto auto 1fr auto;
  column-gap: var(--space-5); align-items: stretch;
}
@media (max-width: 1199px) {
  .grades-container { column-gap: var(--space-4); }
}
/* phones and tablets: three cards side by side would be too narrow, the picker shows one card at a time */
@media (max-width: 959px) {
  .step--grades { margin-top: var(--space-6); }
  .tier-pick { display: flex; flex-direction: column; gap: var(--space-2); max-width: 520px; margin: 0 auto var(--space-4); }
  .grades-container { grid-template-columns: minmax(0, 1fr); max-width: 520px; margin: 0 auto; }
  .grades-container > .not-chosen { display: none; }
}
@media (max-width: 767px) {
  .buy-box { padding: var(--space-4); }
}
</style>
