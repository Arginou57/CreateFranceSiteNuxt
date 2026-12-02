<template>
  <main class="shop-page">
    <!-- header band (dark slate): what the shop is, the monthly goal, shortcuts to the two kinds of purchase -->
    <section class="shop-hero surface-dark" aria-labelledby="shop-title">
      <div class="container shop-hero__grid">
        <div class="shop-hero__text">
          <p class="eyebrow">{{ t('shop2.hero.eyebrow') }}</p>
          <h1 id="shop-title" class="shop-hero__title">{{ t('shop.title') }}</h1>
          <p class="shop-hero__lead">{{ t('shop2.hero.lead') }}</p>
          <ul class="trust">
            <li v-for="key in TRUST" :key="key">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
              {{ t(`shop2.hero.trust.${key}`) }}
            </li>
          </ul>
          <div class="shop-hero__actions">
            <UiButton variant="primary-dark" size="lg" href="#grades">{{ t('shop2.hero.ctaGrades') }}</UiButton>
            <UiButton variant="secondary" size="lg" href="#bombes">{{ t('shop2.hero.ctaBombs') }}</UiButton>
          </div>
          <GoalBar reserve class="shop-hero__goal" />
        </div>
        <!-- the three grades standing together (decorative: each card below has its own portrait and name).
             Not downloaded on phones, where this art is hidden. -->
        <div class="shop-hero__art" aria-hidden="true">
          <picture v-for="g in HERO_ART" :key="g.slug" :class="`art art--${g.slug}`">
            <source media="(max-width: 959px)" srcset="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">
            <img :src="`/images/${g.slug}-v3.webp`" alt="" width="600" height="900" decoding="async" :fetchpriority="g.slug === 'patron' ? 'high' : undefined">
          </picture>
          <span class="art-floor" />
        </div>
      </div>
    </section>

    <GradesSection page />

    <BombPacks />

    <UiSection id="faq" class="shop-faq" width="narrow" :eyebrow="t('shop2.faq.eyebrow')" :title="t('shop.faqTitle')">
      <div class="faq-list">
        <details v-for="(item, i) in faq" :key="item.q" class="faq-item" :open="i === 0">
          <summary>
            <span>{{ item.q }}</span>
            <svg class="faq-chevron" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </summary>
          <p v-html="item.a" />
        </details>
      </div>
      <aside class="parents" :aria-label="t('shop2.faq.parentsLabel')">
        <svg class="parents-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></svg>
        <p v-html="t('shop.parents')" />
      </aside>
      <nav class="shop-legal" :aria-label="t('layout.footer.legalNav')">
        <NuxtLink :to="localePath('/cgv')">{{ t('layout.pages.cgv') }}</NuxtLink>
        <NuxtLink :to="localePath('/confidentialite')">{{ t('layout.pages.privacy') }}</NuxtLink>
        <NuxtLink :to="localePath('/mentions-legales')">{{ t('layout.pages.legal') }}</NuxtLink>
      </nav>
    </UiSection>
  </main>
</template>

<script setup lang="ts">
// The shop (owner 2026-12-01): its own URL (shared on Discord, in game, in the launcher), the grades, the bomb packs
// and their FAQ. The home page only shows a teaser (components/GradesTeaser.vue); old links to /#grades are sent here.
const { t, tm, rt, locale } = useI18n()
const localePath = useLocalePath()
const faq = computed(() =>
  (tm('shop.faq') as unknown as { q: unknown; a: unknown }[]).map((f) => ({ q: rt(f.q as any), a: rt(f.a as any) })),
)
const TRUST = ['delivery', 'cancel', 'fair', 'secure'] as const
const HERO_ART = [{ slug: 'mecene' }, { slug: 'patron' }, { slug: 'bienfaiteur' }]

useI18nSeo({
  paths: { fr: '/boutique', en: '/en/boutique' },
  title: t('shop2.seo.title'),
  description: t('shop2.seo.description'),
})

// the same questions as the FAQ on the page, for Google (in the page language)
useHead({
  script: [{
    key: 'ld-shop-faq',
    type: 'application/ld+json',
    innerHTML: computed(() => JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: locale.value === 'en' ? 'en' : 'fr-FR',
      mainEntity: faq.value.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '') },
      })),
    })),
  }],
})
</script>

