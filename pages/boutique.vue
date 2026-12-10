<template>
  <main class="shop-page">
    <!-- header band (dark slate): what the shop is, the monthly goal and the "À la une" picks; compact so the
         products and the tabs show without scrolling (owner 2026-12-10: visitors did not scroll down to the bottom) -->
    <section class="shop-hero surface-dark" aria-labelledby="shop-title">
      <div class="container">
        <div class="shop-hero__top">
          <div class="shop-hero__text">
            <!-- h1 with the keywords of the title tag (boutique, grades, bombes, Super clefs) -->
            <p class="eyebrow">{{ t('shop2.hero.eyebrowSupport') }}</p>
            <h1 id="shop-title" class="shop-hero__title page-hero__title">{{ t('shop2.hero.title') }}</h1>
            <p class="shop-hero__lead">{{ t('shop3.lead') }}</p>
          </div>
          <GoalBar reserve class="shop-hero__goal" />
        </div>

        <!-- three fixed picks (owner 2026-12-10, option B of the mockups: no auto-scrolling carousel): each one opens
             its tab with the pack already chosen -->
        <div class="featured" role="region" :aria-label="t('shop3.featuredTitle')">
          <h2 class="featured__title">{{ t('shop3.featuredTitle') }}</h2>
          <ul class="featured__list">
            <li v-for="f in featured" :key="f.key">
              <a :href="`#${f.tab}`" class="feat" @click.prevent="pick(f)">
                <span v-if="f.badge" class="feat__badge">{{ f.badge }}</span>
                <span class="feat__scene" :class="`feat__scene--${f.key}`" aria-hidden="true">
                  <img :src="f.img" alt="" :width="f.w" :height="f.h" decoding="async">
                </span>
                <span class="feat__text">
                  <span class="feat__kind">{{ f.kind }}</span>
                  <span class="feat__name">{{ f.name }}</span>
                  <span class="feat__desc">{{ f.desc }}</span>
                </span>
                <span class="feat__buy">
                  <span class="feat__price">{{ f.price }}<small v-if="f.period">{{ f.period }}</small></span>
                  <span class="feat__see">{{ t('shop3.see') }} <span aria-hidden="true">→</span></span>
                </span>
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- the store: sticky tabs + the pseudo card + the three families (one shown at a time) -->
    <div class="shop-store">
      <div ref="tabsBar" class="shop-tabs-bar">
        <div class="container shop-tabs-bar__inner">
          <div class="shop-tabs" role="tablist" :aria-label="t('shop3.tabsLabel')">
            <button
              v-for="tb in TABS"
              :id="`shop-tab-${tb.id}`"
              :key="tb.id"
              type="button"
              role="tab"
              class="shop-tab"
              :class="{ on: tab === tb.id }"
              :aria-selected="tab === tb.id"
              :aria-controls="tb.id"
              :tabindex="tab === tb.id ? 0 : -1"
              @click="select(tb.id, true)"
              @keydown="onTabKey"
            >
              <span class="shop-tab__icon" :class="`shop-tab__icon--${tb.id}`" aria-hidden="true"><img :src="tb.img" alt="" width="40" height="40"></span>
              <span class="shop-tab__text">
                <span class="shop-tab__label">{{ t(`shop3.tabs.${tb.id}`) }}</span>
                <span class="shop-tab__from">{{ tb.from }}</span>
              </span>
            </button>
          </div>
          <!-- phones and tablets: the pseudo card is above the tabs' content, this pill keeps it in sight -->
          <button type="button" class="pseudo-pill" :class="{ missing: !pseudoOk }" @click="focusPseudo">
            <span class="pseudo-pill__head" aria-hidden="true">
              <img v-if="pseudoOk && buyer.state === 'found'" :src="`https://mc-heads.net/avatar/${buyer.id}/24`" alt="" width="24" height="24">
              <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
            </span>
            <span v-if="pseudoOk" class="pseudo-pill__text">{{ t('shop3.pillFor') }} <strong>{{ pseudo }}</strong></span>
            <span v-else class="pseudo-pill__text">{{ t('shop3.pillMissing') }}</span>
            <span class="pseudo-pill__edit">{{ pseudoOk ? t('shop2.bombs.editPseudo') : '' }}<span aria-hidden="true">{{ pseudoOk ? '' : '→' }}</span></span>
          </button>
        </div>
      </div>

      <div class="container shop-layout">
        <ShopPseudoCard class="shop-aside" />
        <div ref="panels" class="shop-panels">
          <!-- v-show, not v-if: the three families stay in the HTML (search engines, PayPal buttons already drawn) -->
          <div v-show="tab === 'grades'" id="grades" class="shop-panel" role="tabpanel" aria-labelledby="shop-tab-grades" tabindex="-1">
            <GradesSection />
          </div>
          <div v-show="tab === 'bombes'" id="bombes" class="shop-panel" role="tabpanel" aria-labelledby="shop-tab-bombes" tabindex="-1">
            <BombPacks />
          </div>
          <div v-show="tab === 'superclefs'" id="superclefs" class="shop-panel" role="tabpanel" aria-labelledby="shop-tab-superclefs" tabindex="-1">
            <SuperKeyPacks />
          </div>
        </div>
      </div>
    </div>

    <!-- default width: the title stays aligned with the other sections, only the column below is 880px -->
    <UiSection id="faq" class="shop-faq" tone="white" :eyebrow="t('shop2.faq.eyebrow')" :title="t('shop.faqTitle')">
      <div class="shop-faq__col">
      <div class="faq-list">
        <details v-for="(item, i) in faq" :key="item.q" class="ui-faq" :open="i === 0">
          <summary>{{ item.q }}</summary>
          <div class="ui-faq__body"><p v-html="item.a" /></div>
        </details>
      </div>
      <aside class="parents" :aria-label="t('shop2.faq.parentsLabel')">
        <svg class="parents-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></svg>
        <p v-html="t('shop.parents')" />
      </aside>
      <nav v-if="legalReady" class="shop-legal" :aria-label="t('layout.footer.legalNav')">
        <NuxtLink :to="localePath('cgv')">{{ t('layout.pages.cgv') }}</NuxtLink>
        <NuxtLink :to="localePath('confidentialite')">{{ t('layout.pages.privacy') }}</NuxtLink>
        <NuxtLink :to="localePath('mentions-legales')">{{ t('layout.pages.legal') }}</NuxtLink>
      </nav>
      </div>
    </UiSection>
  </main>
