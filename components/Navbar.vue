<!--
  Site header, theme D (dark slate band, sticky, height var(--nav-h) = 64px).
  Items: Jouer · Wiki · Communauté · Boutique · [Discord] · English/Français.
  Below 960px the links collapse into a menu: button with aria-expanded + aria-controls, Escape / outside click /
  route change close it, focus returns to the button on Escape. While it is open, the rest of the page is inert (no Tab
  behind the backdrop). Below 768px the header hides when scrolling down and comes back when scrolling up (the
  mobile bottom bar already carries Jouer · IP · Discord), so it does not take 64px of the screen all the time.
  The language link keeps the wiki pairing logic (/api/wiki/alt) of the previous navbar.
-->
<template>
  <header ref="headerRef" class="site-header surface-dark" :class="{ 'is-hidden': hidden && !menuOpen }">
    <div class="site-header__inner container">
      <NuxtLink :to="localePath('/')" class="brand" :aria-label="t('layout.nav.homeAria')">
        <img src="/images/logo-72.webp" alt="" width="36" height="36" class="brand__logo">
        <span class="brand__name">Create France</span>
      </NuxtLink>

      <nav class="site-nav" :aria-label="t('layout.nav.primary')">
        <button
          ref="toggleRef"
          type="button"
          class="nav-toggle"
          :aria-expanded="menuOpen ? 'true' : 'false'"
          aria-controls="site-menu"
          :aria-label="menuOpen ? t('layout.nav.closeMenu') : t('layout.nav.openMenu')"
          @click="menuOpen = !menuOpen"
        >
          <span class="nav-toggle__bars" :class="{ 'is-open': menuOpen }" aria-hidden="true"><span /><span /><span /></span>
          <span class="nav-toggle__text">{{ t('nav.menu') }}</span>
        </button>

        <ul id="site-menu" class="site-menu" :class="{ 'is-open': menuOpen }">
          <li v-for="item in items" :key="item.key">
            <NuxtLink :to="item.to" class="site-menu__link" :class="{ 'is-active': isActive(item.base) }" @click="menuOpen = false">{{ item.label }}</NuxtLink>
          </li>
          <li class="site-menu__discord">
            <a href="https://discord.gg/JW7XQKPpVC" target="_blank" rel="noopener" class="btn-discord" @click="menuOpen = false">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path :d="DISCORD_PATH" /></svg>
              <span>{{ t('nav.discord') }}</span>
            </a>
          </li>
          <li class="site-menu__lang">
            <a :href="switchHref" :hreflang="other" :lang="other" :title="switchLabel" class="lang-link" @click="menuOpen = false">
              <LangFlag :code="other" />
              <span>{{ t('lang.switchName') }}</span>
            </a>
          </li>
        </ul>
      </nav>
    </div>
    <div v-if="menuOpen" class="site-menu__backdrop" aria-hidden="true" @click="menuOpen = false" />
  </header>
</template>

<script setup lang="ts">
const { t, locale } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const route = useRoute()

const DISCORD_PATH = 'M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z'

const getRouteBaseName = useRouteBaseName()
// `base` = route name of the page (the English URL can differ: /jouer = /en/play, see i18n.customRoutes in nuxt.config.ts)
const items = computed(() => [
  { key: 'play', base: 'jouer', to: localePath('jouer'), label: t('layout.nav.play') },
  { key: 'wiki', base: 'wiki', to: localePath('/wiki'), label: t('nav.wiki') },
  { key: 'community', base: 'communaute', to: localePath('communaute'), label: t('layout.nav.community') },
  { key: 'shop', base: 'boutique', to: localePath('/boutique'), label: t('nav.shop') },
])
// a section is active on its page and its sub-pages (wiki-slug lights « Wiki »), in both languages
function isActive(base: string) {
  const name = String(getRouteBaseName(route) || '')
  return name === base || name.startsWith(base + '-')
}

