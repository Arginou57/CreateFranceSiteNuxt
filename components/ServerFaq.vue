<!-- Home FAQ. Same questions as the FAQPage structured data below, so what Google reads matches the page. -->
<template>
  <!-- default width (title aligned with the other sections), the list itself is 880px; the h2 says "FAQ" instead of
       repeating the h1 (home2.faq.title; faq.title is kept for other uses) -->
  <UiSection id="faq" :eyebrow="t('home2.faq.eyebrow')" :title="t('home2.faq.title')">
    <template #lead>
      <p v-html="t('faq.intro')" />
    </template>
    <div class="faq-list">
      <details v-for="(item, i) in faq" :key="item.q" class="ui-faq" :open="i === 0">
        <summary>{{ item.q }}</summary>
        <div class="ui-faq__body"><p v-html="item.a" /></div>
      </details>
    </div>
  </UiSection>
</template>

<script setup lang="ts">
// Same questions as the FAQPage structured data below, so what Google reads matches the page (in the page language).
const { t, tm, rt, locale } = useI18n()
const faq = computed(() =>
  (tm('faq.items') as unknown as { q: unknown; a: unknown }[]).map((f) => ({ q: rt(f.q as any), a: rt(f.a as any) })),
)

useHead({
  script: [{
    key: 'ld-faq',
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
#faq :deep(.ui-section__lead) { max-width: var(--container-narrow); }
#faq :deep(.ui-section__lead strong) { color: var(--c-ink); font-weight: var(--fw-semibold); }

/* accordion: global .ui-faq (assets/css/main.css) */
.faq-list { display: flex; flex-direction: column; gap: var(--space-3); max-width: var(--container-narrow); }
</style>
