<template>
  <main class="wiki-home">
    <!-- dark top band: breadcrumb, title, lead and the search field -->
    <header class="wiki-hero surface-dark">
      <div class="container wiki-hero-inner">
        <nav class="wiki-crumbs" :aria-label="t('wiki.breadcrumb')">
          <ol>
            <li><NuxtLink :to="localePath('/')">{{ t('wiki.home') }}</NuxtLink></li>
            <li aria-current="page">{{ t('wiki.wiki') }}</li>
          </ol>
        </nav>
        <p class="eyebrow">{{ t('wiki.kicker') }}</p>
        <h1 class="page-hero__title">{{ t('wiki.h1') }}</h1>
        <p class="wiki-lead" v-html="t('wiki.lead', { count: home.count })" />
        <WikiSearch class="wiki-home-search" size="lg" :initial="initialQ" shortcut />
      </div>
    </header>

    <!-- one tab per mod (sticky): only the chosen mod is shown, every link stays in the HTML for search engines -->
    <WikiModBar :lang="lang" :mods="tree" :active="activeMod" />

    <div class="container wiki-home-body">
      <section
        v-for="m in tree"
        v-show="m.id === activeMod"
        :id="`mod-${m.id}`"
        :key="m.id"
        class="wiki-mod"
        :aria-labelledby="`mod-${m.id}-title`"
      >
        <header class="wiki-mod-head">
          <img :src="wikiItemIcon(m.icon)!" alt="" width="72" height="72" loading="lazy">
          <div>
            <h2 :id="`mod-${m.id}-title`">{{ m.name }}<span class="sr-only">,</span> <small>v{{ m.version }}</small></h2>
            <p>{{ m.description }}</p>
          </div>
        </header>

        <div v-if="startOf(m).length" class="wiki-start">
          <h3 class="wiki-sub">{{ t('wiki.start') }}</h3>
          <ol>
            <li v-for="(s, i) in startOf(m)" :key="s.page.slug">
              <NuxtLink :to="s.page.path" class="wiki-start-step">
                <span class="step-num step-num--sm" aria-hidden="true">{{ i + 1 }}</span>
                <img :src="wikiItemIcon(s.page.blockId)!" alt="" width="40" height="40" loading="lazy">
                <span class="wiki-start-txt">
                  <small>{{ s.label }}</small>
                  <strong>{{ s.page.name }}</strong>
                </span>
              </NuxtLink>
            </li>
          </ol>
        </div>

        <!-- category tiles: filter the pages below -->
        <template v-if="m.cats.length > 1">
          <h3 class="wiki-sub">{{ t('wiki.categories') }}</h3>
          <div class="wiki-tiles">
            <NuxtLink
              :to="{ query: { mod: m.id } }"
              class="wiki-tile"
              :class="{ active: !activeCat }"
              :aria-current="!activeCat ? 'true' : undefined"
              replace
            >
              <span class="wiki-tile-all" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg>
              </span>
              <strong>{{ t('wiki.allPages') }}</strong>
              <small>{{ m.count }}</small>
            </NuxtLink>
            <NuxtLink
              v-for="c in m.cats"
              :key="c.id"
              :to="{ query: { mod: m.id, cat: c.id } }"
              class="wiki-tile"
              :class="{ active: activeCat === c.id }"
              :aria-current="activeCat === c.id ? 'true' : undefined"
              replace
            >
              <img v-if="c.icon" :src="wikiItemIcon(c.icon)!" alt="" width="40" height="40" loading="lazy">
              <strong>{{ c.name }}</strong>
              <small>{{ c.pages.length }}</small>
            </NuxtLink>
          </div>
        </template>

        <div
          v-for="c in m.cats"
          v-show="!activeCat || activeCat === c.id || m.cats.length === 1"
          :id="c.id"
          :key="c.id"
          class="wiki-catblock"
        >
          <h3>
            <img v-if="c.icon" :src="wikiItemIcon(c.icon)!" alt="" width="32" height="32" loading="lazy">
            <span>{{ c.id === m.id ? t('wiki.allPages') : c.name }}</span><span class="sr-only">, </span>
            <small>{{ t('wiki.pageCount', { n: c.pages.length }) }}</small>
          </h3>
          <p>{{ c.description }}</p>
          <!-- phones: the first MOBILE_PAGES pages, the others behind a button (all of them stay in the HTML) -->
          <ul :id="`pages-${m.id}-${c.id}`" class="wiki-pagecards" :class="{ 'is-expanded': expanded.has(`${m.id}/${c.id}`) }">
            <li v-for="(p, i) in c.pages" :key="p.slug" :class="{ 'is-extra': i >= MOBILE_PAGES }">
              <NuxtLink :to="p.path" class="wiki-pagecard">
                <img :src="wikiItemIcon(p.blockId)!" alt="" width="44" height="44" loading="lazy">
                <span>
                  <strong>{{ p.name }}</strong>
                  <small>{{ p.description }}</small>
                </span>
              </NuxtLink>
            </li>
          </ul>
          <button
            v-if="c.pages.length > MOBILE_PAGES && !expanded.has(`${m.id}/${c.id}`)"
            type="button"
            class="wiki-more"
            :aria-controls="`pages-${m.id}-${c.id}`"
            aria-expanded="false"
            @click="expanded.add(`${m.id}/${c.id}`)"
          >
            {{ t('wiki2.showPages', { n: c.pages.length }) }}
          </button>
        </div>
      </section>

      <!-- how the wiki is organised, in three steps -->
      <section class="wiki-howto" aria-labelledby="wiki-howto-title">
        <h2 id="wiki-howto-title" class="wiki-h2">{{ t('wiki.howto.title') }}</h2>
        <ol class="wiki-howto-grid">
          <li v-for="(step, i) in howto" :key="i" class="wiki-howto-step">
            <span class="step-num" aria-hidden="true">{{ i + 1 }}</span>
            <div>
              <strong>{{ step.title }}</strong>
              <p v-html="step.text" />
            </div>
          </li>
        </ol>
      </section>

      <section class="wiki-latest" aria-labelledby="wiki-latest-title">
        <h2 id="wiki-latest-title" class="wiki-h2">{{ t('wiki.latest') }}</h2>
        <ul class="wiki-latest-grid">
          <li v-for="p in latest" :key="p.path">
            <NuxtLink :to="p.path" class="wiki-feature">
              <img :src="p.cover" :alt="t('wiki.posterAlt', { name: p.name })" width="720" height="720" loading="lazy" decoding="async">
              <span class="wiki-feature-body">
                <small>{{ p.category }}</small>
                <strong>{{ p.name }}</strong>
              </span>
            </NuxtLink>
          </li>
        </ul>
      </section>

      <WikiCta :lead="t('wiki.homeCtaLead')" />
    </div>
  </main>
