<!--
  Home hero (theme D): dark slate band with the Create locomotive, the page h1, the two ways in (/jouer and the
  launcher download), the IP chip and the live player count; then the white stats band that overlaps the hero
  (players online -> history chart, votes -> vote site, Create 6, 100 % free).
  Everything is server-rendered and visible without JS: the live numbers only replace "--" once fetched.
-->
<template>
  <section class="home-hero surface-dark" aria-labelledby="accueil-titre">
    <div class="container home-hero__grid">
      <div class="home-hero__text">
        <p class="eyebrow home-hero__eyebrow">{{ t('home2.hero.eyebrow') }}</p>
        <h1 id="accueil-titre" class="home-hero__title page-hero__title">{{ t('home2.hero.title') }}</h1>
        <p class="home-hero__lead">{{ t('home2.hero.lead') }}</p>

        <div class="home-hero__ctas">
          <UiButton variant="primary-dark" size="lg" :to="localePath('jouer')">
            {{ t('home2.hero.cta') }}
            <template #icon-end>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
            </template>
          </UiButton>
          <!-- Create France launcher: installs the modpack and connects to the server (served by create-france.com/launcher/) -->
          <UiButton variant="secondary" size="lg" :href="launcherUrl" download>
            <template #icon>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></svg>
            </template>
            {{ t('hero.launcherBtn') }}
          </UiButton>
        </div>
        <p class="home-hero__sub">{{ t('hero.launcherSub') }}</p>

        <div class="home-hero__live">
          <UiIpChip tone="dark" size="lg" />
          <UiStatusPill
            :status="playersOnline === '--' ? 'loading' : 'online'"
            :label="t('layout.status.playersOnline', { n: playersOnline })"
          />
        </div>
      </div>

      <figure class="home-hero__media">
        <!-- 800 / 1280 / 1920px variants: a phone (image under the buttons, not the LCP) no longer gets the 1920px file,
             and only desktops preload it (see useHead below) -->
        <img
          src="/images/fond.webp"
          srcset="/images/fond-800.webp 800w, /images/fond-1280.webp 1280w, /images/fond.webp 1920w"
          sizes="(max-width: 959px) 100vw, 560px"
          :alt="t('home2.hero.imageAlt')"
          width="1920"
          height="1080"
          decoding="async"
        >
      </figure>
    </div>
  </section>

  <!-- stats band: white, pulled up over the bottom of the hero -->
  <div class="home-stats">
    <div class="container">
      <ul class="home-stats__band" :aria-label="t('home2.stats.label')">
        <li class="home-stats__item">
          <button
            ref="chartOpener"
            type="button"
            class="home-stats__cell home-stats__cell--action"
            :aria-label="t('home2.stats.historyAria', { n: playersOnline })"
            aria-haspopup="dialog"
            @click="showPlayerChart = true"
          >
            <span class="home-stats__value"><span class="home-stats__dot" aria-hidden="true" />{{ playersOnline }}</span>
            <span class="home-stats__label">{{ t('hero.playersOnline') }}</span>
            <span class="home-stats__more">{{ t('home2.stats.history') }} <span aria-hidden="true">&rarr;</span></span>
          </button>
        </li>
        <li class="home-stats__item">
          <a
            class="home-stats__cell home-stats__cell--action"
            href="https://topmoddedservers.com/serveur/create-france/vote"
            target="_blank"
            rel="noopener"
            :aria-label="t('home2.stats.voteAria', { n: totalVotes })"
          >
            <span class="home-stats__value">{{ totalVotes }}</span>
            <span class="home-stats__label">{{ t('hero.votesTotal') }}</span>
            <span class="home-stats__detail">{{ t('hero.votesToday', { n: votesToday }) }} · {{ t('hero.votesMonth', { n: votesMonth }) }}</span>
            <span class="home-stats__more">{{ t('home2.stats.vote') }} <span aria-hidden="true">&rarr;</span></span>
          </a>
        </li>
        <li class="home-stats__item">
          <div class="home-stats__cell">
            <span class="home-stats__value">{{ t('home2.stats.versionValue') }}</span>
            <span class="home-stats__label">{{ t('home2.stats.versionLabel') }}</span>
          </div>
        </li>
        <li class="home-stats__item">
          <div class="home-stats__cell">
            <span class="home-stats__value">{{ t('home2.stats.freeValue') }}</span>
            <span class="home-stats__label">{{ t('home2.stats.freeLabel') }}</span>
          </div>
        </li>
      </ul>
    </div>
  </div>

  <LazyPlayerChart v-if="showPlayerChart" @close="closeChart" />
</template>

<script setup lang="ts">
const launcherUrl = useLauncherUrl() // .exe, or the AppImage on Linux
const { t } = useI18n()
const localePath = useLocalePath()
const { playersOnline, votesToday, votesMonth, totalVotes } = useServerStats()