</template>

<script setup lang="ts">
import type { ShopTab } from '~/composables/useShop'

const legalReady = useRuntimeConfig().public.legalComplete
// The shop (owner 2026-12-01): its own URL (shared on Discord, in game, in the launcher). Since 2026-12-10 the three
// families (grades, bomb packs, Super clef packs) are tabs under a sticky bar, with one pseudo card for all of them.
// Links: /boutique#bombes, #superclefs, #grades open that tab; #pseudo goes to the field; ?pseudo=Steve&grade=mecene
// fill it (components/ShopPseudoCard.vue). The home page only shows a teaser; old links to /#grades are sent here.
const { t, tm, rt, locale } = useI18n()
const localePath = useLocalePath()
const { tab, pseudo, buyer, grade, bombPower, bombSize, keySize } = useShopState()
const pseudoOk = computed(() => SHOP_PSEUDO_RE.test(pseudo.value))
const faq = computed(() =>
  (tm('shop.faq') as unknown as { q: unknown; a: unknown }[]).map((f) => ({ q: rt(f.q as any), a: rt(f.a as any) })),
)

// 2,99 in French, 2.99 in English
const money = (p: string) => t('grades.price', { price: locale.value === 'en' ? p : p.replace('.', ',') })
const TABS = computed(() => [
  { id: 'grades' as const, img: '/images/patron-v3-300.webp', from: t('shop3.fromMonth', { price: money('2.99') }) },
  { id: 'bombes' as const, img: '/images/bombes/bombe-grosse-1-64.webp', from: t('shop3.from', { price: money('0.99') }) },
  { id: 'superclefs' as const, img: '/images/superclef/superclef-64.webp', from: t('shop3.from', { price: money('0.99') }) },
])

