<template>
  <!-- reserve: keeps the bar's height while the goal loads (no jump of the content below), then hides if there is no goal -->
  <div v-if="!loaded && reserve" class="goal-bar goal-bar--placeholder" aria-hidden="true" />
  <div v-else-if="goal && goal.goal > 0" class="goal-bar" :class="{ reached: goal.reached }">
    <div class="goal-head">
      <span class="goal-title">{{ goal.reached ? t('goal.reached') : t('goal.title', { goal: eur(goal.goal) }) }}</span>
      <!-- capped: past the goal the bar stays full and only says "reached" (owner rule) -->
      <span class="goal-pct">{{ goal.reached ? t('goal.done') : goal.pct + ' %' }}</span>
    </div>
    <div class="goal-track" role="progressbar" :aria-valuenow="goal.pct" aria-valuemin="0" aria-valuemax="100" :aria-label="t('goal.aria')">
      <div class="goal-fill" :style="{ width: goal.pct + '%' }" />
    </div>
    <p class="goal-text">{{ goal.reached ? t('goal.thanks') : t('goal.text') }}</p>
  </div>
</template>

<script setup lang="ts">
// Public monthly goal (server/api/goal.get.ts): only a percentage, fetched once the page is shown.
// Theme D: works on the light body (copper bar) and inside a .surface-dark band (brass bar).
withDefaults(defineProps<{ reserve?: boolean }>(), { reserve: false })
const { t, locale } = useI18n()
const goal = ref<{ goal: number; pct: number; reached: boolean } | null>(null)
const loaded = ref(false)
const eur = (n: number) => new Intl.NumberFormat(locale.value === 'en' ? 'en-IE' : 'fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
onMounted(() => {
  $fetch<any>('/api/goal').then((r) => (goal.value = r)).catch(() => {}).finally(() => (loaded.value = true))
})
</script>

<style scoped>
.goal-bar {
    width: 100%; max-width: 640px; min-height: 116px; padding: var(--space-4) var(--space-5); text-align: left;
    border-radius: var(--radius-md); background: var(--color-surface); border: 1px solid var(--color-border);
}
.goal-bar--placeholder { visibility: hidden; }
.goal-head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-4); margin-bottom: var(--space-2); }
.goal-title { font-weight: var(--fw-semibold); color: var(--color-text); font-size: var(--fs-base); }
.goal-pct {
    font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); line-height: 1;
    color: var(--color-accent-text); white-space: nowrap;
}
.goal-track { height: 12px; border-radius: var(--radius-pill); background: var(--color-divider); overflow: hidden; }
.goal-fill { height: 100%; border-radius: var(--radius-pill); background: var(--color-accent); transition: width var(--dur-slow) var(--ease-out); }
.goal-text { margin-top: var(--space-2); font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--color-text-muted); }
.reached .goal-pct { color: var(--color-success); }
.reached .goal-fill { background: var(--color-success); }
</style>
