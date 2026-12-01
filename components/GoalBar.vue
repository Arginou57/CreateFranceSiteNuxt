<template>
  <div v-if="goal && goal.goal > 0" class="goal-bar" :class="{ reached: goal.reached }">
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
// Public monthly goal (server/api/goal.get.ts): only a percentage, fetched once the page is shown
const { t, locale } = useI18n()
const goal = ref<{ goal: number; pct: number; reached: boolean } | null>(null)
const eur = (n: number) => new Intl.NumberFormat(locale.value === 'en' ? 'en-IE' : 'fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
onMounted(() => { $fetch<any>('/api/goal').then((r) => (goal.value = r)).catch(() => {}) })
</script>

<style scoped>
.goal-bar {
    max-width: 640px; margin: 0 auto 2rem; padding: 1rem 1.3rem; border-radius: 14px;
    background: var(--glass); border: 1px solid var(--glass-border); text-align: left;
}
.goal-head { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; margin-bottom: 0.6rem; }
.goal-title { font-weight: 600; color: var(--text-primary); font-size: 0.95rem; }
.goal-pct { font-family: 'Orbitron', sans-serif; font-weight: 700; color: var(--terre-cuite-light); }
.goal-track { height: 12px; border-radius: 8px; background: rgba(255, 255, 255, 0.07); overflow: hidden; }
.goal-fill {
    height: 100%; border-radius: 8px; transition: width 0.8s ease;
    background: linear-gradient(90deg, var(--terre-cuite-dark), var(--terre-cuite), var(--mandarine));
}
.goal-text { margin-top: 0.6rem; font-size: 0.82rem; color: var(--text-secondary); line-height: 1.5; }
.reached .goal-pct { color: var(--sauge); }
.reached .goal-fill { background: linear-gradient(90deg, var(--sauge-dark), var(--sauge)); }
</style>
