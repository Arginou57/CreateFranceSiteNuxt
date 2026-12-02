<template>
  <div ref="root" class="wsearch" :class="[`wsearch-${size}`, { open: open }]" @focusout="onFocusOut">
    <form role="search" class="wsearch-form" @submit.prevent="go(active)">
      <svg class="wsearch-ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M10.5 3a7.5 7.5 0 0 1 5.96 12.05l4.25 4.24-1.42 1.42-4.24-4.25A7.5 7.5 0 1 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z" fill="currentColor" />
      </svg>
      <label :for="inputId" class="sr-only">{{ t('wiki.search.label') }}</label>
      <input
        :id="inputId"
        ref="input"
        v-model="q"
        type="search"
        autocomplete="off"
        spellcheck="false"
        enterkeyhint="go"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="open"
        :aria-controls="listId"
        :aria-activedescendant="open && rows.length ? `${listId}-${active}` : undefined"
        :placeholder="t('wiki.search.placeholder')"
        :aria-keyshortcuts="shortcut ? '/' : undefined"
        @focus="focused = true"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.esc="close"
      >
      <kbd v-if="shortcut && !q" class="wsearch-kbd" aria-hidden="true">/</kbd>
      <button v-if="q" type="button" class="wsearch-clear" :aria-label="t('wiki.search.clear')" @click="clear">×</button>
    </form>

    <div v-show="open" class="wsearch-panel">
      <!-- empty field: explain what can be typed, with clickable examples -->
      <div v-if="!q.trim()" class="wsearch-help">
        <p>{{ t('wiki.search.help') }}</p>
        <div class="wsearch-examples">
          <!-- mousedown.prevent keeps the focus in the field for a mouse click; @click also works with Enter / Space -->
          <button v-for="ex in examples" :key="ex" type="button" @mousedown.prevent @click="q = ex; input?.focus()">{{ ex }}</button>
        </div>
      </div>

      <ul v-else-if="rows.length" :id="listId" role="listbox" class="wsearch-list" :aria-label="t('wiki.search.results')">
        <li
          v-for="(h, i) in rows"
          :id="`${listId}-${i}`"
          :key="h.href"
          role="option"
          :aria-selected="i === active"
          :class="{ active: i === active }"
          @mousemove="active = i"
          @mousedown.prevent="go(i)"
        >
          <img v-if="h.icon" :src="h.icon" alt="" width="40" height="40" loading="lazy" decoding="async">
          <span class="wsearch-body">
            <strong>
              {{ h.name }}<template v-if="h.section"> <span class="wsearch-sep">›</span> {{ h.section }}</template>
            </strong>
            <small>{{ h.mod }} · {{ h.category }}</small>
            <span class="wsearch-snip"><template v-for="(part, k) in parts(h)" :key="k"><mark v-if="part.m">{{ part.s }}</mark><template v-else>{{ part.s }}</template></template></span>
          </span>
        </li>
      </ul>

      <div v-else-if="!searching" class="wsearch-none">
        <p>{{ t('wiki.search.none', { q: q.trim() }) }}</p>
        <p class="wsearch-none-tip">{{ t('wiki.search.noneTip') }}</p>
      </div>

      <p v-if="rows.length" class="wsearch-foot" aria-hidden="true">{{ t('wiki.search.keys') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { WikiLocale, WikiSearchResult } from '~/utils/wiki'

const props = withDefaults(defineProps<{ size?: 'lg' | 'sm'; initial?: string; shortcut?: boolean }>(), {
  size: 'sm',
  initial: '',
  shortcut: false,
})

const { t, tm, rt, locale } = useI18n()
const lang = computed<WikiLocale>(() => (locale.value === 'en' ? 'en' : 'fr'))
const uid = useId()
const inputId = `wsearch-${uid}`
const listId = `wsearch-list-${uid}`
const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const q = ref(props.initial)
const focused = ref(false)
const active = ref(0)

const examples = computed(() => (tm('wiki.search.examples') as unknown as unknown[]).map((x) => rt(x as any)))
// the search runs on the server (/api/wiki/search): 120 ms after the last key, the latest answer wins
const rows = ref<WikiSearchResult[]>([])
const searching = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null
let seq = 0
watch(q, (v) => {
  if (timer) clearTimeout(timer)
  const query = v.trim()
  if (!query) { rows.value = []; searching.value = false; return }
  searching.value = true
  timer = setTimeout(async () => {
    const my = ++seq
    try {
      const res = await $fetch<WikiSearchResult[]>('/api/wiki/search', { query: { q: query, lang: lang.value } })
      if (my === seq) rows.value = res
    } catch {
      if (my === seq) rows.value = []
    } finally {
      if (my === seq) searching.value = false
    }
  }, 120)
}, { immediate: true })
const open = computed(() => focused.value)

watch(q, () => { active.value = 0 })

function move(d: number) {
  if (!rows.value.length) return
  active.value = (active.value + d + rows.value.length) % rows.value.length
}

async function go(i: number) {
  const h = rows.value[i]
  if (!h) return
  close()
  input.value?.blur()
  await navigateTo(h.href)
}

function clear() {
  q.value = ''
  input.value?.focus()
}

function close() {
  focused.value = false
}

function parts(h: WikiSearchResult) {
  const out: { s: string; m: boolean }[] = []
  let at = 0
  for (const [a, b] of h.marks) {
    if (a > at) out.push({ s: h.snippet.slice(at, a), m: false })
    out.push({ s: h.snippet.slice(a, b), m: true })
    at = b
  }
  if (at < h.snippet.length) out.push({ s: h.snippet.slice(at), m: false })
  return out
}

function onFocusOut(e: FocusEvent) {
  const next = e.relatedTarget as Node | null
  if (next && root.value && !root.value.contains(next)) close()
}

function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) close()
}

