<template>
  <main class="wiki-page">
    <!-- dark top bar: breadcrumb + search, then the mod tabs -->
    <div class="wiki-topbar surface-dark">
      <div class="container wiki-topbar-inner">
        <nav class="wiki-crumbs" :aria-label="t('wiki.breadcrumb')">
          <ol>
            <li><NuxtLink :to="localePath('/')">{{ t('wiki.home') }}</NuxtLink></li>
            <li><NuxtLink :to="wikiHome">{{ t('wiki.wiki') }}</NuxtLink></li>
            <li v-if="mod"><NuxtLink :to="{ path: wikiHome, query: { mod: mod.id } }">{{ mod.name }}</NuxtLink></li>
            <li v-if="category && category.name !== mod?.name"><NuxtLink :to="{ path: wikiHome, query: { mod: mod?.id, cat: category.id } }">{{ category.name }}</NuxtLink></li>
            <li aria-current="page">{{ page.name }}</li>
          </ol>
        </nav>
        <WikiSearch class="wiki-topbar-search" shortcut />
      </div>
    </div>
    <WikiModBar :lang="lang" :mods="view.nav" :active="mod?.id" :sticky="false" variant="compact" />

    <div class="container wiki-layout">
      <!-- the wiki tree, rendered once: sidebar from 960px, collapsible panel below -->
      <aside class="wiki-side" :class="{ open: navOpen }" @keydown.esc="closeNav">
        <button
          ref="navBtn"
          type="button"
          class="wiki-side-toggle"
          :aria-expanded="navOpen ? 'true' : 'false'"
          aria-controls="wiki-side-panel"
          @click="navOpen = !navOpen"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
          <span>{{ t('wiki.nav.browse') }}</span>
          <svg class="wiki-side-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <div id="wiki-side-panel" class="wiki-side-panel">
          <p class="wiki-side-title" aria-hidden="true">{{ t('wiki.nav.title') }}</p>
          <WikiNav :lang="lang" :mods="view.nav" :current-slug="page.slug" :current-category="category?.id" :current-mod="mod?.id" />
        </div>
      </aside>

      <article class="wiki-article">
        <header class="wiki-head">
          <p class="eyebrow">{{ t('wiki.articleKicker', { category: category?.name || '' }) }}</p>
          <h1>{{ page.name }}</h1>
          <p class="wiki-lead" v-html="page.intro" />
          <p class="wiki-meta">
            <span>Create {{ page.createVersion }}</span>
            <span>Minecraft {{ page.mcVersion }}</span>
            <span>{{ t('wiki.updated') }} <time :datetime="page.dateModified">{{ formatDate(page.dateModified) }}</time></span>
          </p>
        </header>

        <div class="wiki-top" :class="{ 'no-video': !page.videos[0] }">
          <WikiVideo v-if="page.videos[0]" class="wiki-top-video" :slug="page.slug" :video="page.videos[0]" :lang="lang" />
          <section class="wiki-facts surface-card" aria-labelledby="wiki-facts-title">
            <h2 id="wiki-facts-title" class="wiki-card-title">{{ t('wiki.facts') }}</h2>
            <dl>
              <div v-for="f in page.facts" :key="f.label" class="wiki-fact">
                <dt>{{ f.label }}</dt>
                <dd>{{ f.value }}</dd>
              </div>
            </dl>
            <WikiRecipe v-if="view.recipe" :recipe="view.recipe" />
            <div v-if="usedIn.length" class="wiki-usedin">
              <p class="wiki-usedin-label">{{ t('wiki.usedIn', { name: page.name }) }}</p>
              <ul>
                <li v-for="u in usedIn" :key="u.slug">
                  <NuxtLink :to="u.path">
                    <img v-if="u.icon" :src="u.icon" alt="" width="28" height="28" loading="lazy">
                    <span>{{ u.name }}</span>
                  </NuxtLink>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <div class="wiki-body" :class="{ 'has-toc': hasToc }">
          <WikiToc v-if="hasToc" class="wiki-body-toc" :sections="tocSections" />

          <div class="wiki-body-main">
            <section v-for="s in page.sections" :id="s.id" :key="s.id" class="wiki-step" :class="{ 'has-media': s.image || s.video }">
              <h2>{{ s.title }}</h2>
              <div v-if="s.video || s.image" class="wiki-step-media">
                <WikiVideo v-if="s.video && videoOf(s.video)" :slug="page.slug" :video="videoOf(s.video)!" :lang="lang" />
                <figure v-else-if="s.image">
                  <img :src="s.imageUrl" :alt="s.alt || s.title" width="600" height="600" loading="lazy" decoding="async">
                </figure>
              </div>
              <div class="wiki-step-text" v-html="s.html" />
            </section>

            <nav v-if="prev || next" class="wiki-prevnext" :aria-label="t('wiki.nav.prevnext', { category: category?.name || '' })">
              <NuxtLink v-if="prev" :to="prev.path" class="wiki-pn prev" rel="prev">
                <small>← {{ t('wiki.nav.prev') }}</small>
                <span><img v-if="prev.icon" :src="prev.icon" alt="" width="32" height="32" loading="lazy">{{ prev.name }}</span>
              </NuxtLink>
              <span v-else />
              <NuxtLink v-if="next" :to="next.path" class="wiki-pn next" rel="next">
                <small>{{ t('wiki.nav.next') }} →</small>
                <span>{{ next.name }}<img v-if="next.icon" :src="next.icon" alt="" width="32" height="32" loading="lazy"></span>
              </NuxtLink>
            </nav>

            <WikiCta :lead="t('wiki.ctaLead', { name: page.name.toLowerCase() })" />

            <section v-if="related.length" class="wiki-related" aria-labelledby="wiki-related-title">
              <h2 id="wiki-related-title">{{ t('wiki.related') }}</h2>
              <ul class="wiki-related-grid">
                <li v-for="r in related" :key="r.slug">
                  <NuxtLink :to="r.path" class="wiki-related-card">
                    <img :src="r.cover" alt="" width="96" height="96" loading="lazy" decoding="async">
                    <span>
                      <strong>{{ r.name }}</strong>
                      <small>{{ r.category }}</small>
                    </span>
                  </NuxtLink>
                </li>
              </ul>
            </section>
            <p class="wiki-back"><NuxtLink :to="wikiHome">{{ t('wiki.back') }}</NuxtLink></p>

            <details class="wiki-sources">
              <summary>{{ t('wiki.sources', { version: page.createVersion }) }}</summary>
              <ul>
                <li v-for="(src, i) in page.sources" :key="i">{{ src }}</li>
              </ul>
              <p>{{ t('wiki.credits') }}</p>
            </details>
          </div>
        </div>
      </article>
    </div>
  </main>