const showPlayerChart = ref(false)
const chartOpener = ref<HTMLButtonElement | null>(null)

function closeChart() {
  showPlayerChart.value = false
  // give the focus back to the button that opened the dialog
  nextTick(() => chartOpener.value?.focus())
}

// on desktop the LCP element is the locomotive: let the browser fetch it with the HTML (same srcset / sizes as the
// <img>). Not on phones, where the image sits under the buttons and the LCP is the text.
useHead({
  link: [{
    key: 'preload-hero',
    rel: 'preload',
    as: 'image',
    href: '/images/fond.webp',
    imagesrcset: '/images/fond-800.webp 800w, /images/fond-1280.webp 1280w, /images/fond.webp 1920w',
    imagesizes: '(max-width: 959px) 100vw, 560px',
    media: '(min-width: 960px)',
    fetchpriority: 'high',
  }],
})
</script>

<style scoped>
/* ---------- hero ---------- */
.home-hero {
  /* room under the content for the stats band that overlaps the bottom of the hero */
  padding-block: var(--hero-pad) calc(var(--hero-pad) + 56px);
  overflow: hidden;
}
.home-hero__grid {
  display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  align-items: center; gap: var(--space-7);
}
.home-hero__text { min-width: 0; }
.home-hero__eyebrow { color: var(--c-brass); margin-bottom: var(--space-3); }
.home-hero__title { color: var(--c-paper); text-wrap: balance; }
.home-hero__lead {
  margin-top: var(--space-4); max-width: 54ch;
  font-size: var(--fs-md); line-height: var(--lh-body); color: var(--c-mist);
}
.home-hero__ctas { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-6); }
.home-hero__sub { margin-top: var(--space-3); font-size: var(--fs-sm); color: var(--c-mist); }
.home-hero__live { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3) var(--space-4); margin-top: var(--space-5); }

.home-hero__media {
  position: relative; margin: 0; border-radius: var(--radius-md); overflow: hidden;
  border: 1px solid var(--c-slate-600); background: var(--c-slate-800); aspect-ratio: 16 / 10;
}
.home-hero__media img { width: 100%; height: 100%; object-fit: cover; object-position: 35% 50%; display: block; }

/* ---------- stats band ---------- */
.home-stats { position: relative; z-index: var(--z-raised); margin-top: -56px; }
.home-stats__band {
  list-style: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
  background: var(--c-white); border: 1px solid var(--c-sand-300); border-radius: var(--radius-md);
  box-shadow: var(--shadow-raised); overflow: hidden;
}
.home-stats__item { min-width: 0; }
.home-stats__item + .home-stats__item { border-left: 1px solid var(--c-paper-200); }
.home-stats__cell {
  display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: 100%; height: 100%;
  padding: var(--space-5); text-align: left; color: var(--c-ink); text-decoration: none;
  background: none; border: 0; font: inherit;
}
.home-stats__cell--action { cursor: pointer; transition: background-color var(--dur-fast) var(--ease-out); }
.home-stats__cell--action:hover { background: var(--c-paper); color: var(--c-ink); }
.home-stats__cell--action:focus-visible { outline: 2px solid var(--c-brass-dark); outline-offset: -4px; }
.home-stats__value {
  display: inline-flex; align-items: center; gap: var(--space-2);
  font-family: var(--font-heading); font-size: var(--fs-xl); font-weight: var(--fw-bold);
  line-height: var(--lh-heading); color: var(--c-copper); font-variant-numeric: tabular-nums;
}
.home-stats__dot {
  width: 10px; height: 10px; border-radius: 50%; background: var(--c-emerald-dark);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--c-emerald-dark) 25%, transparent);
}
.home-stats__label { font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--c-ink); }
.home-stats__detail { font-size: var(--fs-xs); color: var(--c-ink-muted); }
.home-stats__more { margin-top: var(--space-2); font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--c-copper-dark); }
.home-stats__cell--action:hover .home-stats__more { text-decoration: underline; text-underline-offset: 3px; }

/* ---------- responsive ---------- */
@media (max-width: 959px) {
  .home-hero__grid { grid-template-columns: 1fr; gap: var(--space-6); }
  .home-hero__media { aspect-ratio: 16 / 9; }
  .home-stats__band { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .home-stats__item:nth-child(3) { border-left: 0; }
  .home-stats__item:nth-child(n + 3) { border-top: 1px solid var(--c-paper-200); }
}
@media (max-width: 479px) {
  .home-hero__ctas :deep(.ui-btn) { width: 100%; }
  .home-hero__live :deep(.ui-ip) { width: 100%; }
  .home-hero__live :deep(.ui-ip__label) { display: none; }
  .home-stats__cell { padding: var(--space-4); }
  .home-stats__value { font-size: var(--fs-lg); }
}
</style>
