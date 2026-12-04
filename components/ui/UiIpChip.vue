<!--
  UiIpChip: the server address play.create-france.com with a "Copier" button (copy + "Copiée !" feedback, announced to
  screen readers). Logic in composables/useCopyIp.ts (shared with MobileBottomBar).

  Props
    tone       'dark' (default: slate chip, for the hero / dark bands) | 'light' (white chip with border, for the body)
    label      boolean, default true: shows the small "IP" label before the address
    size       'md' (default) | 'lg' (hero)
    block      boolean: full width (mobile cards)
  Emits
    copied     after a successful copy (e.g. for analytics)
  i18n keys used: layout.ip.label, layout.ip.copy, layout.ip.copied, layout.ip.copyAria, layout.ip.failed
  Example
    <UiIpChip tone="dark" size="lg" />
-->
<template>
  <div class="ui-ip" :class="[`ui-ip--${tone}`, `ui-ip--${size}`, { 'ui-ip--block': block }]">
    <span v-if="label" class="ui-ip__label">{{ t('layout.ip.label') }}</span>
    <code class="ui-ip__addr" translate="no">{{ ip }}</code>
    <button type="button" class="ui-ip__btn" :class="{ 'is-done': copied }" :aria-label="t('layout.ip.copyAria', { ip })" @click="onCopy">
      <svg v-if="!copied" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
      <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
      <span>{{ copied ? t('layout.ip.copied') : t('layout.ip.copy') }}</span>
    </button>
    <span class="sr-only" role="status" aria-live="polite">{{ copied ? t('layout.ip.copied') : failed ? t('layout.ip.failed', { ip }) : '' }}</span>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  tone?: 'dark' | 'light'
  label?: boolean
  size?: 'md' | 'lg'
  block?: boolean
}>(), {
  tone: 'dark',
  label: true,
  size: 'md',
  block: false,
})

const emit = defineEmits<{ copied: [] }>()
const { t } = useI18n()
const { ip, copied, failed, copy } = useCopyIp()

async function onCopy() {
  await copy()
  if (copied.value) emit('copied')
}
</script>

<style scoped>
.ui-ip {
  display: inline-flex; align-items: center; gap: var(--space-3); max-width: 100%;
  min-height: var(--tap); padding: var(--space-1) var(--space-1) var(--space-1) var(--space-4);
  border-radius: var(--radius-sm); border: 1px solid;
}
.ui-ip--dark { background: var(--c-slate-800); border-color: var(--c-slate-600); color: var(--c-paper); --ip-muted: var(--c-mist); --ip-focus: var(--c-brass); }
.ui-ip--light { background: var(--c-white); border-color: var(--c-sand-300); color: var(--c-ink); --ip-muted: var(--c-ink-muted); --ip-focus: var(--c-brass-dark); }
.ui-ip--block { display: flex; width: 100%; }
.ui-ip--lg { min-height: 52px; gap: var(--space-4); }

.ui-ip__label {
  font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-semibold);
  letter-spacing: var(--tracking-caps); text-transform: uppercase; color: var(--ip-muted);
}
.ui-ip__addr {
  font-family: var(--font-mono); font-size: var(--fs-base); font-weight: 600; letter-spacing: 0.01em;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 auto;
  user-select: all;
}
.ui-ip--lg .ui-ip__addr { font-size: var(--fs-md); }
/* phones: play.create-france.com (22 characters) must stay whole next to the label and the button */
@media (max-width: 479px) {
  .ui-ip__addr, .ui-ip--lg .ui-ip__addr { font-size: var(--fs-sm); letter-spacing: 0; }
}

.ui-ip__btn {
  display: inline-flex; align-items: center; gap: var(--space-2); flex: none;
  min-height: 36px; padding: 0 var(--space-3); border-radius: calc(var(--radius-sm) - 2px); border: 0;
  font-size: var(--fs-sm); font-weight: var(--fw-semibold); cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-out);
}
.ui-ip--lg .ui-ip__btn { min-height: 44px; padding: 0 var(--space-4); }
@media (pointer: coarse), (max-width: 767px) { .ui-ip__btn { min-height: 44px; } }
.ui-ip--dark .ui-ip__btn { background: var(--c-brass); color: var(--c-brass-ink); }
.ui-ip--dark .ui-ip__btn:hover { background: var(--c-brass-hover); }
.ui-ip--light .ui-ip__btn { background: var(--c-copper); color: var(--c-white); }
.ui-ip--light .ui-ip__btn:hover { background: var(--c-copper-dark); }
.ui-ip--dark .ui-ip__btn.is-done { background: var(--c-emerald); color: var(--c-brass-ink); }
.ui-ip--light .ui-ip__btn.is-done { background: var(--c-emerald-dark); color: var(--c-white); }
.ui-ip__btn:focus-visible { outline: 2px solid var(--ip-focus); outline-offset: 2px; }
</style>
