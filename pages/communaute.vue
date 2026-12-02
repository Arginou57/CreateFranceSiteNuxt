<!--
  /communaute (EN /en/communaute): the community hub, built only from features that already exist on the site:
  live stats (useServerStats, PlayerChart history, CurseForge downloads), vote links, Discord, events (announced on
  Discord, nothing invented), the monthly goal (GoalBar) and a compact gallery (CommunityGallery).
  Texts: i18n community.* (+ shared layout.*, gallery.*, hero.votes*). Anchors: #direct, #voter, #discord, #objectif, #captures.
-->
<template>
  <main class="community">
    <!-- 1. title band -->
    <section class="c-hero surface-dark" aria-labelledby="communaute-titre">
      <GearCanvas side="right" :opacity="0.1" />
      <div class="container c-hero__inner">
        <p class="eyebrow">{{ t('community.hero.eyebrow') }}</p>
        <h1 id="communaute-titre" class="c-hero__title">{{ t('community.hero.title') }}</h1>
        <p class="c-hero__lead">{{ t('community.hero.lead') }}</p>
        <div class="c-hero__actions">
          <UiButton variant="discord" size="lg" :href="DISCORD">
            <template #icon><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path :d="DISCORD_ICON" /></svg></template>
            {{ t('community.hero.discord') }}
          </UiButton>
          <UiButton variant="secondary" size="lg" :href="VOTE_SITES[0].href">
            <template #icon><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v11" /><path d="M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 7A2 2 0 0 1 17.5 21H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h2.8a2 2 0 0 0 1.8-1.1L12 2a3 3 0 0 1 3 3.9Z" /></svg></template>
            {{ t('community.hero.vote') }}
          </UiButton>
        </div>
        <UiStatusPill
          class="c-hero__pill"
          :status="playersOnline === '--' ? 'loading' : 'online'"
          :label="t('layout.status.playersOnline', { n: playersOnline })"
        />
      </div>
    </section>

    <!-- 2. live numbers -->
    <UiSection id="direct" :eyebrow="t('community.stats.eyebrow')" :title="t('community.stats.title')" :lead="t('community.stats.lead')">
      <ul class="c-stats" role="list">
        <UiCard as="li" accent class="c-stat">
          <p class="c-stat__label">{{ t('community.stats.players') }}</p>
          <p class="c-stat__value" aria-live="polite">{{ playersOnline }}</p>
          <UiButton variant="secondary" size="sm" block class="c-stat__btn" aria-haspopup="dialog" :aria-label="t('community.stats.historyAria')" @click="showChart = true">
            <template #icon><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 5-6" /></svg></template>
            {{ t('community.stats.history') }}
          </UiButton>
        </UiCard>
        <UiCard as="li" accent class="c-stat">
          <p class="c-stat__label">{{ t('community.stats.votesTotal') }}</p>
          <p class="c-stat__value">{{ totalVotes }}</p>
          <a class="c-stat__link" href="#voter">{{ t('community.hero.vote') }}</a>
        </UiCard>
        <UiCard as="li" accent class="c-stat">
          <p class="c-stat__label">{{ t('community.stats.votesMonth') }}</p>
          <p class="c-stat__value">{{ votesMonth }}</p>
          <p class="c-stat__sub">{{ t('community.stats.votesToday', { n: votesToday }) }}</p>
        </UiCard>
        <UiCard as="li" accent class="c-stat">
          <p class="c-stat__label">{{ t('community.stats.downloads') }}</p>
          <p class="c-stat__value">{{ downloads }}</p>
          <a class="c-stat__link" :href="CURSEFORGE" target="_blank" rel="noopener">{{ t('community.stats.downloadsLink') }}</a>
        </UiCard>
      </ul>
    </UiSection>

    <!-- 3. vote -->
    <UiSection id="voter" tone="white" :eyebrow="t('community.vote.eyebrow')" :title="t('community.vote.title')" :lead="t('community.vote.lead')">
      <div class="c-vote">
        <div class="c-vote__steps">
          <h3 class="c-h3">{{ t('community.vote.stepsTitle') }}</h3>
          <ol class="c-steps">
            <li v-for="(s, i) in voteSteps" :key="i" class="c-steps__item">
              <span class="c-steps__num" aria-hidden="true">{{ i + 1 }}</span>
              <span>{{ s }}</span>
            </li>
          </ol>
        </div>
        <div class="c-vote__sites">
          <h3 class="c-h3">{{ t('community.vote.sitesTitle') }}</h3>
          <ul class="c-sites" role="list">
            <li v-for="(site, i) in VOTE_SITES" :key="site.href" class="c-site" :class="{ 'c-site--main': i === 0 }">
              <div class="c-site__text">
                <span class="c-site__name">{{ site.name }}</span>
                <span class="c-site__desc">{{ t(`community.vote.sites.${site.key}`) }}</span>
              </div>
              <UiButton :variant="i === 0 ? 'primary-light' : 'secondary'" :href="site.href" :aria-label="t('community.vote.btnAria', { site: site.name })">
                {{ t('community.vote.btn') }}
              </UiButton>
            </li>
          </ul>
          <p class="c-vote__note">{{ t('community.vote.counterNote') }}</p>
        </div>
      </div>
    </UiSection>

    <!-- 4. Discord + events -->
    <UiSection id="discord" tone="dark" :eyebrow="t('community.discord.eyebrow')" :title="t('community.discord.title')" :lead="t('community.discord.lead')">
      <div class="c-discord">
        <div class="c-discord__main">
          <ul class="c-checks" role="list">
            <li v-for="(item, i) in discordItems" :key="i">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
              <span>{{ item }}</span>
            </li>
          </ul>
          <UiButton variant="discord" size="lg" :href="DISCORD">
            <template #icon><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path :d="DISCORD_ICON" /></svg></template>
            {{ t('community.discord.cta') }}
          </UiButton>
        </div>
        <UiCard as="article" accent padding="lg" class="c-events" aria-labelledby="evenements-titre">
          <h3 id="evenements-titre" class="c-h3 c-events__title">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></svg>
            {{ t('community.events.title') }}
          </h3>
          <p>{{ t('community.events.text') }}</p>
          <p class="c-events__note">{{ t('community.events.patron') }}</p>
          <UiButton variant="secondary" :href="DISCORD">{{ t('community.events.cta') }}</UiButton>
        </UiCard>
      </div>
    </UiSection>

    <!-- 5. monthly goal -->
    <UiSection id="objectif" :eyebrow="t('community.goal.eyebrow')" :title="t('community.goal.title')" :lead="t('community.goal.lead')">
      <template #actions>
        <UiButton variant="primary-light" :to="localePath('/boutique')">{{ t('community.goal.cta') }}</UiButton>
      </template>
      <div class="c-goal"><GoalBar /></div>
    </UiSection>

    <!-- 6. screenshots -->
    <UiSection v-if="images.length" id="captures" tone="white" :eyebrow="t('community.gallery.eyebrow')" :title="t('community.gallery.title')" :lead="t('community.gallery.lead')">
      <template #actions>
        <UiButton variant="secondary" :to="localePath('/') + '#galerie'">{{ t('community.gallery.all') }}</UiButton>
      </template>
      <CommunityGallery :limit="6" />
    </UiSection>

    <!-- 7. play -->
    <section class="c-join surface-dark" aria-labelledby="rejoindre-titre">
      <div class="container c-join__inner">
        <div>
          <h2 id="rejoindre-titre" class="c-join__title">{{ t('community.join.title') }}</h2>
          <p class="c-join__lead">{{ t('community.join.lead') }}</p>
        </div>
        <div class="c-join__actions">
          <UiButton variant="primary-dark" size="lg" :to="localePath('/jouer')">{{ t('community.join.cta') }}</UiButton>
          <UiIpChip tone="dark" />
        </div>
      </div>
    </section>

    <PlayerChart v-if="showChart" @close="showChart = false" />
  </main>