const other = computed<'fr' | 'en'>(() => (locale.value === 'en' ? 'fr' : 'en'))
// same page in the other language: for the wiki the server knows both paths (/api/wiki/alt), fetched during SSR so the
// link is right in the HTML; a wiki page not translated yet leads to the wiki home of that language.
const isWiki = computed(() => /^(\/en)?\/wiki(\/|$)/.test(route.path))
// Outside the wiki nothing is fetched (no request on the home, /jouer, /boutique...).
const { data: wikiAlt } = await useAsyncData<{ fr: string; en: string | null } | null>(
  'wiki-alt-nav',
  () => (isWiki.value ? $fetch<{ fr: string; en: string | null }>('/api/wiki/alt', { query: { path: route.path } }) : Promise.resolve(null)),
  { watch: [() => route.path], default: () => null },
)
const switchHref = computed(() => {
  if (isWiki.value) {
    const alt = wikiAlt.value
    if (alt) return alt[other.value] ?? (other.value === 'en' ? '/en/wiki' : '/wiki')
    return other.value === 'en' ? '/en/wiki' : '/wiki'
  }
  return switchLocalePath(other.value) || localePath('/', other.value)
})
// label written in the target language (only the current locale's messages are loaded)
const switchLabel = computed(() => t('lang.switchLabel'))

// ---- mobile menu ----
const menuOpen = ref(false)
const headerRef = ref<HTMLElement | null>(null)
const toggleRef = ref<HTMLButtonElement | null>(null)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && menuOpen.value) {
    menuOpen.value = false
    toggleRef.value?.focus()
  }
}
function onPointerDown(e: PointerEvent) {
  if (menuOpen.value && headerRef.value && !headerRef.value.contains(e.target as Node)) menuOpen.value = false
}
watch(() => route.fullPath, () => { menuOpen.value = false })

// open menu: everything next to the header (skip link, main content, footer, floating buttons, bottom bar) is inert,
// so Tab stays in the menu instead of going under the backdrop
function setPageInert(on: boolean) {
  const header = headerRef.value
  const parent = header?.parentElement
  if (!header || !parent) return
  for (const el of Array.from(parent.children)) {
    if (el === header) continue
    if (on) el.setAttribute('inert', '')
    else el.removeAttribute('inert')
  }
}
watch(menuOpen, (open) => setPageInert(open))

// ---- mobile: hide the header when scrolling down, show it again when scrolling up ----
const hidden = ref(false)
let lastY = 0
let ticking = false
function onScroll() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    const y = window.scrollY
    const mobile = window.innerWidth < 768
    if (!mobile || y < 64) hidden.value = false
    else if (y > lastY + 4) hidden.value = true
    else if (y < lastY - 4) hidden.value = false
    lastY = y
  })
}
// a keyboard user tabbing into the header must see it
function onFocusIn() { hidden.value = false }

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('scroll', onScroll, { passive: true })
  headerRef.value?.addEventListener('focusin', onFocusIn)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('pointerdown', onPointerDown)
  window.removeEventListener('scroll', onScroll)
  headerRef.value?.removeEventListener('focusin', onFocusIn)
  setPageInert(false)
})
</script>

<style scoped>
.site-header {
  position: sticky; top: 0; z-index: var(--z-nav);
  background: var(--c-slate-900); border-bottom: 1px solid var(--c-slate-700);
  transition: transform var(--dur-base) var(--ease-out);
}
/* mobile only (the class is never set at 768px and wider): slides up out of view while scrolling down */
.site-header.is-hidden { transform: translateY(-100%); }
.site-header__inner { display: flex; align-items: center; justify-content: space-between; gap: var(--space-5); height: var(--nav-h); }

/* brand */
.brand { display: inline-flex; align-items: center; gap: var(--space-3); min-height: var(--tap); text-decoration: none; color: var(--c-paper); flex: none; }
.brand:hover { color: var(--c-paper); }
.brand__logo { width: 36px; height: 36px; border-radius: var(--radius-sm); }
.brand__name {
  font-family: var(--font-heading); font-size: 1.375rem; font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: 0.04em; line-height: 1; white-space: nowrap;
}

/* desktop menu */
.site-nav { display: flex; align-items: center; }
.site-menu { display: flex; align-items: center; gap: var(--space-1); list-style: none; }
.site-menu__link {
  position: relative; display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 var(--space-3);
  font-family: var(--font-heading); font-size: 1.0625rem; font-weight: var(--fw-semibold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps);
  color: var(--c-mist); text-decoration: none; white-space: nowrap; border-radius: var(--radius-sm);
}
.site-menu__link:hover { color: var(--c-paper); }
.site-menu__link::after {
  content: ''; position: absolute; left: var(--space-3); right: var(--space-3); bottom: 8px; height: 2px;
  background: var(--c-brass); transform: scaleX(0); transform-origin: left; transition: transform var(--dur-base) var(--ease-out);
}
.site-menu__link:hover::after { transform: scaleX(1); }
.site-menu__link.is-active { color: var(--c-paper); }
.site-menu__link.is-active::after { transform: scaleX(1); }

