<!--
  Error page (404 and others), theme D. Nuxt renders it instead of app.vue, so it carries the same frame (header,
  footer, bottom bar). A visitor coming from an old link gets the wiki search and the main pages instead of the bare
  Nuxt error. Never indexed (robots noindex). Texts: layout.error.* (fr.json / en.json).
-->
<template>
  <div class="app-root">
    <a class="skip-link" href="#contenu">{{ t('layout.skip') }}</a>
    <Navbar />
    <main id="contenu" class="app-main err" tabindex="-1">
      <section class="err-hero surface-dark" aria-labelledby="erreur-titre">
        <div class="container">
          <p class="eyebrow">{{ t('layout.error.eyebrow', { code }) }}</p>
          <h1 id="erreur-titre" class="page-hero__title err-hero__title">{{ is404 ? t('layout.error.title404') : t('layout.error.titleOther') }}</h1>
          <p class="err-hero__lead">{{ is404 ? t('layout.error.lead404') : t('layout.error.leadOther') }}</p>
        </div>
      </section>

      <div class="container err-body">
        <section class="err-block" aria-labelledby="erreur-recherche">
          <h2 id="erreur-recherche" class="err-h2">{{ t('layout.error.searchTitle') }}</h2>
          <WikiSearch size="lg" />
        </section>

        <nav class="err-block" aria-labelledby="erreur-liens">
          <h2 id="erreur-liens" class="err-h2">{{ t('layout.error.linksTitle') }}</h2>
          <ul class="err-links">
            <li v-for="l in links" :key="l.to">
              <a :href="l.to" class="err-link" @click.prevent="go(l.to)">
                <span>{{ l.label }}</span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </main>
    <AppFooter />
    <MobileBottomBar />
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

const code = computed(() => props.error?.statusCode || 500)
const is404 = computed(() => code.value === 404)

const links = computed(() => [
  { to: localePath('/'), label: t('layout.error.home') },
  { to: localePath('jouer'), label: t('layout.error.play') },
  { to: localePath('/wiki'), label: t('layout.error.wiki') },
  { to: localePath('/boutique'), label: t('layout.error.shop') },
])

// leave the error state, then go to the page
function go(to: string) {
  clearError({ redirect: to })
}
// a wiki search result (or any other link) changes the route: show that page instead of the error
watch(() => route.fullPath, () => clearError())

useHead({
  htmlAttrs: { lang: computed(() => (locale.value === 'en' ? 'en' : 'fr')) },
  title: computed(() => `${is404.value ? t('layout.error.title404') : t('layout.error.titleOther')} · Create France`),
  meta: [{ name: 'robots', content: 'noindex, follow' }],
})
</script>

<style scoped>
.app-root { overflow-x: clip; display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; }
.app-main { flex: 1 0 auto; }
.app-main:focus { outline: none; }
@media (max-width: 767px) {
  .app-root { padding-bottom: calc(var(--bottombar-h) + env(safe-area-inset-bottom, 0px)); }
}

.err-hero { padding-block: var(--hero-pad); }
.err-hero__title { margin-top: var(--space-2); color: var(--color-heading); max-width: 20ch; }
.err-hero__lead { margin-top: var(--space-4); max-width: 60ch; font-size: var(--fs-md); color: var(--color-text-muted); }

.err-body { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--space-7); padding-block: var(--space-7) var(--space-9); align-items: start; }
.err-h2 { font-size: var(--fs-xl); text-transform: uppercase; letter-spacing: 0.02em; margin-bottom: var(--space-4); }
.err-links { list-style: none; display: grid; gap: var(--space-2); }
.err-link {
  display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); min-height: 56px;
  padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); background: var(--c-white);
  border: 1px solid var(--c-sand-300); color: var(--c-ink); font-weight: var(--fw-semibold); text-decoration: none;
}
.err-link:hover { border-color: var(--c-copper); color: var(--c-ink); box-shadow: var(--shadow-card); }
.err-link span:last-child { color: var(--c-copper-dark); }

@media (max-width: 767px) {
  .err-body { grid-template-columns: minmax(0, 1fr); gap: var(--space-6); }
}
</style>
