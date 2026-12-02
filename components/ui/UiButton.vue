<!--
  UiButton: the one button / call-to-action of theme D. Renders a NuxtLink (`to`), an <a> (`href`) or a <button>.

  Props
    variant   'primary-dark'  brass on dark bands (text #1D2228)            -> main CTA in hero / dark strips
              'primary-light' copper on light (white text)                  -> main CTA on the light body
              'primary'       context-aware: brass inside .surface-dark, copper elsewhere (default)
              'secondary'     outlined, current text colour (works on dark and light)
              'ghost'         no border, link colour (tertiary actions)
              'discord'       Discord blue #5865F2, white text
    size      'sm' | 'md' (default) | 'lg'          (md/lg >= 44px high; sm is 36px, 44px on touch screens)
    to        string | route object  -> NuxtLink. Pass a localised path: :to="localePath('jouer')"
    href      string                 -> <a>. External (http...) links open in a new tab with rel="noopener"
    external  boolean                -> force new tab / no new tab for href (default: auto, true when href starts with http)
    download  boolean | string       -> <a download> (e.g. the launcher .exe)
    type      'button' (default) | 'submit' | 'reset'   (only for <button>)
    disabled  boolean                (button: disabled attr; links: aria-disabled + not clickable)
    block     boolean                full width
    loading   boolean                shows a spinner-free busy state (aria-busy) and disables
  Slots
    default   label
    icon      leading icon (an inline <svg>, aria-hidden is added by the wrapper)
    icon-end  trailing icon (e.g. an arrow)
  Example
    <UiButton variant="primary-dark" size="lg" :to="localePath('jouer')">{{ t('home2.hero.cta') }}</UiButton>
    <UiButton variant="discord" href="https://discord.gg/JW7XQKPpVC"><template #icon><svg .../></template>Discord</UiButton>
-->
<template>
  <component
    :is="tag"
    v-bind="attrs"
    class="ui-btn"
    :class="[`ui-btn--${variant}`, `ui-btn--${size}`, { 'ui-btn--block': block, 'is-disabled': disabled || loading }]"
    @click="onClick"
  >
    <span v-if="$slots.icon" class="ui-btn__icon" aria-hidden="true"><slot name="icon" /></span>
    <span class="ui-btn__label"><slot /></span>
    <span v-if="$slots['icon-end']" class="ui-btn__icon" aria-hidden="true"><slot name="icon-end" /></span>
  </component>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

const props = withDefaults(defineProps<{
  variant?: 'primary' | 'primary-dark' | 'primary-light' | 'secondary' | 'ghost' | 'discord'
  size?: 'sm' | 'md' | 'lg'
  to?: RouteLocationRaw
  href?: string
  external?: boolean
  download?: boolean | string
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  block?: boolean
  loading?: boolean
}>(), {
  variant: 'primary',
  size: 'md',
  to: undefined,
  href: undefined,
  external: undefined,
  download: undefined,
  type: 'button',
  disabled: false,
  block: false,
  loading: false,
})

const emit = defineEmits<{ click: [event: MouseEvent] }>()

const NuxtLinkComp = resolveComponent('NuxtLink')

const isExternal = computed(() => props.external ?? (!!props.href && /^https?:\/\//.test(props.href)))

const tag = computed(() => {
  if (props.to !== undefined) return NuxtLinkComp
  if (props.href !== undefined) return 'a'
  return 'button'
})

const attrs = computed(() => {
  const inactive = props.disabled || props.loading
  if (props.to !== undefined) {
    return { to: props.to, 'aria-disabled': inactive || undefined, tabindex: inactive ? -1 : undefined }
  }
  if (props.href !== undefined) {
    return {
      href: inactive ? undefined : props.href,
      target: isExternal.value ? '_blank' : undefined,
      rel: isExternal.value ? 'noopener' : undefined,
      download: props.download === true ? '' : props.download || undefined,
      'aria-disabled': inactive || undefined,
      role: inactive ? 'link' : undefined,
    }
  }
  return { type: props.type, disabled: inactive, 'aria-busy': props.loading || undefined }
})

function onClick(e: MouseEvent) {
  if (props.disabled || props.loading) {
    e.preventDefault()
    return
  }
  emit('click', e)
}
</script>

<style scoped>
.ui-btn {
  --btn-bg: transparent;
  --btn-bg-hover: transparent;
  --btn-fg: var(--color-text);
  --btn-border: transparent;
  --btn-border-hover: transparent;
  display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
  min-height: var(--tap); padding: 0 var(--space-5);
  border: 1px solid var(--btn-border); border-radius: var(--radius-sm);
  background: var(--btn-bg); color: var(--btn-fg);
  font-family: var(--font-body); font-size: var(--fs-base); font-weight: var(--fw-semibold); line-height: 1.2;
  text-decoration: none; text-align: center; white-space: nowrap; cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out);
  -webkit-tap-highlight-color: transparent;
}
.ui-btn:hover { background: var(--btn-bg-hover); border-color: var(--btn-border-hover); color: var(--btn-fg); }
.ui-btn:active { transform: translateY(1px); }
.ui-btn:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 3px; }

.ui-btn__icon { display: inline-flex; flex: none; }
.ui-btn__icon :deep(svg) { width: 1.15em; height: 1.15em; }
.ui-btn__label { min-width: 0; }

/* sizes */
.ui-btn--sm { min-height: 36px; padding: 0 var(--space-4); font-size: var(--fs-sm); }
.ui-btn--lg { min-height: 52px; padding: 0 var(--space-6); font-size: var(--fs-md); }
@media (pointer: coarse), (max-width: 767px) { .ui-btn--sm { min-height: var(--tap); } }
.ui-btn--block { display: flex; width: 100%; }

/* variants */
.ui-btn--primary { --btn-bg: var(--color-cta); --btn-bg-hover: var(--color-cta-hover); --btn-fg: var(--color-cta-text); }
.ui-btn--primary-dark { --btn-bg: var(--c-brass); --btn-bg-hover: var(--c-brass-hover); --btn-fg: var(--c-brass-ink); }
.ui-btn--primary-light { --btn-bg: var(--c-copper); --btn-bg-hover: var(--c-copper-dark); --btn-fg: var(--c-white); }
.ui-btn--secondary {
  --btn-fg: var(--color-text); --btn-border: var(--color-text-muted); --btn-border-hover: var(--color-text);
  --btn-bg-hover: color-mix(in srgb, var(--color-text) 8%, transparent);
}
.ui-btn--ghost {
  --btn-fg: var(--color-link); padding-inline: var(--space-3);
  --btn-bg-hover: color-mix(in srgb, var(--color-text) 6%, transparent);
}
.ui-btn--discord { --btn-bg: var(--c-discord); --btn-bg-hover: var(--c-discord-hover); --btn-fg: var(--c-white); }

/* disabled */
.ui-btn.is-disabled { opacity: 0.55; cursor: not-allowed; pointer-events: none; }
.ui-btn[aria-busy='true'] { cursor: progress; }
</style>