</template>

<script setup lang="ts">
import type { WikiArticleView, WikiLocale } from '~/utils/wiki'

// everything comes ready from the server (/api/wiki/page, server/lib/wikiViews.ts → buildArticle)
const props = defineProps<{ view: WikiArticleView; lang: WikiLocale }>()
const { t, tm, rt } = useI18n()
const localePath = useLocalePath()
const page = computed(() => props.view.page)
const wikiHome = computed(() => wikiHomePath(props.lang))
const category = computed(() => props.view.category)
const mod = computed(() => props.view.mod)
const usedIn = computed(() => props.view.usedIn)
const prev = computed(() => props.view.prev)
const next = computed(() => props.view.next)
const related = computed(() => props.view.related)

// "Sur cette page": only for articles long enough to need it
const tocSections = computed(() => page.value.sections.map((s) => ({ id: s.id, title: s.title })))
const hasToc = computed(() => tocSections.value.length >= 3)

// mobile wiki tree (disclosure): Escape closes it and gives the focus back to its button; closed on page change
const navOpen = ref(false)
const navBtn = ref<HTMLButtonElement | null>(null)
function closeNav() {
  if (!navOpen.value) return
  navOpen.value = false
  navBtn.value?.focus()
}
watch(() => page.value.slug, () => { navOpen.value = false })

function videoOf(id: string) {
  return page.value.videos.find((v) => v.id === id)
}

function formatDate(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  const months = (tm('wiki.months') as unknown as unknown[]).map((x) => rt(x as any))
  return t('wiki.date', { day, month: months[m - 1], year: y })
}
</script>

<style scoped>
.wiki-page { overflow-wrap: break-word; padding-bottom: var(--space-8); }

