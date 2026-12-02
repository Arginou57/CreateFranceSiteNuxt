<template>
  <nav class="wtoc" :class="{ open }" :aria-label="t('wiki2.toc.title')" @keydown.esc="onEsc">
    <!-- narrow screens: a disclosure button above the sections; wide screens: a sticky column, always open -->
    <button
      ref="toggleBtn"
      type="button"
      class="wtoc-toggle"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="listId"
      @click="open = !open"
    >
      <span class="wtoc-toggle-txt">
        <strong>{{ t('wiki2.toc.title') }}</strong>
        <small>{{ t('wiki2.toc.count', { n: sections.length }) }}</small>
      </span>
      <svg class="wtoc-chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <p class="wtoc-title" aria-hidden="true">{{ t('wiki2.toc.title') }}</p>
    <div :id="listId" class="wtoc-panel">
      <ol class="wtoc-list">
        <li v-for="s in sections" :key="s.id">
          <a :href="`#${s.id}`" :aria-current="s.id === current ? 'location' : undefined">{{ s.title }}</a>
        </li>
      </ol>
      <a class="wtoc-top" href="#contenu">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        {{ t('wiki2.toc.top') }}
      </a>
    </div>
  </nav>
</template>

<script setup lang="ts">
// "Sur cette page": the table of contents of a wiki article, built from its section headings. Highlights the section
// being read (aria-current="location"). Collapsible on narrow screens (Escape closes it), sticky column from 1200px.
const props = defineProps<{ sections: { id: string; title: string }[] }>()
const { t } = useI18n()
const listId = `wtoc-${useId()}`
const open = ref(false)
const current = ref<string | null>(null)
const toggleBtn = ref<HTMLButtonElement | null>(null)

function onEsc() {
  if (!open.value) return
  open.value = false
  toggleBtn.value?.focus()
}

// the section being read = the last one whose heading went above the reading line (below the sticky header)
let frame = 0
/** the end of the last section is on screen (the text is read to the end) */
function nearEnd() {
  const last = props.sections[props.sections.length - 1]
  const el = last && document.getElementById(last.id)
  return !!el && el.getBoundingClientRect().bottom <= window.innerHeight
}
function measure() {
  frame = 0
  const line = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 64) + 96
  let id: string | null = null
  for (const s of props.sections) {
    const el = document.getElementById(s.id)
    if (!el) continue
    const top = el.getBoundingClientRect().top
    // the last sections may never reach the line: once a heading is in the upper half, it counts as read
    if (top <= line || (id && top < window.innerHeight / 2 && nearEnd())) id = s.id
    else break
  }
  current.value = id
}
function onScroll() {
  if (!frame) frame = requestAnimationFrame(measure)
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  measure()
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (frame) cancelAnimationFrame(frame)
})
</script>

<style scoped>
.wtoc { font-size: var(--fs-sm); }
.wtoc-toggle {
  display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: var(--tap); padding: var(--space-2) var(--space-4);
  text-align: left; color: var(--color-text); background: var(--color-surface);
  border: 1px solid var(--color-border); border-left: 3px solid var(--color-accent); border-radius: var(--radius-sm);
}
.wtoc-toggle:hover { border-color: var(--color-text-muted); border-left-color: var(--color-accent); }
.wtoc-toggle-txt { flex: 1; display: flex; align-items: baseline; gap: var(--space-3); flex-wrap: wrap; }
.wtoc-toggle strong {
  font-family: var(--font-heading); font-size: var(--fs-base); font-weight: var(--fw-bold); text-transform: uppercase;
  letter-spacing: var(--tracking-caps);
}
.wtoc-toggle small { color: var(--color-text-muted); font-size: var(--fs-sm); }
.wtoc-chev { flex: none; color: var(--color-text-muted); transition: transform var(--dur-fast) var(--ease-out); }
.wtoc.open .wtoc-chev { transform: rotate(180deg); }
.wtoc-title { display: none; }

.wtoc-panel { display: none; margin-top: var(--space-2); padding: var(--space-3) var(--space-3) var(--space-2); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-sm); }
.wtoc.open .wtoc-panel { display: block; }
.wtoc-list { list-style: none; counter-reset: wtoc; display: grid; gap: 2px; }
.wtoc-list li { counter-increment: wtoc; }
.wtoc-list a {
  display: flex; gap: var(--space-2); align-items: baseline; min-height: var(--tap); padding: var(--space-2) var(--space-2);
  border-radius: var(--radius-sm); color: var(--color-text); text-decoration: none; line-height: var(--lh-snug);
}
.wtoc-list a::before {
  content: counter(wtoc); flex: none; min-width: 1.4em; font-family: var(--font-heading); font-weight: var(--fw-bold);
  color: var(--color-text-muted); font-variant-numeric: tabular-nums;
}
.wtoc-list a:hover { background: var(--color-surface-muted); color: var(--color-heading); }
.wtoc-list a[aria-current] { color: var(--color-heading); font-weight: var(--fw-semibold); box-shadow: inset 3px 0 0 var(--color-accent); background: var(--color-bg); }
.wtoc-list a[aria-current]::before { color: var(--color-accent-text); }
.wtoc-top {
  display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--tap); padding: 0 var(--space-2);
  margin-top: var(--space-2); color: var(--color-link); font-size: var(--fs-sm); font-weight: var(--fw-medium);
}

/* wide screens: sticky column beside the sections, always open, no button */
@media (min-width: 1200px) {
  .wtoc { position: sticky; top: calc(var(--nav-h) + var(--space-5)); max-height: calc(100vh - var(--nav-h) - var(--space-7)); overflow-y: auto; scrollbar-width: thin; }
  .wtoc-toggle { display: none; }
  .wtoc-title {
    display: block; font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-bold); text-transform: uppercase;
    letter-spacing: var(--tracking-caps); color: var(--color-text-muted); margin: 0 0 var(--space-2) var(--space-2);
  }
  .wtoc-panel { display: block; margin: 0; padding: 0; background: none; border: 0; border-left: 1px solid var(--color-border); }
  .wtoc-list a { min-height: 0; padding: 6px var(--space-3); border-radius: 0 var(--radius-sm) var(--radius-sm) 0; }
  .wtoc-list a::before { display: none; }
  .wtoc-list a[aria-current] { box-shadow: inset 2px 0 0 var(--color-accent); margin-left: -1px; }
  .wtoc-top { margin-left: var(--space-1); min-height: 36px; }
}
</style>