</template>

<script setup lang="ts">
const { t, tm, rt, locale } = useI18n()
const localePath = useLocalePath()

const DISCORD = 'https://discord.gg/JW7XQKPpVC'
const CURSEFORGE = 'https://www.curseforge.com/minecraft/modpacks/serveur-create-france-communauty-friends-coop'
const DISCORD_ICON = 'M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z'

// vote pages already used by the site: TopModdedServers (footer badge, old hero card) and the two ranking pages
// whose votes are counted by server/api/server-votes.ts and daily-votes.ts
const VOTE_SITES = [
  { key: 'tms', name: 'TopModdedServers', href: 'https://topmoddedservers.com/serveur/create-france/vote' },
  { key: 'sp', name: 'Serveur-Prive.net', href: 'https://serveur-prive.net/minecraft/serveur-create-france' },
  { key: 'ts', name: 'Top-Serveurs.net', href: 'https://top-serveurs.net/minecraft/serveur-create-france' },
] as const

const { playersOnline, votesToday, votesMonth, totalVotes } = useServerStats()
const { downloads } = useCurseForgeStats()
const { images } = useCurseForgeImages()
const showChart = ref(false)

const list = (key: string) => (tm(key) as unknown as unknown[]).map((s) => rt(s as any))
const voteSteps = computed(() => list('community.vote.steps'))
const discordItems = computed(() => list('community.discord.items'))