/* ---------- dark top bar ---------- */
.wiki-topbar-inner {
  display: flex; flex-direction: column; gap: var(--space-3); padding-top: var(--space-4); padding-bottom: var(--space-4);
}
.wiki-crumbs ol { list-style: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); font-size: var(--fs-sm); color: var(--color-text-muted); }
.wiki-crumbs li { display: inline-flex; align-items: center; gap: var(--space-2); }
.wiki-crumbs li + li::before { content: '/'; color: var(--color-dark-line-strong); }
.wiki-crumbs a { color: var(--color-text-muted); text-decoration: none; display: inline-flex; align-items: center; min-height: 32px; }
.wiki-crumbs a:hover { color: var(--color-brass); text-decoration: underline; }
.wiki-crumbs [aria-current] { color: var(--color-text); font-weight: var(--fw-medium); }
.wiki-topbar-search { width: 100%; }
/* touch: the text stays small, only the tap area grows to 44px */
@media (pointer: coarse), (max-width: 767px) {
  .wiki-crumbs a { min-height: var(--tap); }
  .wiki-usedin a { min-height: var(--tap); }
}
/* phones: the h1 must show in the first screen. The breadcrumb keeps one line (scrolls sideways) and the mod tabs are
   hidden (the « Parcourir le wiki » panel below gives the same links) */
@media (max-width: 767px) {
  .wiki-topbar-inner { gap: var(--space-2); padding-top: var(--space-2); padding-bottom: var(--space-3); }
  .wiki-crumbs ol { flex-wrap: nowrap; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
  .wiki-crumbs ol::-webkit-scrollbar { display: none; }
  .wiki-crumbs li { flex: none; }
  .wiki-page .wmodbar { display: none; }
}
@media (min-width: 960px) {
  .wiki-topbar-inner { flex-direction: row; align-items: center; justify-content: space-between; gap: var(--space-6); }
  .wiki-topbar-search { flex: 0 1 440px; }
}

/* ---------- layout: tree | article (| TOC inside the article body) ---------- */
.wiki-layout { padding-top: var(--space-5); }
.wiki-article { min-width: 0; container-type: inline-size; }

.wiki-side { margin-bottom: var(--space-5); }
.wiki-side-toggle {
  display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: var(--tap); padding: var(--space-2) var(--space-4);
  text-align: left; color: var(--color-text); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-sm);
  font-weight: var(--fw-medium);
}
.wiki-side-toggle:hover { border-color: var(--color-text-muted); }
.wiki-side-toggle span { flex: 1; }
.wiki-side-chev { color: var(--color-text-muted); transition: transform var(--dur-fast) var(--ease-out); }
.wiki-side.open .wiki-side-chev { transform: rotate(180deg); }
.wiki-side-panel {
  display: none; margin-top: var(--space-2); padding: var(--space-2); max-height: 65vh; overflow-y: auto;
  background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-sm);
}
.wiki-side.open .wiki-side-panel { display: block; }
.wiki-side-title { display: none; }

@media (min-width: 960px) {
  .wiki-layout { display: grid; grid-template-columns: 248px minmax(0, 1fr); gap: var(--space-6); align-items: start; padding-top: var(--space-6); }
  .wiki-side {
    position: sticky; top: calc(var(--nav-h) + var(--space-4)); margin: 0;
    max-height: calc(100vh - var(--nav-h) - var(--space-6)); overflow-y: auto; overscroll-behavior: contain;
    padding: 0 var(--space-2) var(--space-4) 0; scrollbar-width: thin; scrollbar-color: var(--c-sand-300) transparent;
  }
  .wiki-side-toggle { display: none; }
  .wiki-side-panel { display: block; margin: 0; padding: 0; max-height: none; overflow: visible; background: none; border: 0; }
  .wiki-side-title {
    display: block; font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-bold); text-transform: uppercase;
    letter-spacing: var(--tracking-caps); color: var(--color-text-muted); margin: 0 0 var(--space-2) var(--space-2);
  }
}
@media (min-width: 1200px) {
  .wiki-layout { gap: var(--space-7); }
}

/* ---------- article head ---------- */
/* deliberate exception to .page-hero__title: the article h1 sits on the light body, is smaller and keeps its case
   (long item names such as « Lunettes d'ingénieur » would wrap on 3-4 lines in uppercase fs-3xl) */
.wiki-head { margin-bottom: var(--space-6); }
.wiki-head h1 { font-size: clamp(2rem, 1.4rem + 2.4vw, 3.25rem); margin: var(--space-2) 0 var(--space-4); }
.wiki-lead { max-width: var(--prose); font-size: var(--fs-md); line-height: var(--lh-body); color: var(--color-text); }
.wiki-lead :deep(strong) { color: var(--color-heading); font-weight: var(--fw-semibold); }
.wiki-lead :deep(a) { color: var(--color-link); }
.wiki-meta { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); margin-top: var(--space-4); color: var(--color-text-muted); font-size: var(--fs-sm); }
.wiki-meta span + span::before { content: '·'; margin-right: var(--space-4); color: var(--color-text-muted); }