// « / » anywhere on the page focuses the search (like most docs sites)
function onKey(e: KeyboardEvent) {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
  const el = document.activeElement as HTMLElement | null
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
  e.preventDefault()
  // bring the field back into view (it may be under the sticky bars after scrolling), then focus it
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  root.value?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  input.value?.focus({ preventScroll: true })
}

onMounted(() => {
  document.addEventListener('mousedown', onDocClick)
  if (props.shortcut) document.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onDocClick)
  document.removeEventListener('keydown', onKey)
})
</script>

<style scoped>
/* Theme D: the search is always a light field (white, ink text), so it reads the same on the dark wiki top bar and on
   the light body. Fixed --c-* colours on purpose (it must not follow .surface-dark). */
.wsearch { position: relative; z-index: var(--z-raised); }
/* open: the results go over the sticky mod tabs (z 40), still under the site navbar (z 100) */
.wsearch.open { z-index: 60; }
.wsearch-form {
  display: flex; align-items: center; gap: var(--space-3); min-height: 48px; padding: 0 var(--space-2) 0 var(--space-4);
  border-radius: var(--radius-sm); background: var(--c-white); color: var(--c-ink);
  border: 1px solid var(--c-sand-300); box-shadow: 0 1px 0 rgba(34, 40, 46, 0.04);
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
}
.wsearch-lg .wsearch-form { min-height: 56px; }
.wsearch-form:hover { border-color: var(--c-ink-muted); }
/* keyboard / click focus: the 2px brass ring of the theme, on the whole field */
.wsearch-form:focus-within { border-color: var(--c-ink-muted); outline: 2px solid var(--color-focus); outline-offset: 2px; }
.wsearch input:focus-visible { outline: none; }
.wsearch-ico { color: var(--c-ink-muted); flex: none; }
.wsearch input {
  flex: 1; min-width: 0; align-self: stretch; background: none; border: none; outline: none; color: var(--c-ink);
  font-family: var(--font-body); font-size: var(--fs-base); padding: 0;
}
.wsearch-lg input { font-size: var(--fs-md); }
.wsearch input::placeholder { color: var(--c-ink-muted); opacity: 1; }
.wsearch input::-webkit-search-cancel-button { display: none; }
.wsearch-kbd {
  flex: none; font-family: var(--font-mono); font-size: var(--fs-xs); line-height: 1.5; color: var(--c-ink-muted);
  background: var(--c-paper); border: 1px solid var(--c-sand-300); border-bottom-width: 2px;
  border-radius: 4px; padding: 0 var(--space-2); margin-right: var(--space-2);
}
.wsearch-clear {
  flex: none; display: inline-flex; align-items: center; justify-content: center; width: var(--tap); height: 40px;
  background: none; border: none; border-radius: var(--radius-sm); color: var(--c-ink-muted); font-size: 1.5rem; line-height: 1;
}
.wsearch-clear:hover { color: var(--c-ink); background: var(--c-paper-200); }

.wsearch-panel {
  position: absolute; left: 0; right: 0; top: calc(100% + var(--space-2)); max-height: min(70vh, 560px); max-height: min(70dvh, 560px); overflow-y: auto;
  background: var(--c-white); color: var(--c-ink); border: 1px solid var(--c-sand-300); border-radius: var(--radius-md);
  box-shadow: var(--shadow-raised); text-align: left;
}
.wsearch-help { padding: var(--space-4); color: var(--c-ink-muted); font-size: var(--fs-sm); line-height: var(--lh-body); }
.wsearch-examples { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-3); }
.wsearch-examples button {
  min-height: 36px; font-size: var(--fs-sm); color: var(--c-ink); background: var(--c-paper);
  border: 1px solid var(--c-sand-300); border-radius: var(--radius-pill); padding: 0 var(--space-3);
}
.wsearch-examples button:hover { border-color: var(--c-copper); color: var(--c-copper-dark); }
@media (pointer: coarse), (max-width: 767px) {
  .wsearch-examples button { min-height: var(--tap); }
}
.wsearch-list { list-style: none; padding: var(--space-2); }
.wsearch-list li {
  display: flex; gap: var(--space-3); align-items: flex-start; padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm); cursor: pointer; border-left: 3px solid transparent;
}
.wsearch-list li.active { background: var(--c-paper); border-left-color: var(--c-copper); }
.wsearch-list img { width: 40px; height: 40px; flex: none; }
.wsearch-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wsearch-body strong { color: var(--c-ink); font-size: var(--fs-base); font-weight: var(--fw-semibold); line-height: var(--lh-snug); }
.wsearch-sep { color: var(--c-ink-muted); }
.wsearch-body small { color: var(--c-copper-dark); font-size: var(--fs-xs); font-weight: var(--fw-medium); }
.wsearch-snip {
  color: var(--c-ink-muted); font-size: var(--fs-sm); line-height: 1.45;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.wsearch-snip mark { background: rgba(227, 182, 90, 0.4); color: var(--c-ink); border-radius: 2px; padding: 0 1px; }
.wsearch-none { padding: var(--space-4); color: var(--c-ink); font-size: var(--fs-sm); }
.wsearch-none-tip { color: var(--c-ink-muted); margin-top: var(--space-1); }
.wsearch-foot { border-top: 1px solid var(--c-paper-200); padding: var(--space-2) var(--space-4); color: var(--c-ink-muted); font-size: var(--fs-xs); }
@media (hover: none) { .wsearch-foot, .wsearch-kbd { display: none; } }
</style>