useI18nSeo({
  paths: { fr: '/communaute', en: '/en/communaute' },
  title: t('community.seo.title'),
  description: t('community.seo.description'),
})

const SITE = 'https://create-france.com'
useHead({
  script: [{
    key: 'ld-breadcrumb',
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('community.breadcrumb.home'), item: SITE + (locale.value === 'en' ? '/en' : '/') },
        { '@type': 'ListItem', position: 2, name: t('community.breadcrumb.self'), item: SITE + (locale.value === 'en' ? '/en/communaute' : '/communaute') },
      ],
    }),
  }],
})
</script>

<style scoped>
/* 1. title band */
.c-hero { position: relative; overflow: hidden; background: var(--color-dark-bg); color: var(--color-text); padding-block: clamp(48px, 7vw, 96px); }
.c-hero__inner { position: relative; z-index: 1; }
.c-hero__title {
  max-width: 18ch; margin-top: var(--space-2); font-size: var(--fs-3xl); font-weight: var(--fw-black);
  line-height: var(--lh-heading); text-transform: uppercase; letter-spacing: 0.01em; color: var(--color-heading);
}
.c-hero__lead { max-width: 56ch; margin-top: var(--space-4); font-size: var(--fs-md); line-height: var(--lh-body); color: var(--color-text-muted); }
.c-hero__actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-6); }
.c-hero__pill { margin-top: var(--space-5); }

.c-h3 { font-size: var(--fs-lg); text-transform: uppercase; letter-spacing: 0.02em; color: var(--color-heading); }

/* 2. stats */
.c-stats { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-4); }
.c-stat__label {
  font-family: var(--font-heading); font-weight: var(--fw-semibold); font-size: var(--fs-sm);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-text-muted);
}
.c-stat__value {
  font-family: var(--font-heading); font-weight: var(--fw-black); font-size: var(--fs-3xl); line-height: 1;
  color: var(--color-accent); font-variant-numeric: tabular-nums;
}
.c-stat__sub { font-size: var(--fs-sm); color: var(--color-text-muted); }
.c-stat__link {
  display: inline-flex; align-items: center; min-height: var(--tap); align-self: flex-start;
  color: var(--color-link); font-weight: var(--fw-semibold); text-decoration: underline; text-underline-offset: 3px;
}
.c-stat__link:hover { color: var(--color-link-hover); }