type Featured = { key: string; tab: ShopTab; img: string; w: number; h: number; kind: string; name: string; desc: string; price: string; period?: string; badge?: string; apply: () => void }
const featured = computed<Featured[]>(() => [
  {
    key: 'patron', tab: 'grades', img: '/images/patron-v3-300.webp', w: 300, h: 450,
    kind: t('shop3.featured.patron.kind'), name: t('shop3.featured.patron.name'), desc: t('shop3.featured.patron.desc'),
    price: money('9.99'), period: t('grades.period'), badge: t('shop3.mostChosen'), // Patron has the most subscribers
    apply: () => { grade.value = 'patron' },
  },
  {
    key: 'keys', tab: 'superclefs', img: '/images/superclef/superclef-160.webp', w: 160, h: 160,
    kind: t('shop3.featured.keys.kind'), name: t('shop3.featured.keys.name'), desc: t('shop3.featured.keys.desc'),
    price: money('2.99'), badge: t('shop3.new'),
    apply: () => { keySize.value = 1 },
  },
  {
    key: 'bombs', tab: 'bombes', img: '/images/bombes/bombe-petite-1-192.webp', w: 192, h: 192,
    kind: t('shop3.featured.bombs.kind'), name: t('shop3.featured.bombs.name'), desc: t('shop3.featured.bombs.desc'),
    price: money('2.99'),
    apply: () => { bombPower.value = 'petite'; bombSize.value = 1 },
  },
])

const panels = ref<HTMLElement | null>(null)
const tabsBar = ref<HTMLElement | null>(null)

/** Shows a family; the address keeps its anchor (shareable), and the page comes back to the top of the panel. */
function select(id: ShopTab, scroll = false) {
  tab.value = id
  if (!import.meta.client) return
  history.replaceState(history.state, '', `${location.pathname}${location.search}#${id}`)
  // only when the visitor is further down than the top of the panels (a tab clicked from the sticky bar)
  if (scroll) nextTick(() => {
    const top = panels.value?.getBoundingClientRect().top ?? 0
    const barBottom = tabsBar.value?.getBoundingClientRect().bottom ?? 0
    if (top < barBottom) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}
function pick(f: Featured) {
  f.apply()
  tab.value = f.tab
  history.replaceState(history.state, '', `${location.pathname}${location.search}#${f.tab}`)
  nextTick(() => document.getElementById(f.tab)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

// arrow keys, Home and End move between the tabs (WAI-ARIA tabs pattern, automatic activation)
function onTabKey(e: KeyboardEvent) {
  const i = SHOP_TABS.indexOf(tab.value)
  const keys: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: SHOP_TABS.length - 1 }
  const next = keys[e.key]
  if (next === undefined) return
  e.preventDefault()
  select(SHOP_TABS[(next + SHOP_TABS.length) % SHOP_TABS.length])
  nextTick(() => document.getElementById(`shop-tab-${tab.value}`)?.focus())
}

/** #bombes / #superclefs / #grades open that tab (home, Discord, in game); #pseudo goes to the field. */
function openHash(smooth: boolean) {
  const h = decodeURIComponent(location.hash.slice(1))
  if ((SHOP_TABS as string[]).includes(h)) {
    tab.value = h as ShopTab
    nextTick(() => requestAnimationFrame(() => document.getElementById(h)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })))
  } else if (h === 'pseudo') nextTick(focusPseudo)
}
const onHashChange = () => openHash(true)

// height of the sticky tab bar, for the anchors (scroll-margin-top) and the sticky pseudo card under it
let ro: ResizeObserver | null = null
onMounted(() => {
  openHash(false)
  window.addEventListener('hashchange', onHashChange)
  if (tabsBar.value && 'ResizeObserver' in window) {
    ro = new ResizeObserver(() => document.documentElement.style.setProperty('--shop-tabs-h', `${tabsBar.value!.offsetHeight}px`))
    ro.observe(tabsBar.value)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', onHashChange)
  ro?.disconnect()
  document.documentElement.style.removeProperty('--shop-tabs-h')
})

useI18nSeo({
  paths: { fr: '/boutique', en: '/en/boutique' },
  title: t('shop2.seo.title'),
  description: t('shop2.seo.description'),
})

// the same questions as the FAQ on the page, for Google (in the page language), + the breadcrumb
const SITE = 'https://create-france.com'
useHead({
  script: [{
    key: 'ld-shop-faq',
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
  }, {
    key: 'ld-breadcrumb',
    type: 'application/ld+json',
    innerHTML: computed(() => JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('community.breadcrumb.home'), item: SITE + (locale.value === 'en' ? '/en' : '/') },
        { '@type': 'ListItem', position: 2, name: t('nav.shop'), item: SITE + (locale.value === 'en' ? '/en/boutique' : '/boutique') },
      ],
    })),
  }],
})
</script>

