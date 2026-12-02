<!--
  LegalDocument: the shared layout of the three legal pages (pages/mentions-legales.vue, cgv.vue, confidentialite.vue).
  Dark title band (h1, lead, last update), then a table of contents (sticky on desktop, folded on mobile) and the
  sections, read from i18n `legal.<doc>.sections` ({ id, title, html }). The texts are ours (trusted HTML in the locale
  files). Facts the owner must supply are wrapped in <span class="legal-ph">[...]</span> and highlighted in brass.
  While a page still holds one, it is noindex (here) and left out of the sitemap (server/routes/sitemap.xml.ts), and
  `node scripts/check-legal.mjs` fails: fill every placeholder in fr.json AND en.json before merging to main.

  Props
    doc   'mentions' | 'cgv' | 'privacy'
-->
<template>
  <main class="legal">
    <UiSection tone="dark" title-tag="h1" spacing="hero" :eyebrow="t('legal.eyebrow')" :title="t(`legal.${doc}.title`)" :lead="t(`legal.${doc}.lead`)">
      <p class="legal__updated">{{ t('legal.updated', { date: t('legal.date') }) }}</p>
    </UiSection>

    <div class="container legal__layout">
      <aside class="legal__aside">
        <nav class="legal__toc legal__toc--desktop" :aria-label="t('legal.toc')">
          <p class="legal__toc-title" aria-hidden="true">{{ t('legal.toc') }}</p>
          <ol>
            <li v-for="s in sections" :key="s.id"><a :href="`#${s.id}`">{{ s.title }}</a></li>
          </ol>
        </nav>
        <details class="legal__toc legal__toc--mobile ui-faq">
          <summary>{{ t('legal.toc') }}</summary>
          <nav :aria-label="t('legal.toc')">
            <ol>
              <li v-for="s in sections" :key="s.id"><a :href="`#${s.id}`">{{ s.title }}</a></li>
            </ol>
          </nav>
        </details>
      </aside>

      <!-- internal links inside the texts go through the router (no full reload) -->
      <article class="legal__body prose" @click="onBodyClick">
        <section v-for="s in sections" :id="s.id" :key="s.id" class="legal__section" :aria-labelledby="`${s.id}-titre`">
          <h2 :id="`${s.id}-titre`">{{ s.title }}</h2>
          <div class="legal__html" v-html="s.html" />
        </section>

        <p class="legal__version">{{ t('legal.versionNote') }}</p>

        <nav class="legal__related" :aria-label="t('legal.related')">
          <p class="legal__related-title">{{ t('legal.related') }}</p>
          <ul>
            <li v-for="r in related" :key="r.to">
              <NuxtLink :to="r.to">{{ r.label }}</NuxtLink>
            </li>
          </ul>
        </nav>
      </article>
    </div>
  </main>
</template>

<script setup lang="ts">
type Doc = 'mentions' | 'cgv' | 'privacy'
const props = defineProps<{ doc: Doc }>()

const { t, tm, rt, locale } = useI18n()
const localePath = useLocalePath()

const sections = computed(() =>
  (tm(`legal.${props.doc}.sections`) as unknown as { id: unknown; title: unknown; html: unknown }[]).map((s) => ({
    id: rt(s.id as any),
    title: rt(s.title as any),
    html: rt(s.html as any),
  })),
)

// route names (the English URLs differ: /en/legal-notice, /en/terms, /en/privacy, see i18n.customRoutes)
const PAGES: { doc: Doc; route: string; key: string }[] = [
  { doc: 'mentions', route: 'mentions-legales', key: 'layout.footer.legal' },
  { doc: 'cgv', route: 'cgv', key: 'layout.pages.cgv' },
  { doc: 'privacy', route: 'confidentialite', key: 'layout.pages.privacy' },
]
const related = computed(() =>
  PAGES.filter((p) => p.doc !== props.doc).map((p) => ({ to: localePath(p.route), label: t(p.key) })),
)

// unfinished page (owner's facts still missing): keep it out of search results until it is complete
const hasPlaceholders = computed(() => sections.value.some((s) => s.html.includes('legal-ph')))
const SITE = 'https://create-france.com'
const self = PAGES.find((p) => p.doc === props.doc)!
useHead({
  meta: computed(() => (hasPlaceholders.value ? [{ name: 'robots', content: 'noindex, follow', key: 'robots' }] : [])),
  script: [{
    key: 'ld-breadcrumb',
    type: 'application/ld+json',
    innerHTML: computed(() => JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('community.breadcrumb.home'), item: SITE + (locale.value === 'en' ? '/en' : '/') },
        { '@type': 'ListItem', position: 2, name: t(self.key), item: SITE + localePath(self.route) },
      ],
    })),
  }],
})

function onBodyClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = (e.target as HTMLElement | null)?.closest('a')
  const href = a?.getAttribute('href')
  if (!a || !href || a.target === '_blank' || !href.startsWith('/') || href.startsWith('//')) return
  e.preventDefault()
  navigateTo(href)
}
</script>

<style scoped>
.legal__updated { color: var(--color-text-muted); font-size: var(--fs-sm); }

.legal__layout {
  display: grid; grid-template-columns: minmax(200px, 260px) minmax(0, 1fr); gap: var(--space-8);
  align-items: start; padding-block: var(--space-7) var(--space-9);
}

/* table of contents */
.legal__toc ol { list-style: none; margin: 0; padding: 0; counter-reset: toc; }
.legal__toc li { counter-increment: toc; }
.legal__toc a {
  display: flex; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm);
  color: var(--color-text-muted); text-decoration: none; font-size: var(--fs-sm); line-height: var(--lh-snug);
}
.legal__toc a::before { content: counter(toc) '.'; color: var(--color-accent-text); font-variant-numeric: tabular-nums; min-width: 1.6em; }
.legal__toc a:hover { color: var(--color-text); background: var(--color-surface-muted); }
.legal__toc-title {
  font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-md);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-heading);
}
.legal__toc--desktop {
  position: sticky; top: calc(var(--nav-h) + var(--space-5));
  max-height: calc(100vh - var(--nav-h) - var(--space-7)); overflow-y: auto;
}
.legal__toc-title { margin: 0 0 var(--space-3) var(--space-3); }
.legal__toc--mobile { display: none; }

/* body */
.legal__body { min-width: 0; }
.legal__section { scroll-margin-top: calc(var(--nav-h) + var(--space-4)); }
.legal__section + .legal__section { margin-top: var(--space-7); padding-top: var(--space-6); border-top: 1px solid var(--color-divider); }
.legal__section h2 { margin-top: 0; font-size: var(--fs-xl); text-transform: uppercase; letter-spacing: 0.02em; }
.legal__html { margin-top: var(--space-3); }
.legal__html > :deep(* + *) { margin-top: var(--space-4); }
.legal__html :deep(h3) { margin-top: var(--space-6); font-size: var(--fs-lg); }
.legal__html :deep(h3:first-child) { margin-top: var(--space-4); }
.legal__html :deep(ul), .legal__html :deep(ol) { padding-left: 1.4em; }
.legal__html :deep(li + li) { margin-top: var(--space-2); }
.legal__html :deep(a) { color: var(--color-link); text-decoration: underline; text-underline-offset: 2px; }
.legal__html :deep(a:hover) { color: var(--color-link-hover); }
.legal__html :deep(blockquote) {
  margin: var(--space-4) 0 0; padding: var(--space-5); background: var(--color-surface);
  border: 1px solid var(--color-border); border-left: 4px solid var(--color-accent); border-radius: var(--radius-md);
}
.legal__html :deep(blockquote > * + *) { margin-top: var(--space-3); }
.legal__html :deep(blockquote ul) { list-style: none; padding-left: 0; }
/* facts the owner must fill in */
.legal__html :deep(.legal-ph) {
  background: var(--c-brass); color: var(--c-brass-ink); font-weight: var(--fw-semibold);
  padding: 0 0.3em; border-radius: 3px; box-decoration-break: clone; -webkit-box-decoration-break: clone;
}

.legal__version { margin-top: var(--space-8); color: var(--color-text-muted); font-size: var(--fs-sm); }
.legal__related {
  margin-top: var(--space-5); padding: var(--space-5); background: var(--color-surface);
  border: 1px solid var(--color-border); border-radius: var(--radius-md);
}
.legal__related-title {
  font-family: var(--font-heading); font-weight: var(--fw-bold); text-transform: uppercase;
  letter-spacing: var(--tracking-caps); color: var(--color-heading);
}
.legal__related ul { list-style: none; padding: 0; margin: var(--space-2) 0 0; display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-5); }
.legal__related a {
  display: inline-flex; align-items: center; min-height: var(--tap); color: var(--color-link);
  font-weight: var(--fw-semibold); text-decoration: underline; text-underline-offset: 3px;
}
.legal__related a:hover { color: var(--color-link-hover); }

@media (max-width: 959px) {
  .legal__layout { grid-template-columns: minmax(0, 1fr); gap: var(--space-6); padding-top: var(--space-6); }
  .legal__toc--desktop { display: none; }
  /* accordion look: global .ui-faq */
  .legal__toc--mobile { display: block; }
  .legal__toc--mobile nav { padding: 0 var(--space-2) var(--space-3); }
  .legal__toc--mobile a { min-height: var(--tap); align-items: center; }
}
</style>
