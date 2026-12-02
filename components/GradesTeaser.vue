<!--
  Home: short version of the shop (the full page with PayPal is /boutique): monthly goal, the 3 grades with their
  portraits. Keeps the #grades anchor of the old links (pages/index.vue sends /#grades to /boutique).
-->
<template>
  <UiSection
    id="grades"
    tone="white"
    :eyebrow="t('home2.support.eyebrow')"
    :title="t('teaser.title')"
    :lead="t('grades.subtitle')"
  >
    <template #actions>
      <UiButton variant="primary-light" :to="shop">
        {{ t('teaser.cta') }}
        <template #icon-end>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
        </template>
      </UiButton>
    </template>

    <GoalBar show-raised class="teaser-goal" />

    <ul class="teaser-grid">
      <li v-for="g in GRADES" :key="g.slug" class="teaser-item">
        <UiCard as="article" padding="md" interactive class="teaser-card" :class="{ featured: g.featured }">
          <template #media>
            <div class="teaser-media" :class="`teaser-media--${g.slug}`">
              <img
                :src="`/images/${g.slug}-v3.webp`"
                :srcset="`/images/${g.slug}-v3-300.webp 300w, /images/${g.slug}-v3.webp 600w`"
                sizes="180px"
                :alt="t('home2.support.portraitAlt', { name: g.name })"
                width="600"
                height="900"
                loading="lazy"
                decoding="async"
              >
            </div>
          </template>
          <span v-if="g.featured" class="teaser-badge">{{ t('grades.popular') }}</span>
          <h3 class="teaser-name">
            <NuxtLink :to="`${shop}?grade=${g.slug}`" class="teaser-link" :aria-label="t('home2.support.gradeLink', { name: g.name })">{{ g.name }}</NuxtLink>
          </h3>
          <p class="teaser-price">{{ price(g.price) }} €<small>{{ t('teaser.perMonth') }}</small></p>
          <p class="teaser-impact">{{ t(`grades.impact.${g.slug}`) }}</p>
        </UiCard>
      </li>
    </ul>
  </UiSection>
</template>

<script setup lang="ts">
const { t, locale } = useI18n()
const localePath = useLocalePath()
const shop = computed(() => localePath('/boutique'))
const price = (p: string) => (locale.value === 'en' ? p : p.replace('.', ','))
// names = the in-game rank tags ([Mecene], [Bienfaiteur], [Patron]), same as the shop cards
const GRADES = [
  { slug: 'mecene', name: 'Mecene', price: '2.99' },
  { slug: 'bienfaiteur', name: 'Bienfaiteur', price: '5.99' },
  { slug: 'patron', name: 'Patron', price: '9.99', featured: true },
]
</script>

<style scoped>
.teaser-goal { margin: 0 auto var(--space-6); box-shadow: var(--shadow-card); }
.teaser-grid { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-5); }
.teaser-item { display: flex; }
.teaser-card { flex: 1; }
.teaser-card.featured { border: 2px solid var(--c-copper); } /* same "featured" frame as GradeCard / BombPacks */

.teaser-media {
  display: flex; align-items: flex-end; justify-content: center; height: 260px; padding-top: var(--space-4);
  background: var(--c-paper); border-bottom: 1px solid var(--c-paper-200); overflow: hidden;
}
.teaser-media--patron { background: var(--c-slate-900); }
.teaser-media img { width: auto !important; height: 100% !important; object-fit: contain; }

.teaser-badge {
  position: absolute; top: var(--space-3); right: var(--space-3);
  padding: 2px var(--space-3); border-radius: var(--radius-pill);
  background: var(--c-brass); color: var(--c-brass-ink);
  font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.teaser-name { font-size: var(--fs-xl); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: 0.02em; }
.teaser-link { color: var(--c-ink); text-decoration: none; }
/* the whole card is clickable through the title link */
.teaser-link::after { content: ''; position: absolute; inset: 0; z-index: 1; }
.teaser-link:focus-visible { outline: none; }
.teaser-card:has(.teaser-link:focus-visible) { outline: 2px solid var(--c-brass-dark); outline-offset: 3px; }
.teaser-price {
  font-family: var(--font-heading); font-size: var(--fs-2xl); font-weight: var(--fw-bold); line-height: 1;
  color: var(--c-copper); font-variant-numeric: tabular-nums;
}
.teaser-price small { margin-left: 2px; font-family: var(--font-body); font-size: var(--fs-sm); font-weight: var(--fw-regular); color: var(--c-ink-muted); }
.teaser-impact { color: var(--c-ink-muted); font-size: var(--fs-sm); }

@media (max-width: 959px) {
  .teaser-grid { grid-template-columns: 1fr; max-width: 520px; }
  .teaser-card :deep(.ui-card__media) { position: absolute; left: 0; top: 0; bottom: 0; width: 120px; }
  .teaser-card :deep(.ui-card__body) { margin-left: 120px; min-height: 160px; justify-content: center; }
  .teaser-media { height: 100%; padding-top: var(--space-2); border-bottom: 0; border-right: 1px solid var(--c-paper-200); }
}
</style>