<style scoped>
/* ---------- header band ---------- */
.shop-hero { border-bottom: 1px solid var(--c-slate-700); padding-block: var(--space-7) var(--space-6); }
.shop-hero__top { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-5) var(--space-7); }
.shop-hero__text { flex: 1 1 520px; min-width: 0; }
.shop-hero__title { margin-top: var(--space-2); color: var(--color-heading); }
.shop-hero__lead { max-width: 60ch; margin-top: var(--space-3); font-size: var(--fs-md); line-height: var(--lh-body); color: var(--color-text-muted); }
.shop-hero__goal { flex: 0 1 400px; }

/* ---------- "À la une" ---------- */
.featured { margin-top: var(--space-6); }
.featured__title {
  margin: 0 0 var(--space-3); font-family: var(--font-heading); font-size: var(--fs-md); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--c-brass);
}
.featured__list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); }
.feat {
  position: relative; display: flex; align-items: center; gap: var(--space-4); height: 100%; padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md); background: var(--c-slate-800); border: 1px solid var(--c-slate-600);
  color: var(--c-paper); text-decoration: none;
  transition: border-color var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out);
}
.feat:hover { border-color: var(--c-brass); color: var(--c-paper); transform: translateY(-2px); }
.feat:focus-visible { outline: 3px solid var(--c-brass); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .feat:hover { transform: none; } }
.feat__badge {
  position: absolute; top: -10px; left: var(--space-4); padding: 2px var(--space-2); border-radius: var(--radius-pill);
  background: var(--c-brass); color: var(--c-brass-ink);
  font-size: var(--fs-xs); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.feat__scene {
  flex: none; width: 76px; height: 88px; display: grid; place-items: center; overflow: hidden;
  border-radius: var(--radius-sm); background: var(--c-slate-900);
}
.feat__scene img { width: 64px; height: 64px; object-fit: contain; image-rendering: pixelated; }
.feat__scene--patron { align-items: end; }
.feat__scene--patron img { width: auto; height: 84px; image-rendering: auto; }
.feat__scene--keys { background: radial-gradient(circle at 50% 55%, rgba(199, 125, 255, 0.32) 0, transparent 65%), var(--c-slate-900); }
.feat__text { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
.feat__kind { font-size: var(--fs-xs); color: var(--c-mist); text-transform: uppercase; letter-spacing: var(--tracking-caps); }
.feat__name { font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); line-height: 1.1; }
.feat__desc { font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--c-mist); }
.feat__buy { display: flex; flex-direction: column; align-items: flex-end; gap: var(--space-1); flex: none; }
.feat__price { font-family: var(--font-heading); font-size: var(--fs-xl); font-weight: var(--fw-black); line-height: 1; white-space: nowrap; }
.feat__price small { font-family: var(--font-body); font-size: var(--fs-xs); font-weight: var(--fw-regular); color: var(--c-mist); margin-left: 2px; }
.feat__see { font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--c-brass); white-space: nowrap; }

