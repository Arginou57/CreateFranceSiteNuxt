<!--
  Home: "Apprendre Create" — internal links from the home page (the strongest page of the site) to the French / English
  Create wiki (pages/wiki), the main SEO asset. Six popular existing pages (content/wiki/<fr>.json, en.slugEn = <en>)
  and a button to the wiki home. Texts: home2.wiki.* (names of the pages = their wiki names, kept here like pages/jouer.vue).
-->
<template>
  <UiSection id="apprendre-create" :eyebrow="t('home2.wiki.eyebrow')" :title="t('home2.wiki.title')" :lead="t('home2.wiki.lead')">
    <template #actions>
      <UiButton variant="secondary" :to="wikiHomePath(lang)">
        {{ t('home2.wiki.cta') }}
        <template #icon-end>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
        </template>
      </UiButton>
    </template>

    <ul class="hwiki" :aria-label="t('home2.wiki.linksLabel')">
      <li v-for="p in PAGES" :key="p.fr">
        <NuxtLink :to="lang === 'en' ? `/en/wiki/${p.en}` : `/wiki/${p.fr}`" class="hwiki__link">
          <img :src="wikiItemIcon(p.icon)!" alt="" width="40" height="40" loading="lazy" decoding="async" class="hwiki__icon">
          <span class="hwiki__text">
            <span class="hwiki__name">{{ lang === 'en' ? p.nameEn : p.nameFr }}</span>
            <span class="hwiki__mod">{{ p.mod }}</span>
          </span>
          <span class="hwiki__arrow" aria-hidden="true">→</span>
        </NuxtLink>
      </li>
    </ul>
  </UiSection>
</template>

<script setup lang="ts">
const { t, locale } = useI18n()
const lang = computed(() => (locale.value === 'en' ? 'en' : 'fr'))

// existing wiki pages, most searched first
const PAGES = [
  { fr: 'presse-mecanique', en: 'mechanical-press', nameFr: 'Presse mécanique', nameEn: 'Mechanical Press', icon: 'create:mechanical_press', mod: 'Create' },
  { fr: 'tapis-roulant', en: 'conveyor-belt', nameFr: 'Tapis roulant', nameEn: 'Mechanical Belt', icon: 'create:belt_connector', mod: 'Create' },
  { fr: 'manivelle', en: 'hand-crank', nameFr: 'Manivelle', nameEn: 'Hand Crank', icon: 'create:hand_crank', mod: 'Create' },
  { fr: 'roue-a-eau', en: 'water-wheel', nameFr: 'Roue à eau', nameEn: 'Water Wheel', icon: 'create:water_wheel', mod: 'Create' },
  { fr: 'assembler-un-train', en: 'train-assembly', nameFr: 'Assembler un train', nameEn: 'Train assembly', icon: 'create:railway_casing', mod: 'Create' },
  { fr: 'create-aeronautics', en: 'create-aeronautics-guide', nameFr: 'Create Aeronautics', nameEn: 'Create Aeronautics', icon: 'aeronautics:propeller_bearing', mod: 'Aeronautics' },
]
</script>

<style scoped>
.hwiki { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
.hwiki__link {
  display: flex; align-items: center; gap: var(--space-3); min-height: 64px; height: 100%;
  padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
  background: var(--c-white); border: 1px solid var(--c-sand-300); color: var(--c-ink); text-decoration: none;
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.hwiki__link:hover { border-color: var(--c-copper); box-shadow: var(--shadow-card); color: var(--c-ink); }
.hwiki__icon { width: 40px; height: 40px; flex: none; }
.hwiki__text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.hwiki__name { font-weight: var(--fw-semibold); line-height: var(--lh-snug); }
.hwiki__mod { font-size: var(--fs-sm); color: var(--c-ink-muted); }
.hwiki__arrow { color: var(--c-copper-dark); font-weight: var(--fw-bold); }

@media (max-width: 959px) {
  .hwiki { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 479px) {
  .hwiki { grid-template-columns: minmax(0, 1fr); }
}
</style>
