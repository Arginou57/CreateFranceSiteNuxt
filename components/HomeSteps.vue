<!-- Home: "Rejoindre en 3 étapes" teaser. The full guide (launcher, CurseForge, manual IP) lives on /jouer. -->
<template>
  <UiSection
    id="rejoindre"
    :eyebrow="t('home2.steps.eyebrow')"
    :title="t('home2.steps.title')"
    :lead="t('home2.steps.lead')"
  >
    <template #actions>
      <UiButton variant="secondary" :to="localePath('/jouer')">
        {{ t('home2.steps.more') }}
        <template #icon-end>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
        </template>
      </UiButton>
    </template>

    <ol class="steps">
      <li v-for="(step, i) in steps" :key="i" class="step">
        <UiCard as="div" accent>
          <span class="step__num" aria-hidden="true">{{ i + 1 }}</span>
          <h3 class="step__title">{{ step.title }}</h3>
          <p class="step__text">{{ step.text }}</p>
          <UiButton
            v-if="i === 0"
            variant="primary-light"
            href="/launcher/CreateFrance-Launcher-Setup.exe"
            download
          >
            <template #icon>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></svg>
            </template>
            {{ t('hero.launcherBtn') }}
          </UiButton>
          <UiIpChip v-if="i === 2" tone="light" :label="false" />
        </UiCard>
      </li>
    </ol>

    <p class="steps__alt">
      {{ t('home2.steps.curseforge', { n: curseforgeDownloads }) }}
      <a
        href="https://www.curseforge.com/minecraft/modpacks/serveur-create-france-communauty-friends-coop"
        target="_blank"
        rel="noopener"
      >{{ t('home2.steps.curseforgeLink') }}</a>
    </p>
  </UiSection>
</template>

<script setup lang="ts">
const { t, tm, rt } = useI18n()
const localePath = useLocalePath()
const { downloads: curseforgeDownloads } = useCurseForgeStats()

const steps = computed(() =>
  (tm('home2.steps.items') as unknown as { title: unknown; text: unknown }[]).map((s) => ({
    title: rt(s.title as any),
    text: rt(s.text as any),
  })),
)
</script>

<style scoped>
.steps {
  list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-5);
  counter-reset: step;
}
.step { display: flex; }
.step > :deep(.ui-card) { flex: 1; }
.step__num {
  display: inline-flex; align-items: center; justify-content: center;
  width: 44px; height: 44px; border-radius: var(--radius-sm);
  background: var(--c-slate-900); color: var(--c-brass);
  font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-black);
}
.step__title { font-size: var(--fs-lg); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: 0.02em; }
.step__text { color: var(--color-text-muted); line-height: var(--lh-body); flex: 1; }
.steps__alt { margin-top: var(--space-5); color: var(--color-text-muted); }
.steps__alt a { color: var(--color-link); font-weight: var(--fw-semibold); text-underline-offset: 3px; }
.steps__alt a:hover { color: var(--color-link-hover); }

@media (max-width: 959px) {
  .steps { grid-template-columns: 1fr; }
}
</style>
