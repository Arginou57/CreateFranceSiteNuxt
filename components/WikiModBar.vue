<template>
  <nav class="wmodbar surface-dark" :class="[`is-${variant}`, { 'is-sticky': sticky }]" :aria-label="t('wiki.mods')">
    <div class="container wmodbar-wrap">
      <!-- every mod at once, nothing hidden (wide screens of the wiki home) -->
      <ul v-if="variant === 'grid'" class="wmodbar-grid">
        <li v-for="m in tree" :key="m.id" :class="{ 'is-base': m.id === 'create' }">
          <NuxtLink
            :to="modLink(m.id)"
            class="wmodbar-tile"
            :class="{ active: m.id === active }"
            :aria-current="m.id === active ? 'true' : undefined"
          >
            <img :src="wikiModLogo(m.id)" alt="" width="44" height="44">
            <span class="wmodbar-txt" :title="m.name">
              <strong>{{ shortName(m) }}</strong>
              <small>
                {{ t('wiki.pageCount', { n: m.count }) }}<template v-if="m.status"><span class="wmodbar-sep"> · </span><em :class="`st-${m.status}`">{{ t(`wiki2.mods.${m.status}`) }}</em></template>
              </small>
            </span>
          </NuxtLink>
        </li>
      </ul>

      <!-- one line « current mod ▾ » that opens the list (phones, and the top of an article) -->
      <div ref="pick" class="wmodbar-pick" @keydown.esc="close(true)" @focusout="onFocusOut">
        <button
          ref="btn"
          type="button"
          class="wmodbar-current"
          :aria-expanded="open ? 'true' : 'false'"
          :aria-controls="panelId"
          @click="open = !open"
        >
          <img v-if="current" :src="wikiModLogo(current.id)" alt="" width="36" height="36">
          <span class="wmodbar-txt">
            <small>{{ t('wiki2.mods.current') }}</small>
            <strong>{{ current?.name || t('wiki2.mods.choose') }}</strong>
          </span>
          <span class="wmodbar-change">{{ t('wiki2.mods.change', { n: tree.length }) }}</span>
          <svg class="wmodbar-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <ul v-if="open" :id="panelId" class="wmodbar-panel">
          <li v-for="m in tree" :key="m.id">
            <NuxtLink
              :to="modLink(m.id)"
              class="wmodbar-item"
              :class="{ active: m.id === active }"
              :aria-current="m.id === active ? 'true' : undefined"
              @click="close(false)"
            >
              <img :src="wikiModLogo(m.id)" alt="" width="32" height="32" loading="lazy">
              <span class="wmodbar-txt">
                <strong>{{ m.name }}</strong>
                <small>
                  {{ t('wiki.pageCount', { n: m.count }) }}<template v-if="m.status"> · <em :class="`st-${m.status}`">{{ t(`wiki2.mods.${m.status}`) }}</em></template>
                </small>
              </span>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
// The mods covered by the wiki, all reachable without scrolling sideways.
//   variant="grid"    (wiki home): a grid of every mod with its logo on wide screens, the « current mod ▾ » picker on phones.
//   variant="compact" (article): the picker only, at every width (the sidebar already lists the mods).
import type { WikiLocale, WikiNavMod } from '~/utils/wiki'

const props = withDefaults(defineProps<{
  lang: WikiLocale
  mods: WikiNavMod[]
  active?: string
  sticky?: boolean
  variant?: 'grid' | 'compact'
}>(), {
  active: undefined,
  sticky: true,
  variant: 'grid',
})
const { t } = useI18n()
const route = useRoute()
const home = computed(() => wikiHomePath(props.lang))
const tree = computed(() => props.mods)
const current = computed(() => tree.value.find((m) => m.id === props.active))
const modLink = (id: string) => ({ path: home.value, query: { mod: id } })
/** every addon starts with « Create »: the grid drops it (« Big Cannons », « Radars ») so the names fit on one line */
const shortName = (m: WikiNavMod) => (m.id === 'create' ? m.name : m.name.replace(/^Create:?\s+/i, ''))

const panelId = useId()
const open = ref(false)
const pick = ref<HTMLElement | null>(null)
const btn = ref<HTMLButtonElement | null>(null)

function close(focusButton: boolean) {
  if (!open.value) return
  open.value = false
  if (focusButton) btn.value?.focus()
}
function onFocusOut(e: FocusEvent) {
  const next = e.relatedTarget as Node | null
  if (next && pick.value?.contains(next)) return
  // a click on a link moves the focus away before the navigation: let it happen first
  setTimeout(() => {
    if (!pick.value?.contains(document.activeElement)) open.value = false
  }, 0)
}
watch(() => route.fullPath, () => { open.value = false })
</script>

<style scoped>
.wmodbar { border-top: 1px solid var(--color-dark-line); border-bottom: 1px solid var(--color-dark-line); }
.wmodbar-wrap { position: relative; padding-top: var(--space-3); padding-bottom: var(--space-3); }

