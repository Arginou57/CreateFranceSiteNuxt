<template>
  <aside class="wiki-cta" :aria-labelledby="titleId">
    <div class="wiki-cta-inner">
      <div class="wiki-cta-text">
        <p class="eyebrow">{{ t('wiki2.cta.eyebrow') }}</p>
        <h2 :id="titleId">{{ t('wiki.cta.title') }}</h2>
        <p class="wiki-cta-lead" v-html="t('wiki.cta.text', { lead: safeLead })" />
      </div>
      <div class="wiki-cta-side">
        <UiButton variant="primary-light" size="lg" block :to="localePath('jouer')">
          {{ t('wiki2.cta.play') }}
          <template #icon-end>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </template>
        </UiButton>
        <UiIpChip tone="light" block />
        <p class="wiki-cta-meta">{{ t('wiki2.cta.meta') }}</p>
        <ul class="wiki-cta-links">
          <li><a :href="launcher" download>{{ t('wiki.cta.launcher') }}</a></li>
          <li><a :href="discord" target="_blank" rel="noopener">{{ t('wiki.cta.discord') }}</a></li>
          <li><NuxtLink :to="localePath('/boutique')">{{ t('wiki.cta.support') }}</NuxtLink></li>
        </ul>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
// "Joue avec nous": a quiet card at the end of the wiki pages, leading to /jouer (the launcher, Discord and shop links
// and the IP stay available). Light card, copper accent, no animation.
const props = defineProps<{ lead?: string }>()
const { t } = useI18n()
const localePath = useLocalePath()
const titleId = `wiki-cta-${useId()}`
const launcher = useLauncherUrl() // .exe, or the AppImage on Linux
const discord = WIKI_DISCORD
// the lead is plain text (page name inside): escape it, the rest of the message is our own HTML
const safeLead = computed(() => (props.lead || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
</script>

<style scoped>
/* the card is a size container: two columns only when the card itself is wide (home), stacked inside an article */
.wiki-cta {
  container-type: inline-size;
  margin: var(--space-7) 0 var(--space-6); padding: var(--space-5);
  background: var(--color-surface); border: 1px solid var(--color-border); border-left: 4px solid var(--color-accent);
  border-radius: var(--radius-md); box-shadow: var(--shadow-card);
}
.wiki-cta-inner { display: grid; gap: var(--space-5); grid-template-columns: minmax(0, 1fr); }
.wiki-cta .eyebrow { color: var(--c-copper); }
.wiki-cta h2 { font-size: var(--fs-lg); text-transform: uppercase; letter-spacing: 0.02em; margin: var(--space-1) 0 var(--space-3); }
.wiki-cta-lead { color: var(--color-text); font-size: var(--fs-base); line-height: var(--lh-body); max-width: 60ch; }
.wiki-cta-lead :deep(strong) { color: var(--color-heading); }
.wiki-cta-side { display: flex; flex-direction: column; gap: var(--space-3); align-self: center; min-width: 0; width: 100%; max-width: 420px; }
.wiki-cta-meta { color: var(--color-text-muted); font-size: var(--fs-sm); }
.wiki-cta-links { list-style: none; display: flex; flex-wrap: wrap; gap: 0 var(--space-4); font-size: var(--fs-sm); }
.wiki-cta-links a {
  display: inline-flex; align-items: center; min-height: var(--tap); color: var(--c-copper);
  font-weight: var(--fw-semibold); text-decoration: underline; text-decoration-thickness: 1px;
}
.wiki-cta-links a:hover { color: var(--color-link-hover); }
@media (min-width: 768px) { .wiki-cta { padding: var(--space-6); } }
@container (min-width: 720px) {
  .wiki-cta-inner { grid-template-columns: minmax(0, 1.4fr) minmax(300px, 1fr); gap: var(--space-7); }
}
</style>
