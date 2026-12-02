<!-- Home: dark strip that presents the resource bombs; buying happens on /boutique (#bombes, components/BombPacks.vue). -->
<template>
  <UiSection
    id="bombes-accueil"
    tone="dark"
    :eyebrow="t('home2.bombs.eyebrow')"
    :title="t('bombs.title')"
    :lead="t('home2.bombs.lead')"
  >
    <template #actions>
      <UiButton variant="primary-dark" :to="`${localePath('/boutique')}#bombes`">
        {{ t('home2.bombs.cta') }}
        <template #icon-end>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
        </template>
      </UiButton>
    </template>

    <ul class="bombs-powers">
      <li v-for="p in POWERS" :key="p" class="bomb">
        <img :src="`/images/bombes/bombe-${p}-1-192.webp`" :alt="t('home2.bombs.alt', { power: t(`bombs.powers.${p}`) })" width="192" height="192" class="bomb__img" loading="lazy" decoding="async">
        <div class="bomb__body">
          <h3 class="bomb__name">{{ t(`bombs.powers.${p}`) }}</h3>
          <p class="bomb__hint">{{ t(`bombs.powerHint.${p}`) }}</p>
        </div>
      </li>
    </ul>

    <p class="bombs-kinds-title">{{ t('bombs.kindsTitle') }}</p>
    <ul class="bombs-kinds">
      <li v-for="k in kinds" :key="k.title" class="kind">
        <span class="kind__icon" aria-hidden="true">{{ k.icon }}</span>{{ k.title }}
      </li>
    </ul>
  </UiSection>
</template>

<script setup lang="ts">
const { t, tm, rt } = useI18n()
const localePath = useLocalePath()
const POWERS = ['petite', 'moyenne', 'grosse'] as const
const kinds = computed(() =>
  (tm('bombs.kinds') as unknown as { icon: unknown; title: unknown }[]).map((k) => ({ icon: rt(k.icon as any), title: rt(k.title as any) })),
)
</script>

<style scoped>
.bombs-powers { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-5); }
.bomb {
  display: flex; align-items: center; gap: var(--space-4);
  padding: var(--space-4); border-radius: var(--radius-md);
  background: var(--c-slate-800); border: 1px solid var(--c-slate-700);
}
.bomb__img { width: 96px; height: 96px; flex: none; object-fit: contain; }
.bomb__body { min-width: 0; }
.bomb__name {
  font-size: var(--fs-lg); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: 0.02em; color: var(--c-brass);
}
.bomb__hint { margin-top: var(--space-1); font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--c-mist); }

.bombs-kinds-title { margin-top: var(--space-6); font-weight: var(--fw-semibold); color: var(--c-paper); }
.bombs-kinds { list-style: none; display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-3); margin-top: var(--space-3); }
.kind {
  display: inline-flex; align-items: center; gap: var(--space-2); min-height: 40px;
  padding: var(--space-1) var(--space-4); border-radius: var(--radius-pill);
  background: var(--c-slate-800); border: 1px solid var(--c-slate-600);
  font-size: var(--fs-sm); font-weight: var(--fw-medium); color: var(--c-paper);
}
.kind__icon { font-size: 1.1em; line-height: 1; }

@media (max-width: 959px) {
  .bombs-powers { grid-template-columns: 1fr; }
}
@media (max-width: 479px) {
  .bomb__img { width: 72px; height: 72px; }
}
</style>