</template>

<script setup lang="ts">
import type { WikiHomeView, WikiLocale, WikiNavMod } from '~/utils/wiki'

const { t, tm, rt, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const lang: WikiLocale = locale.value === 'en' ? 'en' : 'fr'

// built on the server (/api/wiki/home): mods > categories > pages of this language, latest updates.
// The page summaries are shown clamped to 2 lines: cut them at ~140 characters to lighten the page payload.
const clip = (s?: string) => (s && s.length > 140 ? `${s.slice(0, 140).replace(/\s+\S*$/, '')}…` : s)
const { data } = await useFetch<WikiHomeView>('/api/wiki/home', {
  query: { lang },
  key: `wiki-home-${lang}`,
  transform: (v) => ({
    ...v,
    mods: v.mods.map((m) => ({ ...m, cats: m.cats.map((c) => ({ ...c, pages: c.pages.map((p) => ({ ...p, description: clip(p.description) })) })) })),
  }),
})
const MOBILE_PAGES = 5
const expanded = reactive(new Set<string>())
const home = computed(() => data.value || { count: 0, mods: [], latest: [], parts: [], ogImage: '/images/fond.png' })
const tree = computed(() => home.value.mods)
const latest = computed(() => home.value.latest)

// chosen mod / category, from the URL (?mod=cbc&cat=...), so a tab can be linked and survives a reload
const activeMod = computed(() => {
  const q = route.query.mod
  return typeof q === 'string' && tree.value.some((m) => m.id === q) ? q : tree.value[0]?.id
})
const activeCat = computed(() => {
  const q = route.query.cat
  const m = tree.value.find((x) => x.id === activeMod.value)
  return typeof q === 'string' && m?.cats.some((c) => c.id === q) ? q : null
})

// old anchors (/wiki#cinetique, /wiki#mod-cbc) open the right tab
onMounted(() => {
  const h = decodeURIComponent(location.hash.slice(1))
  if (!h || route.query.mod) return
  const modId = h.startsWith('mod-') ? h.slice(4) : tree.value.find((m) => m.cats.some((c) => c.id === h))?.id
  if (!modId || !tree.value.some((m) => m.id === modId)) return
  const cat = h.startsWith('mod-') ? undefined : h
  navigateTo({ query: { mod: modId, ...(cat && cat !== modId ? { cat } : {}) }, hash: location.hash }, { replace: true })
})
const initialQ = typeof route.query.q === 'string' ? route.query.q : ''

const howto = (tm('wiki.howto.steps') as unknown as { title: unknown; text: unknown }[]).map((s) => ({
  title: rt(s.title as any),
  text: rt(s.text as any),
}))

/** beginner path of a mod (already limited by the server to the pages that exist in this language) */
function startOf(m: WikiNavMod) {
  return m.start
}

const title = t('wiki.seoTitle')
const description = t('wiki.seoDescription')
const site = lang === 'en' ? 'https://create-france.com/en' : 'https://create-france.com/'
const ogImage = wikiAbs(home.value.ogImage)

const { url } = useI18nSeo({
  paths: { fr: '/wiki', en: '/en/wiki' },
  title,
  description,
  ogImage,
  ogImageWidth: 720,
  ogImageHeight: 720,
  ogImageAlt: title,
})

useHead({
  script: [{
    key: 'ld-page',
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: t('wiki.home'), item: site },
            { '@type': 'ListItem', position: 2, name: t('wiki.wiki'), item: url },
          ],
        },
        {
          '@type': 'CollectionPage',
          '@id': `${url}#page`,
          name: title,
          description,
          url,
          inLanguage: t('lang.inLanguage'),
          isPartOf: { '@id': `${site}#site` },
          hasPart: home.value.parts.map((p) => ({ '@type': 'Article', headline: p.headline, url: wikiAbs(p.path) })),
        },
      ],
    }),
  }],
})
</script>