/* ---------- sticky tabs ---------- */
.shop-tabs-bar {
  position: sticky; top: var(--nav-h); z-index: var(--z-sticky);
  background: var(--c-slate-800); border-bottom: 1px solid var(--c-slate-700); box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12);
}
.shop-tabs-bar__inner { display: flex; flex-direction: column; gap: var(--space-2); padding-block: var(--space-3); }
.shop-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
.shop-tab {
  display: flex; align-items: center; gap: var(--space-3); min-height: 64px; padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md); text-align: left; font: inherit; cursor: pointer;
  background: var(--c-slate-900); border: 1px solid var(--c-slate-600); color: var(--c-paper);
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}
.shop-tab:hover:not(.on) { border-color: var(--c-brass); }
.shop-tab.on { background: var(--c-brass); border-color: var(--c-brass); color: var(--c-brass-ink); }
.shop-tab:focus-visible { outline: 3px solid var(--c-paper); outline-offset: 2px; }
.shop-tab__icon { flex: none; width: 40px; height: 40px; display: grid; place-items: center; overflow: hidden; border-radius: var(--radius-sm); }
.shop-tab__icon img { width: 36px; height: 36px; object-fit: contain; image-rendering: pixelated; }
/* the Patron portrait, cropped on the head */
.shop-tab__icon--grades img { width: 40px; height: 40px; object-fit: cover; object-position: 50% 6%; image-rendering: auto; }
.shop-tab__text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.shop-tab__label { font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); line-height: 1; text-transform: uppercase; letter-spacing: 0.03em; }
.shop-tab__from { font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--c-mist); }
.shop-tab.on .shop-tab__from { color: var(--c-brass-ink); }

.pseudo-pill {
  display: none; align-items: center; gap: var(--space-2); min-height: 40px; padding: 0 var(--space-3);
  border-radius: var(--radius-sm); font: inherit; font-size: var(--fs-sm); text-align: left; cursor: pointer;
  background: var(--c-slate-900); border: 1px solid var(--c-slate-600); color: var(--c-paper);
}
.pseudo-pill__head { flex: none; width: 24px; height: 24px; display: grid; place-items: center; color: var(--c-emerald); }
.pseudo-pill__head img { border-radius: 3px; image-rendering: pixelated; }
.pseudo-pill.missing .pseudo-pill__head { color: var(--c-brass); }
.pseudo-pill__text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pseudo-pill__edit { flex: none; font-weight: var(--fw-semibold); color: var(--c-brass); }

/* ---------- layout: the families + the sticky pseudo card on the right ---------- */
.shop-store { background: var(--c-paper); }
.shop-layout {
  display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: var(--space-7); align-items: start;
  padding-block: var(--space-7) var(--section-pad);
}
.shop-aside { grid-column: 2; grid-row: 1; position: sticky; top: calc(var(--nav-h) + var(--shop-tabs-h, 89px) + var(--space-4)); }
.shop-panels { grid-column: 1; grid-row: 1; min-width: 0; }
.shop-panel { scroll-margin-top: var(--shop-tabs-h, 89px); /* html already pads the nav (main.css scroll-padding-top) */ }
.shop-panel:focus { outline: none; }

