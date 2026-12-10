<template>
  <!-- "Grades" tab of /boutique: the three monthly subscriptions. The pseudo and the adult / parent box are in the shop's
       pseudo card (components/ShopPseudoCard.vue); each card keeps its own PayPal subscription button. -->
  <div class="shop-family grades-section">
    <header class="shop-family__head">
      <p class="eyebrow">{{ t('shop2.grades.eyebrow') }}</p>
      <h2 class="shop-family__title">{{ t('shop2.grades.title') }}</h2>
      <p class="shop-family__lead">{{ t('grades.subtitle') }}</p>
    </header>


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
        <!-- the typed pseudo already pays a grade: his grade, or what an upgrade costs today -->
        <span v-if="current && current.tier === g.slug" class="tier-price tier-price--mine">{{ t('shop3.upgrade.chipCurrent') }}</span>
        <span v-else-if="current && current.quotes[g.slug]" class="tier-price">{{ t('grades.price', { price: priceOf(current.quotes[g.slug]) }) }}<small>{{ t('shop3.upgrade.today') }}</small></span>
        <span v-else class="tier-price">{{ t('grades.price', { price: priceOf(g.price) }) }}<small>{{ t('grades.period') }}</small></span>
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
  </div>
</template>

<script setup lang="ts">
// Rank names are the in-game tags ([Mecene], [Bienfaiteur], [Patron]) and the PayPal plan ids never change;
// the perks come from the locale files (grades.perks.<slug>).
const { t, tm, rt, locale } = useI18n()

// picker (phones and tablets): most expensive first; Patron, the "Populaire" one, is chosen by default
const { grade: chosen, current } = useShopState() // also set by the "À la une" Patron card and ?grade=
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
// hours of server a month of each grade pays, from the panel's monthly cost (server/api/grades/impact.get.ts); the fixed
// text of the locale files stays as a fallback
const { data: impactData } = await useFetch<{ hours: Record<string, number> }>('/api/grades/impact', { key: 'grade-impact' })
function impactOf(slug: string): string {
  const h = impactData.value?.hours?.[slug]
  if (!h) return t(`grades.impact.${slug}`)
  if (h < 48) return t('grades.impactHours', { h })
  const d = Math.floor(h / 24)
  const r = h % 24
  return r ? t('grades.impactDaysHours', { d, h: r }) : t('grades.impactDays', { d })
}
const grades = computed(() => gradeData.map((g) => ({ ...g, perks: perksOf(g.slug), tagline: t(`grades.tagline.${g.slug}`), impact: impactOf(g.slug) })))
const pickOrder = [...gradeData].reverse()
</script>

<style scoped>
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
.tier-price--mine { font-family: var(--font-body); font-size: var(--fs-sm); color: var(--color-success); }
.tier-price small { font-family: var(--font-body); font-size: var(--fs-xs); font-weight: var(--fw-regular); color: var(--color-text-muted); margin-left: 2px; }

/* ---- the three cards: each card spans 4 rows of a shared grid (subgrid), so headers, portraits, perk lists and
   PayPal buttons line up across the cards whatever the text length ---- */
.grades-container {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: auto auto 1fr auto;
  column-gap: var(--space-5); align-items: stretch;
  container: grades / inline-size; /* GradeCard narrows its paddings by this width, not the screen's */
}
@media (max-width: 1199px) {
  .grades-container { column-gap: var(--space-4); }
}
/* phones and tablets: three cards side by side would be too narrow, the picker shows one card at a time */
@media (max-width: 959px) {
  .tier-pick { display: flex; flex-direction: column; gap: var(--space-2); max-width: 520px; margin: 0 auto var(--space-4); }
  .grades-container { grid-template-columns: minmax(0, 1fr); max-width: 520px; margin: 0 auto; }
  .grades-container > .not-chosen { display: none; }
}
</style>
