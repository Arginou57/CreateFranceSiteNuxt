<!--
  Public monthly goal (server/api/goal.get.ts): percentage of the month's goal, fetched once the page is shown.
  Used on the home (support section, with `showRaised`: also the amount received) and on /boutique.
  Capped: past the goal the bar stays full and only says "reached" (owner rule). Hidden when no goal is set.
-->
<template>
  <div v-if="goal && goal.goal > 0" class="goal-bar" :class="{ reached: goal.reached }">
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
</template>

<script setup lang="ts">
withDefaults(defineProps<{ showRaised?: boolean }>(), { showRaised: false })
const { t, locale } = useI18n()
const goal = ref<{ goal: number; pct: number; reached: boolean; raised?: number } | null>(null)
const eur = (n: number) => new Intl.NumberFormat(locale.value === 'en' ? 'en-IE' : 'fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
// 43,27 in French, 43.27 in English
const money = (n: number) => n.toFixed(2).replace('.', locale.value === 'en' ? '.' : ',')
onMounted(() => { $fetch<any>('/api/goal').then((r) => (goal.value = r)).catch(() => {}) })
</script>

<style scoped>
.goal-bar {
  max-width: 640px; margin: 0 auto var(--space-6); padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-md); background: var(--c-white); color: var(--c-ink);
  border: 1px solid var(--c-sand-300); box-shadow: var(--shadow-card); text-align: left;
}
.goal-head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-4); margin-bottom: var(--space-2); }
.goal-title { font-weight: var(--fw-semibold); color: var(--c-ink); font-size: var(--fs-base); }
.goal-pct {
  font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
  color: var(--c-copper); font-variant-numeric: tabular-nums;
}
.goal-track { height: 12px; border-radius: var(--radius-pill); background: var(--c-paper-200); overflow: hidden; }
.goal-fill { height: 100%; border-radius: var(--radius-pill); background: var(--c-copper); transition: width var(--dur-slow) var(--ease-out); }
.goal-raised { margin-top: var(--space-2); font-size: var(--fs-sm); font-weight: var(--fw-medium); color: var(--c-ink); }
.goal-text { margin-top: var(--space-2); font-size: var(--fs-sm); color: var(--c-ink-muted); line-height: var(--lh-body); }
.reached .goal-pct { color: var(--c-emerald-dark); }
.reached .goal-fill { background: var(--c-emerald-dark); }
</style>
