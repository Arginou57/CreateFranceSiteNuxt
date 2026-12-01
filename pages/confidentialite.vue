<!--
  PLACEHOLDER (refonte-v2 foundation): keeps /confidentialite and /en/confidentialite from returning 404 while the area agent writes the page.
  Replace the whole file. When the real page lands: remove the noindex, call useI18nSeo({ paths: { fr: '/confidentialite',
  en: '/en/confidentialite' }, ... }) and add the route to server/routes/sitemap.xml.ts.
-->
<template>
  <main>
    <UiSection :title="t('layout.pages.privacy')" title-tag="h1" :eyebrow="t('layout.placeholder.wip')" width="narrow">
      <p class="wip">{{ t('layout.placeholder.text') }}</p>
    </UiSection>
  </main>
</template>

<script setup lang="ts">
const { t } = useI18n()

useHead({
  title: () => `${t('layout.pages.privacy')} · Create France`,
  meta: [{ name: 'robots', content: 'noindex, follow' }],
})
</script>

<style scoped>
.wip { color: var(--color-text-muted); font-size: var(--fs-md); min-height: 30vh; }
</style>
