<template>
  <div class="wrecipe">
    <p class="wrecipe-label">{{ recipe.label }}</p>
    <div class="wrecipe-craft">
      <div class="wrecipe-grid" role="table" :aria-label="t('wiki.recipeAria', { result: recipe.result })">
        <div v-for="(row, i) in cells" :key="i" class="wrecipe-row" role="row">
          <span v-for="(c, j) in row" :key="j" class="wrecipe-slot" :class="{ empty: !c.name, 'has-txt': c.name && !c.icon }" role="cell" :title="c.name || undefined">
            <img v-if="c.icon" :src="c.icon" :alt="c.name || ''" width="64" height="64" loading="lazy" decoding="async">
            <span v-else-if="c.name" class="wrecipe-txt">{{ c.name }}</span>
          </span>
        </div>
      </div>
      <span class="wrecipe-arrow" aria-hidden="true">
        <svg viewBox="0 0 32 24" width="34" height="26"><path d="M2 9h18V3l10 9-10 9v-6H2z" fill="currentColor" /></svg>
      </span>
      <span class="wrecipe-slot wrecipe-out" :title="recipe.result">
        <img v-if="resultIcon" :src="resultIcon" :alt="recipe.result" width="64" height="64" loading="lazy" decoding="async">
        <b v-if="count > 1" class="wrecipe-count" aria-hidden="true">{{ count }}</b>
      </span>
    </div>
    <p class="wrecipe-result">→ {{ recipe.result }}</p>
    <!-- the names in clear text: readable on mobile (no hover) and for screen readers; ingredients with a page are links -->
    <ul class="wrecipe-legend" :aria-label="t('wiki.ingredients')">
      <li v-for="ing in ingredients" :key="ing.name">
        <img v-if="ing.icon" :src="ing.icon" alt="" width="24" height="24" loading="lazy">
        <span class="wrecipe-qty">{{ ing.count }} ×</span>
        <NuxtLink v-if="ing.path" :to="ing.path">{{ ing.name }}</NuxtLink>
        <span v-else>{{ ing.name }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { WikiRecipeView } from '~/utils/wiki'

// built on the server (server/lib/wikiViews.ts → recipeView): icons, ingredient counts and links are ready
const props = defineProps<{ recipe: WikiRecipeView }>()
const { t } = useI18n()
const cells = computed(() => props.recipe.cells)
const resultIcon = computed(() => props.recipe.resultIcon)
const count = computed(() => props.recipe.count)
const ingredients = computed(() => props.recipe.ingredients)
</script>

<style scoped>
/* inside the light "Fiche technique" card. The crafting grid keeps the Minecraft inventory look (players recognise it),
   everything around it follows theme D. */
.wrecipe { margin-top: var(--space-5); padding-top: var(--space-4); border-top: 1px solid var(--color-divider); }
.wrecipe-label {
  font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-semibold); text-transform: uppercase;
  letter-spacing: var(--tracking-caps); color: var(--color-text-muted); margin-bottom: var(--space-3);
}
.wrecipe-craft {
  display: inline-flex; align-items: center; gap: var(--space-3); max-width: 100%; padding: var(--space-3); border-radius: var(--radius-sm);
  background: #c6c6c6; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #555;
}
.wrecipe-grid { display: grid; gap: 0; }
.wrecipe-row { display: flex; }
.wrecipe-slot {
  position: relative; width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; flex: none;
  background: #8b8b8b; box-shadow: inset 2px 2px 0 #373737, inset -2px -2px 0 #fff; margin: 1px;
}
.wrecipe-slot img { width: 42px; height: 42px; }
/* item without an icon: its name in white on a darker slot (5:1), cut after 3 lines (full name in the title) */
.wrecipe-slot.has-txt { background: #6f6f6f; }
.wrecipe-txt {
  font-size: 0.6875rem; line-height: 1.1; color: #fff; text-shadow: 1px 1px 0 #3f3f3f; text-align: center; padding: 2px;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere;
}
.wrecipe-arrow { color: #6f6f6f; display: flex; flex: none; }
.wrecipe-out { width: 64px; height: 64px; }
.wrecipe-out img { width: 52px; height: 52px; }
.wrecipe-count {
  position: absolute; right: 4px; bottom: 1px; font-family: var(--font-heading); font-size: 1.05rem; font-weight: var(--fw-bold); color: #fff;
  text-shadow: 2px 2px 0 #3f3f3f;
}
.wrecipe-result { color: var(--color-heading); font-weight: var(--fw-semibold); font-size: var(--fs-sm); margin-top: var(--space-2); }
.wrecipe-legend { list-style: none; display: grid; gap: var(--space-1); margin-top: var(--space-3); font-size: var(--fs-sm); color: var(--color-text); }
.wrecipe-legend li { display: flex; align-items: center; gap: var(--space-2); min-height: 32px; }
.wrecipe-legend img { width: 24px; height: 24px; flex: none; }
.wrecipe-qty { color: var(--color-text-muted); min-width: 2rem; font-variant-numeric: tabular-nums; }
.wrecipe-legend a { color: var(--color-link); }
.wrecipe-legend a:hover { color: var(--color-link-hover); }
/* the Minecraft greys of .wrecipe-craft / .wrecipe-slot are deliberate (game GUI), kept local on purpose */
@media (pointer: coarse), (max-width: 767px) {
  .wrecipe-legend li { min-height: var(--tap); }
  .wrecipe-legend a { display: inline-flex; align-items: center; min-height: var(--tap); }
}
/* narrow "Fiche technique" card (its own size container, see WikiArticle): smaller slots so the grid never overflows */
@container (max-width: 330px) {
  .wrecipe-craft { gap: var(--space-2); padding: var(--space-2); }
  .wrecipe-slot { width: 44px; height: 44px; }
  .wrecipe-slot img { width: 36px; height: 36px; }
  .wrecipe-out { width: 54px; height: 54px; }
  .wrecipe-arrow svg { width: 26px; }
}
</style>
