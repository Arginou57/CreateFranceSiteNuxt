<!--
  Mobile bottom bar (< 768px only): Jouer · IP (copy) · Discord. Fixed, dark slate, height var(--bottombar-h)
  + the iPhone safe area. app.vue pads the page bottom (.app-root) so nothing is hidden behind it.
  Copy logic shared with UiIpChip (composables/useCopyIp.ts).
-->
<template>
  <nav class="bottom-bar surface-dark" :aria-label="t('layout.bottomBar.label')">
    <NuxtLink :to="localePath('jouer')" class="bottom-bar__item bottom-bar__item--play">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.52.85l10.4-6.5a1 1 0 0 0 0-1.7L9.52 4.65A1 1 0 0 0 8 5.5z" /></svg>
      <span>{{ t('layout.bottomBar.play') }}</span>
    </NuxtLink>
    <button type="button" class="bottom-bar__item bottom-bar__item--ip" :class="{ 'is-done': copied }" :aria-label="t('layout.bottomBar.ipAria', { ip })" @click="copy()">
      <svg v-if="!copied" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
      <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
      <span>{{ copied ? t('layout.ip.copied') : t('layout.bottomBar.ip') }}</span>
    </button>
    <a href="https://discord.gg/JW7XQKPpVC" target="_blank" rel="noopener" class="bottom-bar__item bottom-bar__item--discord">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" /></svg>
      <span>{{ t('layout.bottomBar.discord') }}</span>
    </a>
    <span class="sr-only" role="status" aria-live="polite">{{ copied ? t('layout.ip.copied') : failed ? t('layout.ip.failed', { ip }) : '' }}</span>
  </nav>
</template>

<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const { ip, copied, failed, copy } = useCopyIp()
</script>

<style scoped>
.bottom-bar {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: var(--z-bottombar);
  display: none; grid-template-columns: repeat(3, 1fr);
  height: calc(var(--bottombar-h) + env(safe-area-inset-bottom, 0px));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: var(--c-slate-900); border-top: 1px solid var(--c-slate-700);
}
@media (max-width: 767px) {
  .bottom-bar { display: grid; }
}

.bottom-bar__item {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  min-height: var(--tap); padding: var(--space-1) var(--space-2);
  background: transparent; border: 0; border-radius: 0;
  color: var(--c-paper); text-decoration: none;
  font-family: var(--font-heading); font-size: 0.9375rem; font-weight: var(--fw-semibold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); line-height: 1.1;
  -webkit-tap-highlight-color: transparent;
}
.bottom-bar__item + .bottom-bar__item { border-left: 1px solid var(--c-slate-700); }
.bottom-bar__item:hover, .bottom-bar__item:active { background: var(--c-slate-800); color: var(--c-paper); }
.bottom-bar__item:focus-visible { outline: 2px solid var(--c-brass); outline-offset: -4px; border-radius: var(--radius-sm); }

.bottom-bar__item--play { color: var(--c-brass); }
.bottom-bar__item--play:hover { color: var(--c-brass-hover); }
.bottom-bar__item--ip.is-done { color: var(--c-emerald); }
.bottom-bar__item--discord svg { color: var(--c-discord-light); }
/* while a field is being typed in (the virtual keyboard is open), the bar would cover the end of the page or of the
   wiki search results: hide it */
@media (max-width: 767px) {
  body:has(input:focus, textarea:focus, select:focus) .bottom-bar { display: none; }
}
</style>
