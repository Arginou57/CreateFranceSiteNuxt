<!-- Home FAQ. Same questions as the FAQPage structured data below, so what Google reads matches the page. -->
<template>
  <UiSection id="faq" width="narrow" :eyebrow="t('home2.faq.eyebrow')" :title="t('faq.title')">
    <template #lead>
      <p v-html="t('faq.intro')" />
    </template>
    <div class="faq-list">
      <details v-for="(item, i) in faq" :key="item.q" class="faq-item" :open="i === 0">
        <summary>
          <h3 class="faq-q">{{ item.q }}</h3>
          <svg class="faq-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </summary>
        <p class="faq-a" v-html="item.a" />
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
#faq :deep(.ui-section__lead) { max-width: none; }
#faq :deep(.ui-section__lead strong) { color: var(--c-ink); font-weight: var(--fw-semibold); }

.faq-list { display: flex; flex-direction: column; gap: var(--space-3); }
.faq-item {
  background: var(--c-white); border: 1px solid var(--c-sand-300); border-radius: var(--radius-md);
  transition: border-color var(--dur-base) var(--ease-out);
}
.faq-item[open] { border-color: var(--c-copper); box-shadow: var(--shadow-card); }
.faq-item summary {
  display: flex; justify-content: space-between; align-items: center; gap: var(--space-4);
  min-height: var(--tap); padding: var(--space-4) var(--space-5);
  cursor: pointer; list-style: none; border-radius: var(--radius-md);
}
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item summary:hover .faq-q { color: var(--c-copper-dark); }
.faq-item summary:focus-visible { outline: 2px solid var(--c-brass-dark); outline-offset: 2px; }
.faq-q {
  font-family: var(--font-body); font-size: var(--fs-md); font-weight: var(--fw-semibold);
  line-height: var(--lh-snug); text-transform: none; letter-spacing: 0; color: var(--c-ink);
}
.faq-icon { flex: none; color: var(--c-copper); transition: transform var(--dur-base) var(--ease-out); }
.faq-item[open] .faq-icon { transform: rotate(45deg); }
.faq-a { padding: 0 var(--space-5) var(--space-5); margin: 0; color: var(--c-ink-muted); line-height: var(--lh-body); max-width: var(--prose); }
.faq-a :deep(a) { color: var(--c-copper-dark); font-weight: var(--fw-semibold); text-underline-offset: 3px; }
.faq-a :deep(a:hover) { color: var(--c-ink); }
.faq-a :deep(strong) { color: var(--c-ink); font-weight: var(--fw-semibold); }

@media (max-width: 479px) {
  .faq-item summary { padding: var(--space-3) var(--space-4); }
  .faq-a { padding: 0 var(--space-4) var(--space-4); }
}
</style>
