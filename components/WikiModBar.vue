<template>
  <nav class="wmodbar surface-dark" :class="{ 'is-sticky': sticky }" :aria-label="t('wiki.mods')">
    <div class="wmodbar-wrap container">
      <button
        v-show="canPrev"
        type="button"
        class="wmodbar-arrow prev"
        :aria-label="t('wiki2.mods.prev')"
        :title="t('wiki2.mods.prev')"
        @click="scrollBy(-1)"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <ul ref="track" class="wmodbar-track" @scroll.passive="update">
        <li v-for="m in tree" :key="m.id">
          <NuxtLink
            :to="{ path: home, query: { mod: m.id } }"
            class="wmodbar-tab"
            :class="{ active: m.id === active }"
            :aria-current="m.id === active ? 'true' : undefined"
          >
            <img :src="wikiItemIcon(m.icon)!" alt="" width="32" height="32">
            <span class="wmodbar-txt">
              <strong>{{ m.name }}</strong>
              <small>{{ t('wiki.pageCount', { n: m.count }) }}</small>
            </span>
          </NuxtLink>
        </li>
      </ul>
      <button
        v-show="canNext"
        type="button"
        class="wmodbar-arrow next"
        :aria-label="t('wiki2.mods.next')"
        :title="t('wiki2.mods.next')"
        @click="scrollBy(1)"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
// Tabs of the mods covered by the wiki: one dark row that scrolls sideways (13 mods), with arrow buttons on wide
// screens. Sticky under the site header on the wiki home; static (part of the dark top bar) on an article.
import type { WikiLocale, WikiNavMod } from '~/utils/wiki'

const props = withDefaults(defineProps<{ lang: WikiLocale; mods: WikiNavMod[]; active?: string; sticky?: boolean }>(), {
  active: undefined,
  sticky: true,
})
const { t } = useI18n()
const home = computed(() => wikiHomePath(props.lang))
const tree = computed(() => props.mods)

const track = ref<HTMLElement | null>(null)
const canPrev = ref(false)
const canNext = ref(false)

function update() {
  const el = track.value
  if (!el) return
  canPrev.value = el.scrollLeft > 4
  canNext.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
}

function scrollBy(dir: 1 | -1) {
  const el = track.value
  if (!el) return
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' })
}

/** bring the active tab into view inside the row, without scrolling the page */
function revealActive() {
  const el = track.value
  const tab = el?.querySelector<HTMLElement>('.wmodbar-tab.active')
  if (!el || !tab) return
  const li = tab.parentElement as HTMLElement
  const left = li.offsetLeft - el.offsetLeft
  if (left < el.scrollLeft || left + li.offsetWidth > el.scrollLeft + el.clientWidth) {
    el.scrollLeft = Math.max(0, left - (el.clientWidth - li.offsetWidth) / 2)
  }
  update()
}

let ro: ResizeObserver | null = null
onMounted(() => {
  revealActive()
  if ('ResizeObserver' in window && track.value) {
    ro = new ResizeObserver(update)
    ro.observe(track.value)
  }
})
watch(() => props.active, () => nextTick(revealActive))
onUnmounted(() => ro?.disconnect())
</script>

<style scoped>
.wmodbar { border-top: 1px solid var(--color-dark-line); border-bottom: 1px solid var(--color-dark-line); }
.wmodbar.is-sticky { position: sticky; top: var(--nav-h); z-index: var(--z-sticky); }
.wmodbar-wrap { position: relative; display: flex; align-items: center; }
.wmodbar-track {
  list-style: none; display: flex; gap: var(--space-2); flex: 1; min-width: 0;
  overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity;
  padding: var(--space-2) 0; scrollbar-width: none;
}
.wmodbar-track::-webkit-scrollbar { display: none; }
.wmodbar-track li { flex: none; scroll-snap-align: start; }
.wmodbar-tab {
  display: flex; align-items: center; gap: var(--space-2); min-height: var(--tap); padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2);
  border-radius: var(--radius-sm); text-decoration: none; white-space: nowrap;
  color: var(--color-dark-text-muted); border: 1px solid transparent;
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out);
}
.wmodbar-tab:hover { color: var(--color-dark-text); background: var(--color-dark-raised); }
.wmodbar-tab.active { color: var(--color-dark-text); background: var(--color-dark-raised); border-color: var(--color-brass); }
.wmodbar-tab img { width: 32px; height: 32px; flex: none; }
.wmodbar-txt { display: flex; flex-direction: column; line-height: 1.15; }
.wmodbar-txt strong {
  font-family: var(--font-heading); font-size: var(--fs-base); font-weight: var(--fw-semibold);
  letter-spacing: 0.02em; color: inherit;
}
.wmodbar-tab.active strong { color: var(--color-brass); }
.wmodbar-txt small { font-size: var(--fs-xs); color: var(--color-dark-text-muted); }

/* arrow buttons: only where a mouse is used (touch screens swipe the row) */
.wmodbar-arrow {
  display: none; flex: none; align-items: center; justify-content: center; width: 36px; height: var(--tap);
  border-radius: var(--radius-sm); border: 1px solid var(--color-dark-line-strong); background: var(--color-dark-bg);
  color: var(--color-dark-text);
}
.wmodbar-arrow:hover { border-color: var(--color-brass); color: var(--color-brass); }
.wmodbar-arrow.prev { margin-right: var(--space-2); }
.wmodbar-arrow.next { margin-left: var(--space-2); }
@media (hover: hover) and (pointer: fine) {
  .wmodbar-arrow { display: inline-flex; }
}
@media (max-width: 767px) {
  .wmodbar-txt small { display: none; }
  .wmodbar-tab img { width: 28px; height: 28px; }
}
</style>