<style scoped>
/* ---------- dark top band ---------- */
.wiki-hero-inner { padding-top: var(--space-5); padding-bottom: var(--hero-pad); }
.wiki-crumbs { margin-bottom: var(--space-6); }
.wiki-crumbs ol { list-style: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); font-size: var(--fs-sm); color: var(--color-text-muted); }
.wiki-crumbs li { display: inline-flex; align-items: center; gap: var(--space-2); }
.wiki-crumbs li + li::before { content: '/'; color: var(--color-dark-line-strong); }
.wiki-crumbs a { color: var(--color-text-muted); text-decoration: none; display: inline-flex; align-items: center; min-height: 32px; }
.wiki-crumbs a:hover { color: var(--color-brass); text-decoration: underline; }
/* touch: the text stays small, only the tap area grows to 44px */
@media (pointer: coarse), (max-width: 767px) {
  .wiki-crumbs a { min-height: var(--tap); }
}
.wiki-crumbs [aria-current] { color: var(--color-text); font-weight: var(--fw-medium); }
.wiki-hero h1 { margin: var(--space-2) 0 var(--space-4); max-width: 18ch; }
.wiki-lead { color: var(--color-text); font-size: var(--fs-md); line-height: var(--lh-body); max-width: var(--prose); }
.wiki-lead :deep(strong) { color: var(--color-brass); font-weight: var(--fw-semibold); }
.wiki-home-search { margin-top: var(--space-6); max-width: 720px; }

/* ---------- body ---------- */
.wiki-home-body { padding-top: var(--space-7); padding-bottom: var(--space-8); }
.wiki-h2 { font-size: var(--fs-2xl); text-transform: uppercase; letter-spacing: 0.01em; margin-bottom: var(--space-5); }
.wiki-sub {
  font-size: var(--fs-md); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
  color: var(--color-text-muted); margin: 0 0 var(--space-3);
}