.site-menu__discord { margin-left: var(--space-3); }
.btn-discord {
  display: inline-flex; align-items: center; gap: var(--space-2); min-height: 40px; padding: 0 var(--space-4);
  background: var(--c-discord); color: var(--c-white); border-radius: var(--radius-sm);
  font-weight: var(--fw-semibold); font-size: var(--fs-sm); text-decoration: none; white-space: nowrap;
  transition: background-color var(--dur-fast) var(--ease-out);
}
.btn-discord:hover { background: var(--c-discord-hover); color: var(--c-white); }

.site-menu__lang { margin-left: var(--space-2); }
.lang-link {
  display: inline-flex; align-items: center; gap: var(--space-2); min-height: 40px; padding: 0 var(--space-3);
  border: 1px solid var(--c-slate-600); border-radius: var(--radius-sm);
  color: var(--c-paper); font-size: var(--fs-sm); font-weight: var(--fw-medium); text-decoration: none; white-space: nowrap;
}
.lang-link:hover { border-color: var(--c-brass); color: var(--c-paper); }

/* toggle (hidden on desktop) */
.nav-toggle {
  display: none; align-items: center; gap: var(--space-2); min-height: var(--tap); min-width: var(--tap);
  padding: 0 var(--space-3); background: transparent; color: var(--c-paper);
  border: 1px solid var(--c-slate-600); border-radius: var(--radius-sm);
  font-family: var(--font-heading); font-weight: var(--fw-semibold); font-size: 1rem; text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.nav-toggle:hover { border-color: var(--c-brass); }
.nav-toggle__bars { display: inline-flex; flex-direction: column; gap: 4px; width: 18px; }
.nav-toggle__bars span { display: block; height: 2px; border-radius: 1px; background: currentColor; transition: transform var(--dur-base) var(--ease-out), opacity var(--dur-fast); }
.nav-toggle__bars.is-open span:nth-child(1) { transform: translateY(6px) rotate(45deg); }
.nav-toggle__bars.is-open span:nth-child(2) { opacity: 0; }
.nav-toggle__bars.is-open span:nth-child(3) { transform: translateY(-6px) rotate(-45deg); }

.site-menu__backdrop { display: none; }

/* tablets: tighter */
@media (max-width: 1100px) and (min-width: 960px) {
  .site-menu__link { padding: 0 var(--space-2); }
  .site-menu__link::after { left: var(--space-2); right: var(--space-2); }
}

/* collapsed menu */
@media (max-width: 959px) {
  .nav-toggle { display: inline-flex; }
  .site-menu {
    display: none; position: absolute; top: 100%; left: 0; right: 0; z-index: var(--z-nav);
    flex-direction: column; align-items: stretch; gap: 0;
    padding: var(--space-2) var(--gutter) var(--space-5);
    background: var(--c-slate-900); border-bottom: 1px solid var(--c-slate-700);
    max-height: calc(100dvh - var(--nav-h)); overflow-y: auto;
  }
  .site-menu.is-open { display: flex; }
  .site-menu > li { border-bottom: 1px solid var(--c-slate-700); }
  .site-menu__link { display: flex; min-height: 52px; padding: 0 var(--space-2); font-size: 1.25rem; }
  .site-menu__link::after { display: none; }
  .site-menu__link.is-active { color: var(--c-brass); box-shadow: inset 3px 0 0 var(--c-brass); padding-left: var(--space-4); }
  .site-menu__discord, .site-menu__lang { margin: 0; padding-top: var(--space-4); border-bottom: 0 !important; }
  .btn-discord, .lang-link { display: flex; justify-content: center; min-height: 48px; font-size: var(--fs-base); }
  .site-menu__backdrop {
    display: block; position: fixed; inset: var(--nav-h) 0 0 0; z-index: calc(var(--z-nav) - 1);
    background: rgba(29, 34, 40, 0.55);
  }
}

@media (max-width: 380px) {
  .brand__name { font-size: 1.15rem; }
  .nav-toggle__text { display: none; }
}
</style>