/* ---------- video + "Fiche technique" (infobox) ---------- */
.wiki-top { display: grid; gap: var(--space-5); grid-template-columns: minmax(0, 1fr); margin-bottom: var(--space-7); }
.wiki-top-video { max-width: 520px; }
@container (min-width: 680px) {
  .wiki-top { grid-template-columns: minmax(0, 1fr) minmax(300px, 1fr); align-items: start; }
  .wiki-top.no-video { grid-template-columns: minmax(0, 560px); }
  .wiki-top-video { max-width: none; }
}
.wiki-facts {
  container-type: inline-size;
  padding: var(--space-5); background: var(--color-surface); border: 1px solid var(--color-border);
  border-top: 3px solid var(--color-accent); border-radius: var(--radius-md); box-shadow: var(--shadow-card); min-width: 0;
}
.wiki-card-title {
  font-size: var(--fs-md); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
  margin-bottom: var(--space-3);
}
.wiki-facts dl { display: grid; font-size: var(--fs-sm); }
.wiki-fact { display: grid; grid-template-columns: minmax(7.5rem, 40%) minmax(0, 1fr); gap: var(--space-3); padding: var(--space-2) 0; border-top: 1px solid var(--color-divider); }
.wiki-fact:first-child { border-top: 0; }
.wiki-facts dt { color: var(--color-text-muted); }
.wiki-facts dd { color: var(--color-text); font-weight: var(--fw-medium); }

.wiki-usedin { margin-top: var(--space-5); padding-top: var(--space-4); border-top: 1px solid var(--color-divider); }
.wiki-usedin-label {
  font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-semibold); text-transform: uppercase;
  letter-spacing: var(--tracking-caps); color: var(--color-text-muted); margin-bottom: var(--space-2);
}
.wiki-usedin ul { list-style: none; display: flex; flex-wrap: wrap; gap: var(--space-2); }
.wiki-usedin a {
  display: inline-flex; align-items: center; gap: var(--space-2); min-height: 40px; padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1);
  border-radius: var(--radius-sm); font-size: var(--fs-sm); text-decoration: none; color: var(--color-text);
  background: var(--color-bg); border: 1px solid var(--color-border);
}
.wiki-usedin a:hover { border-color: var(--color-accent); color: var(--color-heading); }
.wiki-usedin img { width: 28px; height: 28px; }

/* ---------- body: sections (70ch) + sticky "Sur cette page" from 1200px ---------- */
.wiki-body-toc { margin-bottom: var(--space-5); }
.wiki-body-main { min-width: 0; max-width: var(--prose); }
@media (min-width: 1200px) {
  .wiki-body.has-toc { display: grid; grid-template-columns: minmax(0, 1fr) 216px; gap: var(--space-7); align-items: start; }
  .wiki-body.has-toc .wiki-body-toc { grid-column: 2; grid-row: 1; margin: 0; }
  .wiki-body.has-toc .wiki-body-main { grid-column: 1; grid-row: 1; }
}

.wiki-step { display: flow-root; padding: var(--space-6) 0 var(--space-3); border-top: 1px solid var(--color-border); }
.wiki-step:first-child { border-top: 0; padding-top: 0; }
.wiki-step h2 { font-size: var(--fs-xl); line-height: var(--lh-heading); margin-bottom: var(--space-4); }
.wiki-step-media { margin-bottom: var(--space-5); }
.wiki-step-media figure { margin: 0; }
.wiki-step-media img {
  display: block; width: 100%; height: auto; border-radius: var(--radius-md); border: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}
@container (min-width: 560px) {
  .wiki-step-media { float: right; width: min(44%, 320px); margin: var(--space-1) 0 var(--space-4) var(--space-5); }
  /* a section that opens with a table: no float (the table needs the full width), media above it */
  .wiki-step.has-media:has(.wiki-step-text > table:first-child) .wiki-step-media { float: none; width: min(100%, 360px); margin: 0 0 var(--space-5); }
}