.wmodbar-txt { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
.wmodbar-txt strong {
  font-family: var(--font-heading); font-size: var(--fs-base); font-weight: var(--fw-semibold);
  letter-spacing: 0.02em; color: inherit;
}
.wmodbar-txt small { font-size: var(--fs-xs); color: var(--color-dark-text-muted); }
.wmodbar-txt em { font-style: normal; }
.st-next { color: var(--color-brass); }
.st-out { color: var(--color-dark-text-muted); text-decoration: underline dotted; text-underline-offset: 2px; }

/* ---------------------------------------------------------------- grid (wiki home, wide screens) */
.wmodbar-grid {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: var(--space-2);
}
.wmodbar-grid li { min-width: 0; }
.wmodbar-tile {
  display: flex; align-items: center; gap: var(--space-3); height: 100%; min-height: 60px;
  padding: var(--space-2) var(--space-3) var(--space-2) var(--space-2);
  border-radius: var(--radius-sm); text-decoration: none; color: var(--color-dark-text-muted);
  border: 1px solid var(--color-dark-line);
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out);
}
.wmodbar-tile img { width: 44px; height: 44px; flex: none; }
/* the status goes on its own line in the tiles: its own line, wrapping inside the tile on narrow columns */
.wmodbar-tile em { display: block; }
.wmodbar-tile .wmodbar-sep { display: none; }
.wmodbar-tile:hover { color: var(--color-dark-text); background: var(--color-dark-raised); border-color: var(--color-dark-line-strong); }
.wmodbar-tile.active { color: var(--color-dark-text); background: var(--color-dark-raised); border-color: var(--color-brass); }
.wmodbar-tile.active strong { color: var(--color-brass); }
@media (min-width: 1100px) {
  /* 8 columns, Create spans two: the 15 mods fill exactly two rows (add a column when a mod is added) */
  .wmodbar-grid { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  .wmodbar-grid li.is-base { grid-column: span 2; }
  .wmodbar-tile { gap: var(--space-2); }
  .wmodbar-tile img { width: 38px; height: 38px; }
  .wmodbar-grid li.is-base .wmodbar-tile img { width: 52px; height: 52px; }
  .wmodbar-grid li.is-base strong { font-size: var(--fs-lg); }
}

/* ---------------------------------------------------------------- picker (phones, article) */
.wmodbar-pick { position: relative; }
.wmodbar-current {
  display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: var(--tap);
  padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1); border-radius: var(--radius-sm);
  border: 1px solid var(--color-dark-line-strong); background: var(--color-dark-raised); color: var(--color-dark-text);
  font: inherit; text-align: left; cursor: pointer;
}
.wmodbar-current:hover, .wmodbar-current[aria-expanded="true"] { border-color: var(--color-brass); }
.wmodbar-current img { width: 36px; height: 36px; flex: none; }
.wmodbar-current .wmodbar-txt { flex: 1; }
.wmodbar-current .wmodbar-txt small { order: -1; }
.wmodbar-change { font-size: var(--fs-sm); color: var(--color-dark-text-muted); white-space: nowrap; }
.wmodbar-chev { flex: none; transition: transform var(--dur-fast) var(--ease-out); }
.wmodbar-current[aria-expanded="true"] .wmodbar-chev { transform: rotate(180deg); }

.wmodbar-panel {
  list-style: none; margin: 0; padding: var(--space-2);
  position: absolute; left: 0; right: 0; top: calc(100% + var(--space-2)); z-index: var(--z-floating);
  display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--space-1);
  max-height: min(70vh, 560px); overflow-y: auto; overscroll-behavior: contain;
  background: var(--color-dark-bg); border: 1px solid var(--color-dark-line-strong); border-radius: var(--radius-md);
  box-shadow: 0 16px 40px rgb(0 0 0 / 0.35);
}
.wmodbar-item {
  display: flex; align-items: center; gap: var(--space-3); min-height: var(--tap);
  padding: var(--space-1) var(--space-2); border-radius: var(--radius-sm);
  text-decoration: none; color: var(--color-dark-text-muted); border: 1px solid transparent;
}
.wmodbar-item img { width: 32px; height: 32px; flex: none; }
.wmodbar-item:hover { color: var(--color-dark-text); background: var(--color-dark-raised); }
.wmodbar-item.active { color: var(--color-dark-text); border-color: var(--color-brass); }
.wmodbar-item.active strong { color: var(--color-brass); }

/* grid variant: the grid on wide screens, the picker on phones (sticky there: one line only) */
.is-grid .wmodbar-pick { display: none; }
@media (max-width: 767px) {
  .is-grid .wmodbar-grid { display: none; }
  .is-grid .wmodbar-pick { display: block; }
  .wmodbar.is-grid.is-sticky { position: sticky; top: var(--nav-h); z-index: var(--z-sticky); }
  .wmodbar-wrap { padding-top: var(--space-2); padding-bottom: var(--space-2); }
  .wmodbar-change { display: none; }
  /* stay clear of the bottom bar of phones */
  .wmodbar-panel { max-height: calc(100dvh - var(--nav-h) - var(--bottombar-h, 64px) - 96px); }
}

@media (prefers-reduced-motion: reduce) {
  .wmodbar-tile, .wmodbar-chev { transition: none; }
}
</style>
