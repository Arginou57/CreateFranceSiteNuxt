<!--
  Public monthly goal (server/api/goal.get.ts): percentage of the month's goal, fetched once the page is shown.
  Used on the home (support section, with `showRaised`: also the amount received), on /boutique (with `reserve`)
  and on /communaute. Capped: past the goal the bar stays full and only says "reached" (owner rule).
  Hidden when no goal is set, except with `reserve` (/boutique): the reserved block stays, with a neutral line, so the
  content below never jumps (CLS).
  Theme D: works on the light body (copper bar) and inside a .surface-dark band (brass bar).
-->
<template>
  <!-- reserve: keeps the bar's height while the goal loads (no jump of the content below), then hides if there is no goal -->
  <div v-if="!loaded && reserve" class="goal-bar goal-bar--placeholder" aria-hidden="true" />
  <div v-else-if="goal && goal.goal > 0" class="goal-bar" :class="{ reached: goal.reached }">
    <div class="goal-head">
      <span class="goal-title">{{ goal.reached ? t('goal.reached') : t('goal.title', { goal: eur(goal.goal) }) }}</span>
      <span class="goal-pct">{{ goal.reached ? t('goal.done') : goal.pct + ' %' }}</span>
    </div>
    <div class="goal-track" role="progressbar" :aria-valuenow="goal.pct" aria-valuemin="0" aria-valuemax="100" :aria-label="t('goal.aria')">
      <div class="goal-fill" :style="{ width: Math.min(goal.pct, 100) + '%' }" />
    </div>
    <p v-if="showRaised && !goal.reached && goal.raised != null" class="goal-raised">
      {{ t('hero.fundingRaised', { amount: money(goal.raised) }) }} · {{ t('hero.fundingGoal', { amount: goal.goal }) }}
    </p>
    <p class="goal-text">{{ goal.reached ? t('goal.thanks') : t('goal.text') }}</p>
  </div>
  <div v-else-if="reserve" class="goal-bar goal-bar--none">
    <p class="goal-title">{{ t('shop2.goalSoon') }}</p>
    <p class="goal-text">{{ t('goal.text') }}</p>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ showRaised?: boolean; reserve?: boolean }>(), { showRaised: false, reserve: false })
const { t, locale } = useI18n()
const goal = ref<{ goal: number; pct: number; reached: boolean; raised?: number } | null>(null)
const loaded = ref(false)
const eur = (n: number) => new Intl.NumberFormat(locale.value === 'en' ? 'en-IE' : 'fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
// 43,27 in French, 43.27 in English
const money = (n: number) => n.toFixed(2).replace('.', locale.value === 'en' ? '.' : ',')
onMounted(() => {
  $fetch<any>('/api/goal').then((r) => (goal.value = r)).catch(() => {}).finally(() => (loaded.value = true))
})
</script>

<style scoped>
/* no outer margin: each page places the bar (home: .teaser-goal, shop: .shop-hero__goal / .grades-goal, community: .c-goal) */
.goal-bar {
    width: 100%; max-width: 640px; min-height: 116px; padding: var(--space-4) var(--space-5); text-align: left;
    border-radius: var(--radius-md); background: var(--color-surface); border: 1px solid var(--color-border);
}
.goal-bar--placeholder { visibility: hidden; }
.goal-head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-4); margin-bottom: var(--space-2); }
.goal-title { font-weight: var(--fw-semibold); color: var(--color-text); font-size: var(--fs-base); }
.goal-pct {
    font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); line-height: 1;
    color: var(--color-accent-text); white-space: nowrap; font-variant-numeric: tabular-nums;
}
.goal-track { height: 12px; border-radius: var(--radius-pill); background: var(--color-divider); overflow: hidden; }
.goal-fill { height: 100%; border-radius: var(--radius-pill); background: var(--color-accent); transition: width var(--dur-slow) var(--ease-out); }
.goal-raised { margin-top: var(--space-2); font-size: var(--fs-sm); font-weight: var(--fw-medium); color: var(--color-text); }
.goal-text { margin-top: var(--space-2); font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--color-text-muted); }
.reached .goal-pct { color: var(--color-success); }
.reached .goal-fill { background: var(--color-success); }
</style>
