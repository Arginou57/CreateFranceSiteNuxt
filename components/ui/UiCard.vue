<!--
  UiCard: a panel of theme D (white card on the light body, raised slate on dark bands). Plain container: put a
  heading, text, UiButton... inside. For a whole-card link, put one real <a>/<NuxtLink> inside and set `interactive`
  (the hover style), do not wrap block content in a button.

  Props
    as           HTML tag of the card (default 'div'; 'article', 'li', 'section'...)
    tone         'auto' (default: white on light, slate-800 inside .surface-dark) | 'light' (always white)
                 | 'dark' (always slate-800 with on-dark tokens) | 'muted' (paper-200 fill, no shadow)
    padding      'none' | 'sm' (16px) | 'md' (24px, default) | 'lg' (32px)
    interactive  boolean: hover border + lift (respects reduced motion)
    accent       boolean: 3px top bar in the context accent (copper on light, brass on dark)
  Slots
    default      content
    media        optional full-bleed block on top (image), rendered before the padded body
  Example
    <UiCard as="article" interactive accent>
      <template #media><img src="/images/mecene-v3.webp" alt="..." width="400" height="400" loading="lazy"></template>
      <h3>Mécène</h3><p>...</p>
    </UiCard>
-->
<template>
  <component
    :is="as"
    class="ui-card"
    :class="[`ui-card--${tone}`, `ui-card--pad-${padding}`, { 'ui-card--interactive': interactive, 'ui-card--accent': accent, 'surface-dark': tone === 'dark', 'surface-card': tone !== 'dark' && tone !== 'muted' }]"
  >
    <div v-if="$slots.media" class="ui-card__media"><slot name="media" /></div>
    <div class="ui-card__body"><slot /></div>
  </component>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  as?: string
  tone?: 'auto' | 'light' | 'dark' | 'muted'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  interactive?: boolean
  accent?: boolean
}>(), {
  as: 'div',
  tone: 'auto',
  padding: 'md',
  interactive: false,
  accent: false,
})
</script>

<style scoped>
.ui-card {
  position: relative; display: flex; flex-direction: column; min-width: 0;
  background: var(--color-surface); color: var(--color-text);
  border: 1px solid var(--color-border); border-radius: var(--radius-md);
  box-shadow: var(--shadow-card); overflow: hidden;
  transition: border-color var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}
.ui-card--light { background: var(--c-white); border-color: var(--c-sand-300); color: var(--c-ink); }
.ui-card--dark { background: var(--c-slate-800); border-color: var(--c-slate-700); box-shadow: none; }
.ui-card--muted { background: var(--color-surface-muted); border-color: transparent; box-shadow: none; }
/* on dark bands cards never get the light shadow */
:global(.surface-dark) .ui-card--auto { box-shadow: none; }

.ui-card__body { display: flex; flex-direction: column; gap: var(--space-3); flex: 1; }
/* buttons keep their natural width in a card (use <UiButton block> for a full-width one) */
.ui-card__body > .ui-btn:not(.ui-btn--block) { align-self: flex-start; }
.ui-card--pad-none .ui-card__body { padding: 0; }
.ui-card--pad-sm .ui-card__body { padding: var(--space-4); }
.ui-card--pad-md .ui-card__body { padding: var(--space-5); }
.ui-card--pad-lg .ui-card__body { padding: var(--space-6); }

.ui-card__media { line-height: 0; }
.ui-card__media :deep(img) { width: 100%; height: auto; display: block; }

.ui-card--accent { border-top: 3px solid var(--color-accent); }

.ui-card--interactive:hover, .ui-card--interactive:focus-within {
  border-color: var(--color-accent); box-shadow: var(--shadow-raised); transform: translateY(-2px);
}
:global(.surface-dark) .ui-card--interactive:hover { box-shadow: none; }
@media (prefers-reduced-motion: reduce) { .ui-card--interactive:hover, .ui-card--interactive:focus-within { transform: none; } }
</style>
