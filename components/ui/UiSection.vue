<!--
  UiSection: a full-width page section with its container and an optional header (eyebrow + title + lead).
  The section gets aria-labelledby pointing at its title when there is one.

  Props
    id          anchor id of the section (also used to build the title id). Keep existing anchors (#serveur, #galerie,
                #faq, #grades...) when you rebuild a section: other pages and the in-game links point at them.
    eyebrow     small uppercase label above the title (e.g. "Saison V6")
    title       section title (plain text). For rich titles use the #title slot instead.
    lead        intro paragraph under the title (plain text; use the #lead slot for HTML)
    titleTag    'h1' | 'h2' (default) | 'h3'
    tone        'light' (default: paper background) | 'white' (white band) | 'dark' (slate band, .surface-dark)
    align       'left' (default) | 'center'   (header alignment)
    width       'default' (1200px) | 'narrow' (880px) | 'prose' (70ch)
    spacing     'default' (fluid 48-96px) | 'compact' (32-48px) | 'hero' (var(--hero-pad), 40-80px: the dark title
                band at the top of a page, with titleTag="h1") | 'none'
    as          wrapper tag, default 'section'
  Slots
    title / lead     replace the title / lead text
    actions          buttons/links shown at the right of the header (under it on mobile)
    default          section content (already inside the container)
  Example
    <UiSection id="serveur" eyebrow="Create 6" :title="t('home2.features.title')" :lead="t('home2.features.lead')">
      ...cards...
    </UiSection>
-->
<template>
  <component
    :is="as"
    :id="id"
    class="ui-section"
    :class="[`ui-section--${tone}`, `ui-section--space-${spacing}`, { 'surface-dark': tone === 'dark' }]"
    :aria-labelledby="hasTitle ? titleId : undefined"
  >
    <div class="container" :class="{ 'container--narrow': width === 'narrow' }">
      <header v-if="hasHeader" class="ui-section__head" :class="[`ui-section__head--${align}`, { 'ui-section__head--prose': width === 'prose' }]">
        <div class="ui-section__titles">
          <p v-if="eyebrow" class="eyebrow ui-section__eyebrow">{{ eyebrow }}</p>
          <component :is="titleTag" v-if="hasTitle" :id="titleId" class="ui-section__title">
            <slot name="title">{{ title }}</slot>
          </component>
          <div v-if="lead || $slots.lead" class="ui-section__lead">
            <slot name="lead"><p>{{ lead }}</p></slot>
          </div>
        </div>
        <div v-if="$slots.actions" class="ui-section__actions"><slot name="actions" /></div>
      </header>
      <div :class="{ prose: width === 'prose' }"><slot /></div>
    </div>
  </component>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  id?: string
  eyebrow?: string
  title?: string
  lead?: string
  titleTag?: 'h1' | 'h2' | 'h3'
  tone?: 'light' | 'white' | 'dark'
  align?: 'left' | 'center'
  width?: 'default' | 'narrow' | 'prose'
  spacing?: 'default' | 'compact' | 'hero' | 'none'
  as?: string
}>(), {
  id: undefined,
  eyebrow: undefined,
  title: undefined,
  lead: undefined,
  titleTag: 'h2',
  tone: 'light',
  align: 'left',
  width: 'default',
  spacing: 'default',
  as: 'section',
})

const slots = useSlots()
const uid = useId()
const titleId = computed(() => (props.id ? `${props.id}-titre` : `section-${uid}`))
const hasTitle = computed(() => !!props.title || !!slots.title)
const hasHeader = computed(() => hasTitle.value || !!props.eyebrow || !!props.lead || !!slots.lead || !!slots.actions)
</script>

<style scoped>
.ui-section { position: relative; background: var(--color-bg); color: var(--color-text); }
.ui-section--white { background: var(--c-white); }
.ui-section--space-default { padding-block: var(--section-pad); }
.ui-section--space-compact { padding-block: clamp(32px, 4vw, 48px); }
.ui-section--space-hero { padding-block: var(--hero-pad); }
.ui-section--space-none { padding-block: 0; }

.ui-section__head {
  display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
  gap: var(--space-4) var(--space-6); margin-bottom: var(--space-7);
}
.ui-section__head--center { flex-direction: column; align-items: center; text-align: center; }
.ui-section__head--center .ui-section__lead { margin-inline: auto; }
.ui-section__head--prose { max-width: var(--prose); }
.ui-section__titles { min-width: 0; flex: 1 1 32rem; }
.ui-section__head--center .ui-section__titles { flex: none; }
.ui-section__eyebrow { margin-bottom: var(--space-2); }
.ui-section__title {
  font-family: var(--font-heading); font-size: var(--fs-2xl); font-weight: var(--fw-bold);
  line-height: var(--lh-heading); text-transform: uppercase; letter-spacing: 0.02em; color: var(--color-heading);
}
/* same as the global .page-hero__title (assets/css/main.css): every page h1 looks the same */
h1.ui-section__title { font-size: var(--fs-3xl); font-weight: var(--fw-black); line-height: var(--lh-tight); letter-spacing: 0.01em; }
h3.ui-section__title { font-size: var(--fs-xl); }
.ui-section__lead { max-width: 60ch; margin-top: var(--space-3); color: var(--color-text-muted); font-size: var(--fs-md); line-height: var(--lh-body); }
.ui-section__actions { display: flex; flex-wrap: wrap; gap: var(--space-3); }

@media (max-width: 767px) {
  .ui-section__head { margin-bottom: var(--space-6); }
  .ui-section__lead { font-size: var(--fs-base); }
}
</style>