/* below 1280 px the families need the whole width: the pseudo card goes above them, the pill keeps it in sight */
@media (max-width: 1279px) {
  .shop-layout { grid-template-columns: minmax(0, 1fr); gap: var(--space-6); }
  .shop-aside { grid-column: 1; position: static; max-width: 560px; }
  .shop-panels { grid-row: 2; }
  .pseudo-pill { display: flex; }
}
@media (max-width: 959px) {
  .featured__list { grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
}
@media (max-width: 767px) {
  .shop-hero { padding-block: var(--space-5) var(--space-5); }
  .shop-hero__lead { font-size: var(--fs-base); }
  .shop-hero__goal { flex-basis: 100%; }
  .featured { margin-top: var(--space-5); }
  /* phones: the picks become one row that scrolls sideways, the next card peeking (nothing moves by itself) */
  .featured__list {
    display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: var(--space-3);
    margin-inline: calc(-1 * var(--gutter)); padding: var(--space-3) var(--gutter) var(--space-2);
    scrollbar-width: thin;
  }
  .featured__list > li { flex: 0 0 84%; scroll-snap-align: start; }
  .featured__title { margin-bottom: 0; }
  .feat { gap: var(--space-3); padding: var(--space-3); }
  .feat__scene { width: 60px; height: 72px; }
  .feat__scene img { width: 52px; height: 52px; }
  .feat__scene--patron img { height: 70px; }
  .feat__name { font-size: var(--fs-md); }

  .shop-tabs-bar__inner { padding-block: var(--space-2); }
  .shop-tabs { gap: var(--space-2); }
  .shop-tab { flex-direction: column; justify-content: center; gap: 2px; min-height: 56px; padding: var(--space-1); text-align: center; }
  .shop-tab__icon { width: 24px; height: 24px; }
  .shop-tab__icon img, .shop-tab__icon--grades img { width: 24px; height: 24px; }
  .shop-tab__text { align-items: center; }
  .shop-tab__label { font-size: var(--fs-sm); }
  .shop-tab__from { display: none; }
  .shop-layout { padding-top: var(--space-5); }
}

/* ---------- FAQ (accordion: global .ui-faq) ---------- */
.shop-faq__col { max-width: var(--container-narrow); }
.faq-list { display: flex; flex-direction: column; gap: var(--space-3); }
.parents :deep(a) { color: var(--color-link); font-weight: var(--fw-medium); }
.parents :deep(a:hover) { color: var(--color-link-hover); }
.parents :deep(strong) { color: var(--color-text); font-weight: var(--fw-bold); }
.parents {
  display: flex; gap: var(--space-4); align-items: flex-start; margin-top: var(--space-6); padding: var(--space-5);
  border-radius: var(--radius-md); background: var(--c-white); border: 1px solid var(--color-border); border-left: 4px solid var(--c-brass);
}
.parents-icon { flex: none; color: var(--c-brass-dark); margin-top: 2px; }
.parents p { margin: 0; font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text); }
.shop-legal { display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 0 var(--space-5); margin-top: var(--space-5); }
.shop-legal a { display: inline-flex; align-items: center; min-height: var(--tap); font-size: var(--fs-sm); color: var(--color-link); }
.shop-legal a:hover { color: var(--color-link-hover); }
@media (max-width: 767px) {
  .parents { padding: var(--space-4); gap: var(--space-3); }
}
</style>

<style>
/* ---------- the three families (GradesSection, BombPacks, SuperKeyPacks): shared header, steps and notes ---------- */
.shop-family { display: flex; flex-direction: column; gap: var(--space-5); }
.shop-family__head { display: flex; flex-direction: column; gap: var(--space-2); }
.shop-family__title {
  margin: 0; font-family: var(--font-heading); font-size: var(--fs-2xl); font-weight: var(--fw-black);
  line-height: var(--lh-tight); text-transform: uppercase; letter-spacing: 0.01em; color: var(--color-heading);
}
.shop-family__lead { max-width: 70ch; margin: 0; font-size: var(--fs-md); line-height: var(--lh-body); color: var(--color-text-muted); }
.shop-step {
  display: flex; align-items: center; gap: var(--space-2); margin: var(--space-2) 0 calc(-1 * var(--space-2));
  font-family: var(--font-heading); font-size: var(--fs-md); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-heading);
}
.shop-sub-title {
  margin: var(--space-5) 0 calc(-1 * var(--space-2)); font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-heading);
  scroll-margin-top: var(--shop-tabs-h, 89px); /* html already pads the nav (main.css scroll-padding-top) */
}
.shop-family__note { max-width: var(--prose); margin: 0; font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted); }
@media (max-width: 767px) {
  .shop-family { gap: var(--space-4); }
  .shop-family__lead { font-size: var(--fs-base); }
}
</style>