<style scoped>
/* ---------- header band ---------- */
.shop-hero { position: relative; overflow: hidden; border-bottom: 1px solid var(--c-slate-700); }
.shop-hero__grid {
  display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: end; gap: var(--space-6);
  padding-top: clamp(40px, 6vw, 72px);
}
.shop-hero__text { padding-bottom: clamp(40px, 6vw, 72px); }
.shop-hero__title {
  margin-top: var(--space-2); font-size: var(--fs-3xl); font-weight: var(--fw-black); line-height: var(--lh-tight);
  text-transform: uppercase; letter-spacing: 0.01em; color: var(--color-heading);
}
.shop-hero__lead { max-width: 56ch; margin-top: var(--space-4); font-size: var(--fs-md); line-height: var(--lh-body); color: var(--color-text-muted); }
.trust {
  list-style: none; margin: var(--space-5) 0 0; padding: 0;
  display: grid; grid-template-columns: repeat(2, minmax(0, max-content)); gap: var(--space-2) var(--space-6);
}
.trust li { display: flex; align-items: center; gap: var(--space-2); font-size: var(--fs-sm); font-weight: var(--fw-medium); color: var(--color-text); }
.trust svg { flex: none; color: var(--c-emerald); }
.shop-hero__actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-6); }
.shop-hero__goal { margin-top: var(--space-6); }

/* decorative trio: Patron in front, the two others behind, standing on a brass line */
.shop-hero__art { position: relative; align-self: stretch; min-height: 380px; }
.art { position: absolute; bottom: 0; line-height: 0; }
.art img { display: block; width: auto; max-width: none; }
.art--patron { left: 50%; transform: translateX(-50%); z-index: 2; }
.art--patron img { height: 400px; }
.art--mecene { left: 6%; z-index: 1; }
.art--bienfaiteur { right: 6%; z-index: 1; }
.art--mecene img, .art--bienfaiteur img { height: 320px; }
.art-floor { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--c-brass); z-index: 3; }

@media (max-width: 1199px) {
  .art--patron img { height: 360px; }
  .art--mecene img, .art--bienfaiteur img { height: 280px; }
  .art--mecene { left: 0; }
  .art--bienfaiteur { right: 0; }
}
@media (max-width: 959px) {
  .shop-hero__grid { grid-template-columns: minmax(0, 1fr); }
  .shop-hero__art { display: none; }
}
@media (max-width: 767px) {
  .shop-hero__grid { padding-top: var(--space-6); }
  .shop-hero__text { padding-bottom: var(--space-6); }
  .shop-hero__lead { font-size: var(--fs-base); }
  .trust { grid-template-columns: minmax(0, 1fr); }
  .shop-hero__actions :deep(.ui-btn) { flex: 1 1 100%; }
}

/* ---------- FAQ ---------- */
.faq-list { display: flex; flex-direction: column; gap: var(--space-3); }
.faq-item {
  background: var(--c-white); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  transition: border-color var(--dur-fast) var(--ease-out);
}
.faq-item:hover { border-color: var(--c-ink-muted); }
.faq-item[open] { border-color: var(--c-copper); box-shadow: var(--shadow-card); }
.faq-item summary {
  display: flex; justify-content: space-between; align-items: center; gap: var(--space-4);
  min-height: 56px; padding: var(--space-3) var(--space-5); cursor: pointer; list-style: none;
  font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); line-height: var(--lh-snug);
  color: var(--color-heading); border-radius: var(--radius-md);
}
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item summary:focus-visible { outline-offset: -2px; }
.faq-chevron { flex: none; color: var(--c-copper); transition: transform var(--dur-base) var(--ease-out); }
.faq-item[open] .faq-chevron { transform: rotate(180deg); }
.faq-item p { margin: 0; padding: 0 var(--space-5) var(--space-5); max-width: var(--prose); font-size: var(--fs-base); line-height: var(--lh-body); color: var(--color-text); }
.faq-item p :deep(a), .parents :deep(a) { color: var(--color-link); font-weight: var(--fw-medium); }
.faq-item p :deep(a:hover), .parents :deep(a:hover) { color: var(--color-link-hover); }
.faq-item p :deep(strong), .parents :deep(strong) { color: var(--color-text); font-weight: var(--fw-bold); }

.parents {
  display: flex; gap: var(--space-4); align-items: flex-start; margin-top: var(--space-6); padding: var(--space-5);
  border-radius: var(--radius-md); background: var(--c-white); border: 1px solid var(--color-border); border-left: 4px solid var(--c-brass);
}
.parents-icon { flex: none; color: var(--c-brass-dark); margin-top: 2px; }
.parents p { margin: 0; font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text); }

.shop-legal { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 var(--space-5); margin-top: var(--space-5); }
.shop-legal a { display: inline-flex; align-items: center; min-height: var(--tap); font-size: var(--fs-sm); color: var(--color-link); }
.shop-legal a:hover { color: var(--color-link-hover); }

@media (max-width: 767px) {
  .faq-item summary { padding-inline: var(--space-4); font-size: var(--fs-md); }
  .faq-item p { padding: 0 var(--space-4) var(--space-4); }
  .parents { padding: var(--space-4); gap: var(--space-3); }
}
</style>