/* the sticky mod tabs (about 62px) sit under the header: anchors land below both */
.wiki-mod, .wiki-catblock { scroll-margin-top: calc(var(--tap) + var(--space-6)); }
.wiki-mod { margin-bottom: var(--space-8); }
.wiki-mod-head {
  display: flex; gap: var(--space-5); align-items: center; margin-bottom: var(--space-7); padding: var(--space-5);
  background: var(--color-surface); border: 1px solid var(--color-border); border-left: 4px solid var(--color-accent);
  border-radius: var(--radius-md); box-shadow: var(--shadow-card);
}
.wiki-mod-head img { width: 72px; height: 72px; flex: none; }
.wiki-mod-head h2 { font-size: var(--fs-2xl); }
.wiki-mod-head h2 small {
  font-family: var(--font-mono); font-size: var(--fs-sm); font-weight: var(--fw-regular); color: var(--color-text-muted);
  margin-left: var(--space-2); letter-spacing: 0; vertical-align: middle;
}
.wiki-mod-head p { color: var(--color-text); font-size: var(--fs-base); line-height: var(--lh-body); margin-top: var(--space-2); max-width: var(--prose); }

/* beginner path */
.wiki-start { margin-bottom: var(--space-7); }
.wiki-start ol { list-style: none; display: grid; gap: var(--space-3); grid-template-columns: minmax(0, 1fr); }
.wiki-start-step {
  display: flex; align-items: center; gap: var(--space-3); height: 100%; min-height: 64px; padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md); text-decoration: none; background: var(--color-surface); border: 1px solid var(--color-border);
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.wiki-start-step:hover { border-color: var(--color-accent); box-shadow: var(--shadow-card); }
.wiki-start-step img { width: 40px; height: 40px; flex: none; }
.wiki-start-txt { display: flex; flex-direction: column; min-width: 0; }
.wiki-start-txt small { color: var(--color-text-muted); font-size: var(--fs-xs); line-height: var(--lh-snug); }
.wiki-start-txt strong { color: var(--color-heading); font-size: var(--fs-sm); font-weight: var(--fw-semibold); line-height: var(--lh-snug); }

/* category tiles (filters) */
.wiki-tiles { display: grid; gap: var(--space-2); grid-template-columns: repeat(2, minmax(0, 1fr)); margin-bottom: var(--space-7); }
.wiki-tile {
  display: flex; align-items: center; gap: var(--space-2); min-height: 56px; padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm); text-decoration: none; background: var(--color-surface); border: 1px solid var(--color-border);
  transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out);
}
.wiki-tile:hover { border-color: var(--color-text-muted); }
.wiki-tile.active { border-color: var(--color-accent); box-shadow: inset 0 0 0 1px var(--color-accent); }
.wiki-tile img { width: 40px; height: 40px; flex: none; }
.wiki-tile-all { width: 40px; height: 40px; flex: none; display: flex; align-items: center; justify-content: center; color: var(--c-copper); }
.wiki-tile strong { color: var(--color-text); font-size: var(--fs-sm); font-weight: var(--fw-semibold); line-height: 1.25; }
.wiki-tile small { margin-left: auto; color: var(--color-text-muted); font-size: var(--fs-xs); font-variant-numeric: tabular-nums; }
.wiki-tile.active strong { color: var(--color-heading); }

