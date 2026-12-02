<!--
  UiStatusPill: a small status badge with a coloured dot (server online, players count...). Static dot, no pulsing.

  Props
    status   'online' (default, emerald dot) | 'offline' (danger dot) | 'loading' (grey dot) | 'neutral' (brass dot)
    tone     'dark' (default: for the hero / dark bands) | 'light'
    label    text of the pill (or use the default slot)
  Example (live players, composables/useServerStats.ts)
    const { playersOnline } = useServerStats()
    <UiStatusPill :status="playersOnline === '--' ? 'loading' : 'online'"
                  :label="t('layout.status.playersOnline', { n: playersOnline })" />
-->
<template>
  <span class="ui-pill" :class="[`ui-pill--${tone}`, `ui-pill--${status}`]">
    <span class="ui-pill__dot" aria-hidden="true" />
    <span class="ui-pill__text"><slot>{{ label }}</slot></span>
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  status?: 'online' | 'offline' | 'loading' | 'neutral'
  tone?: 'dark' | 'light'
  label?: string
}>(), {
  status: 'online',
  tone: 'dark',
  label: '',
})
</script>

<style scoped>
.ui-pill {
  display: inline-flex; align-items: center; gap: var(--space-2);
  min-height: 32px; padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill);
  font-size: var(--fs-sm); font-weight: var(--fw-medium); line-height: 1.2; border: 1px solid;
}
.ui-pill--dark { background: var(--c-slate-800); border-color: var(--c-slate-700); color: var(--c-paper); --dot-online: var(--c-emerald); }
.ui-pill--light { background: var(--c-white); border-color: var(--c-sand-300); color: var(--c-ink); --dot-online: var(--c-emerald-dark); }

.ui-pill__dot { width: 10px; height: 10px; border-radius: 50%; flex: none; background: var(--c-ink-muted); }
.ui-pill--online .ui-pill__dot { background: var(--dot-online); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dot-online) 28%, transparent); }
.ui-pill--offline .ui-pill__dot { background: var(--c-danger); }
.ui-pill--neutral .ui-pill__dot { background: var(--c-brass); }
.ui-pill--loading .ui-pill__dot { background: var(--c-mist); }
.ui-pill__text { font-variant-numeric: tabular-nums; }
</style>