/* 3. vote */
.c-vote { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: var(--space-7); align-items: start; }
.c-steps { list-style: none; margin: var(--space-4) 0 0; padding: 0; display: grid; gap: var(--space-4); }
.c-steps__item { display: flex; gap: var(--space-3); align-items: flex-start; line-height: var(--lh-body); }
.c-steps__num {
  flex: none; display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px;
  border-radius: 50%; background: var(--color-accent); color: var(--color-accent-contrast);
  font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-md);
}
.c-sites { list-style: none; margin: var(--space-4) 0 0; padding: 0; display: grid; gap: var(--space-3); }
.c-site {
  display: flex; align-items: center; justify-content: space-between; gap: var(--space-4);
  padding: var(--space-4) var(--space-5); background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md);
}
.c-site--main { background: var(--c-white); border-color: var(--color-accent); border-width: 2px; box-shadow: var(--shadow-card); }
.c-site__text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.c-site__name { font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-lg); color: var(--color-heading); }
.c-site__desc { font-size: var(--fs-sm); color: var(--color-text-muted); }
.c-vote__note { margin-top: var(--space-3); font-size: var(--fs-sm); color: var(--color-text-muted); }

/* 4. Discord + events */
.c-discord { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-7); align-items: start; }
.c-discord__main { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-6); }
.c-checks { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
.c-checks li { display: flex; gap: var(--space-3); align-items: flex-start; font-size: var(--fs-md); line-height: var(--lh-snug); }
.c-checks svg { flex: none; margin-top: 2px; color: var(--color-brass); }
.c-events__title { display: flex; align-items: center; gap: var(--space-2); }
.c-events__title svg { color: var(--color-brass); }
.c-events__note { color: var(--color-text-muted); font-size: var(--fs-sm); }

/* 5. goal: GoalBar restyled from here (the component keeps its own logic) */
.c-goal { max-width: 760px; }
.c-goal :deep(.goal-bar) {
  max-width: none; margin: 0; padding: var(--space-5) var(--space-6);
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-card);
}
.c-goal :deep(.goal-title) { font-family: var(--font-body); font-weight: var(--fw-semibold); font-size: var(--fs-base); color: var(--color-text); }
.c-goal :deep(.goal-pct) { font-family: var(--font-heading); font-weight: var(--fw-black); font-size: var(--fs-xl); color: var(--color-accent-text); }
.c-goal :deep(.goal-track) { height: 12px; border-radius: var(--radius-pill); background: var(--color-surface-muted); }
.c-goal :deep(.goal-fill) { border-radius: var(--radius-pill); background: var(--color-accent); }
.c-goal :deep(.reached .goal-fill), .c-goal :deep(.goal-bar.reached .goal-fill) { background: var(--color-success); }
.c-goal :deep(.goal-bar.reached .goal-pct) { color: var(--color-success); }
.c-goal :deep(.goal-text) { font-size: var(--fs-sm); color: var(--color-text-muted); }

/* 7. play */
.c-join { background: var(--color-dark-bg); color: var(--color-text); padding-block: clamp(40px, 5vw, 64px); }
.c-join__inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-5) var(--space-7); }
.c-join__title { font-size: var(--fs-2xl); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: 0.02em; color: var(--color-heading); }
.c-join__lead { max-width: 52ch; margin-top: var(--space-2); color: var(--color-text-muted); }
.c-join__actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4); }

@media (max-width: 1199px) {
  .c-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 959px) {
  .c-vote, .c-discord { grid-template-columns: minmax(0, 1fr); gap: var(--space-6); }
}
@media (max-width: 767px) {
  .c-hero__actions > * { flex: 1 1 100%; }
  .c-stats { gap: var(--space-3); }
  .c-stat__value { font-size: var(--fs-2xl); }
  .c-site { flex-wrap: wrap; padding: var(--space-4); }
  .c-goal :deep(.goal-bar) { padding: var(--space-4); }
  .c-join__actions { width: 100%; }
  .c-join__actions > * { flex: 1 1 100%; }
}
@media (max-width: 479px) {
  .c-stat :deep(.ui-card__body) { padding: var(--space-4); }
  .c-stat__label { font-size: var(--fs-xs); }
  .c-stat .c-stat__btn { padding-inline: var(--space-2); font-size: var(--fs-sm); white-space: normal; }
}
@media (max-width: 339px) {
  .c-stats { grid-template-columns: minmax(0, 1fr); }
}
</style>