/* one block per category: its pages */
.wiki-catblock { margin-bottom: var(--space-7); }
.wiki-catblock h3 {
  display: flex; align-items: center; gap: var(--space-3); font-size: var(--fs-xl);
  padding-bottom: var(--space-2); border-bottom: 2px solid var(--color-border); margin-bottom: var(--space-3);
}
.wiki-catblock h3 img { width: 32px; height: 32px; }
.wiki-catblock h3 small {
  margin-left: auto; font-family: var(--font-body); font-size: var(--fs-sm); font-weight: var(--fw-regular); color: var(--color-text-muted);
}
.wiki-catblock > p { color: var(--color-text-muted); font-size: var(--fs-base); line-height: var(--lh-body); margin-bottom: var(--space-4); max-width: var(--prose); }
.wiki-pagecards { list-style: none; display: grid; gap: var(--space-3); grid-template-columns: minmax(0, 1fr); }
.wiki-pagecard {
  display: flex; gap: var(--space-3); align-items: flex-start; height: 100%; padding: var(--space-3) var(--space-4) var(--space-3) var(--space-3);
  border-radius: var(--radius-md); text-decoration: none; background: var(--color-surface); border: 1px solid var(--color-border);
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.wiki-pagecard:hover { border-color: var(--color-accent); box-shadow: var(--shadow-card); }
.wiki-pagecard img { width: 44px; height: 44px; flex: none; }
.wiki-more { display: none; }
@media (max-width: 767px) {
  .wiki-pagecards:not(.is-expanded) > .is-extra { display: none; }
  .wiki-more {
    display: flex; align-items: center; justify-content: center; width: 100%; min-height: var(--tap); margin-top: var(--space-3);
    padding: 0 var(--space-4); border-radius: var(--radius-sm); background: var(--c-white); border: 1px solid var(--c-sand-300);
    color: var(--c-copper-dark); font-weight: var(--fw-semibold);
  }
  .wiki-more:hover { border-color: var(--c-copper); }
}
.wiki-pagecard span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wiki-pagecard strong { color: var(--color-heading); font-size: var(--fs-base); font-weight: var(--fw-semibold); line-height: var(--lh-snug); }
.wiki-pagecard small {
  color: var(--color-text-muted); font-size: var(--fs-sm); line-height: 1.45;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}

/* how to use the wiki */
.wiki-howto { margin: var(--space-8) 0 var(--space-8); padding-top: var(--space-7); border-top: 1px solid var(--color-border); }
.wiki-howto-grid { list-style: none; display: grid; gap: var(--space-4); grid-template-columns: minmax(0, 1fr); }
.wiki-howto-step {
  display: flex; gap: var(--space-4); padding: var(--space-5); align-items: flex-start;
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
}
.wiki-howto-step strong { display: block; font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); color: var(--color-heading); text-transform: uppercase; letter-spacing: 0.02em; }
.wiki-howto-step p { color: var(--color-text); font-size: var(--fs-sm); line-height: var(--lh-body); margin-top: var(--space-1); }
.wiki-howto-step :deep(kbd) {
  font-family: var(--font-mono); font-size: var(--fs-xs); color: var(--color-text); background: var(--color-bg);
  border: 1px solid var(--color-border); border-bottom-width: 2px; border-radius: 4px; padding: 0 var(--space-1);
}
.wiki-howto-step :deep(em) { font-style: normal; font-weight: var(--fw-semibold); color: var(--color-heading); }

/* latest updates */
.wiki-latest-grid { list-style: none; display: grid; gap: var(--space-4); grid-template-columns: repeat(2, minmax(0, 1fr)); }
.wiki-feature {
  display: flex; flex-direction: column; height: 100%; overflow: hidden; text-decoration: none;
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.wiki-feature:hover { border-color: var(--color-accent); box-shadow: var(--shadow-card); }
.wiki-feature img { width: 100%; height: auto; aspect-ratio: 1 / 1; object-fit: cover; display: block; background: var(--c-slate-900); }
.wiki-feature-body { padding: var(--space-3) var(--space-3) var(--space-4); display: flex; flex-direction: column; gap: 2px; }
.wiki-feature-body small { font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: var(--tracking-caps); font-weight: var(--fw-semibold); color: var(--c-copper); }
.wiki-feature-body strong { font-family: var(--font-heading); font-size: var(--fs-md); font-weight: var(--fw-bold); color: var(--color-heading); line-height: var(--lh-snug); }

@media (min-width: 640px) {
  .wiki-howto-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .wiki-start ol { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wiki-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .wiki-pagecards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wiki-latest-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 639px) {
  .wiki-mod-head { flex-direction: column; align-items: flex-start; gap: var(--space-3); }
  .wiki-mod-head img { width: 56px; height: 56px; }
}
@media (min-width: 960px) {
  .wiki-hero-inner { padding-top: var(--space-6); padding-bottom: var(--space-8); }
  .wiki-start ol { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .wiki-tiles { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .wiki-tiles .wiki-tile { flex-direction: column; justify-content: center; text-align: center; gap: var(--space-1); padding: var(--space-3) var(--space-2); }
  .wiki-tiles .wiki-tile small { margin-left: 0; }
  .wiki-pagecards { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .wiki-latest-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
}
</style>