/* the article text (HTML from content/wiki): long-reading typography */
.wiki-step-text { color: var(--color-text); font-size: 1.0625rem; line-height: 1.7; }
.wiki-step-text :deep(p) { margin-bottom: var(--space-4); }
.wiki-step-text :deep(strong) { color: var(--color-heading); font-weight: var(--fw-semibold); }
.wiki-step-text :deep(em) { font-style: italic; }
.wiki-step-text :deep(a) { color: var(--color-link); text-decoration: underline; text-decoration-color: rgba(154, 71, 34, 0.45); }
.wiki-step-text :deep(a:hover) { color: var(--color-link-hover); text-decoration-color: currentColor; }
.wiki-step-text :deep(code) {
  font-family: var(--font-mono); font-size: 0.85em; color: var(--color-text); background: var(--color-surface);
  border: 1px solid var(--color-border); padding: 1px 5px; border-radius: 4px; white-space: nowrap;
}
.wiki-step-text :deep(ul), .wiki-step-text :deep(ol) { padding-left: 1.4em; margin-bottom: var(--space-4); display: grid; gap: var(--space-2); }
.wiki-step-text :deep(li::marker) { color: var(--color-accent); }
.wiki-step-text :deep(table) {
  width: 100%; border-collapse: collapse; font-size: var(--fs-sm); line-height: var(--lh-snug); margin: var(--space-2) 0 var(--space-5);
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-sm);
  font-variant-numeric: tabular-nums; clear: both;
}
.wiki-step-text :deep(th), .wiki-step-text :deep(td) { padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--color-divider); text-align: left; vertical-align: top; }
.wiki-step-text :deep(th) {
  background: var(--color-surface-muted); color: var(--color-heading); font-weight: var(--fw-semibold);
  border-bottom: 1px solid var(--color-border);
}
.wiki-step-text :deep(tbody tr:last-child td) { border-bottom: 0; }
@media (max-width: 767px) {
  .wiki-step-text { font-size: var(--fs-base); }
  /* wide tables scroll sideways on phones */
  .wiki-step-text :deep(table) { display: block; overflow-x: auto; white-space: nowrap; }
}

/* ---------- previous / next, related, sources ---------- */
.wiki-prevnext { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin-top: var(--space-7); }
.wiki-pn {
  display: flex; flex-direction: column; gap: var(--space-1); min-height: 72px; padding: var(--space-3) var(--space-4); text-decoration: none;
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.wiki-pn:hover { border-color: var(--color-accent); box-shadow: var(--shadow-card); }
.wiki-pn small { color: var(--color-text-muted); font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: var(--tracking-caps); font-weight: var(--fw-semibold); }
.wiki-pn span { display: flex; align-items: center; gap: var(--space-2); color: var(--color-heading); font-weight: var(--fw-semibold); line-height: var(--lh-snug); }
.wiki-pn.next { align-items: flex-end; text-align: right; }
.wiki-pn.next span { justify-content: flex-end; }
.wiki-pn img { width: 32px; height: 32px; flex: none; }

.wiki-related h2 { font-size: var(--fs-xl); margin-bottom: var(--space-4); }
.wiki-related-grid { list-style: none; display: grid; gap: var(--space-3); grid-template-columns: minmax(0, 1fr); }
.wiki-related-card {
  display: flex; gap: var(--space-4); align-items: center; height: 100%; padding: var(--space-2); text-decoration: none;
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.wiki-related-card:hover { border-color: var(--color-accent); box-shadow: var(--shadow-card); }
.wiki-related-card img { width: 72px; height: 72px; border-radius: var(--radius-sm); object-fit: cover; flex: none; }
.wiki-related-card strong { display: block; color: var(--color-heading); font-size: var(--fs-base); line-height: var(--lh-snug); }
.wiki-related-card small { color: var(--color-text-muted); font-size: var(--fs-sm); }
@container (min-width: 520px) { .wiki-related-grid { grid-template-columns: 1fr 1fr; } }

.wiki-back { margin-top: var(--space-5); }
.wiki-back a { display: inline-flex; align-items: center; min-height: var(--tap); color: var(--color-link); font-weight: var(--fw-semibold); }

.wiki-sources { margin-top: var(--space-6); padding-top: var(--space-4); border-top: 1px solid var(--color-border); color: var(--color-text-muted); font-size: var(--fs-sm); line-height: var(--lh-body); }
.wiki-sources summary { display: flex; align-items: center; min-height: var(--tap); cursor: pointer; color: var(--color-text); font-weight: var(--fw-medium); }
.wiki-sources ul { padding-left: 1.2em; margin: var(--space-2) 0; }
.wiki-sources p { margin-top: var(--space-2); }
</style>
