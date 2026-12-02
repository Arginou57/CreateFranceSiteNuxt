<!--
  CommunityGallery: compact variant of the home gallery (components/GallerySection.vue) for /communaute.
  Same data (useCurseForgeImages, rendered on the server for SEO), only the first `limit` images, theme D, and an
  accessible lightbox (dialog, focus moved in and given back, Escape / arrows, no backdrop blur).
  The full gallery stays on the home page (/#galerie). i18n: gallery.* (shared) and community.gallery.dialog.

  Props
    limit   number of thumbnails, default 6
-->
<template>
  <div v-if="shown.length" class="cgal">
    <ul class="cgal__grid">
      <li v-for="(img, i) in shown" :key="img.url" class="cgal__cell">
        <button type="button" class="cgal__item" :aria-label="img.title ? t('home2.gallery.zoomTitle', { title: img.title }) : t('gallery.zoom', { n: i + 1 })" @click="open(i, $event)">
          <!-- never an animated GIF in the grid (heavy, endless animation): a still thumbnail or a static tile -->
          <img v-if="stillOf(img)" :src="stillOf(img)!" :alt="img.title || t('gallery.alt', { n: i + 1 })" loading="lazy" decoding="async" width="400" height="250">
          <span v-else class="cgal__tile" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="36" height="36" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
          </span>
          <span v-if="img.type === 'gif'" class="cgal__badge" aria-hidden="true">GIF</span>
          <span v-if="img.title" class="cgal__caption" aria-hidden="true">{{ img.title }}</span>
        </button>
      </li>
    </ul>

    <Teleport to="body">
      <div
        v-if="current !== null"
        ref="dialogRef"
        class="cgal-box"
        role="dialog"
        aria-modal="true"
        :aria-label="t('community.gallery.dialog')"
        @click.self="close"
        @keydown="onKeydown"
      >
        <button ref="closeRef" type="button" class="cgal-box__btn cgal-box__close" :aria-label="t('gallery.close')" @click="close">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <button v-if="shown.length > 1" type="button" class="cgal-box__btn cgal-box__prev" :aria-label="t('gallery.prev')" @click="step(-1)">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <figure class="cgal-box__figure">
          <img :key="current" :src="shown[current].url" :alt="shown[current].title || t('gallery.alt', { n: current + 1 })" class="cgal-box__img">
          <figcaption class="cgal-box__caption">
            <span v-if="shown[current].title" class="cgal-box__title">{{ shown[current].title }}</span>
            <span class="cgal-box__count">{{ current + 1 }} / {{ shown.length }}</span>
          </figcaption>
        </figure>
        <button v-if="shown.length > 1" type="button" class="cgal-box__btn cgal-box__next" :aria-label="t('gallery.next')" @click="step(1)">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import type { GalleryImage } from '~/composables/useCurseForgeImages'

const props = withDefaults(defineProps<{ limit?: number }>(), { limit: 6 })

const { t } = useI18n()
const { images } = useCurseForgeImages()
const shown = computed(() => images.value.slice(0, props.limit))
// picture shown in the grid: never an animated GIF (null = static tile; the GIF only loads in the lightbox)
function stillOf(img: GalleryImage): string | null {
  if (img.type !== 'gif') return img.thumbnail || img.url
  return img.thumbnail && !/\.gif(\?|$)/i.test(img.thumbnail) ? img.thumbnail : null
}

const current = ref<number | null>(null)
const dialogRef = ref<HTMLElement | null>(null)
const closeRef = ref<HTMLButtonElement | null>(null)
let opener: HTMLElement | null = null

function open(i: number, e: MouseEvent) {
  opener = e.currentTarget as HTMLElement
  current.value = i
  document.body.style.overflow = 'hidden'
  nextTick(() => closeRef.value?.focus())
}

function close() {
  current.value = null
  document.body.style.overflow = ''
  opener?.focus()
  opener = null
}

function step(d: number) {
  if (current.value === null) return
  const n = shown.value.length
  current.value = (current.value + d + n) % n
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.preventDefault(); close() }
  else if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === 'ArrowRight') step(1)
  else if (e.key === 'Tab' && dialogRef.value) {
    // keep the focus inside the dialog
    const f = [...dialogRef.value.querySelectorAll<HTMLElement>('button')]
    if (!f.length) return
    const first = f[0]
    const last = f[f.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
}

onUnmounted(() => { if (current.value !== null) document.body.style.overflow = '' })
</script>

<style scoped>
.cgal__grid {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3);
}
.cgal__item {
  position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; padding: 0; overflow: hidden; cursor: zoom-in;
  background: var(--color-surface-muted); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  transition: border-color var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out);
}
.cgal__item img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform var(--dur-slow) var(--ease-out); }
.cgal__item:hover { border-color: var(--color-accent); box-shadow: var(--shadow-raised); }
.cgal__item:hover img { transform: scale(1.03); }
.cgal__tile { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; background: var(--c-slate-900); color: var(--c-brass); }
.cgal__badge {
  position: absolute; top: var(--space-2); right: var(--space-2);
  font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-xs); letter-spacing: var(--tracking-caps);
  color: var(--c-paper); background: var(--c-slate-900); padding: 2px var(--space-2); border-radius: var(--radius-sm);
}
.cgal__caption {
  position: absolute; left: 0; right: 0; bottom: 0; padding: var(--space-2) var(--space-3); text-align: left;
  font-size: var(--fs-xs); font-weight: var(--fw-medium); color: var(--c-paper); background: rgba(44, 54, 64, 0.88);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

/* lightbox (teleported to body: fixed slate colours) */
.cgal-box {
  position: fixed; inset: 0; z-index: var(--z-modal);
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--space-3);
  padding: var(--space-8) var(--space-5) var(--space-6); background: rgba(29, 34, 40, 0.94);
}
.cgal-box__figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: var(--space-3); grid-column: 2; min-height: 0; max-height: 100%; }
.cgal-box__img { max-width: 100%; max-height: calc(100vh - 180px); object-fit: contain; border-radius: var(--radius-md); }
.cgal-box__caption { display: flex; gap: var(--space-4); align-items: baseline; color: var(--c-mist); font-size: var(--fs-sm); }
.cgal-box__title { color: var(--c-paper); font-weight: var(--fw-medium); }
.cgal-box__count { font-variant-numeric: tabular-nums; }
.cgal-box__btn {
  display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; padding: 0; cursor: pointer;
  color: var(--c-paper); background: var(--c-slate-800); border: 1px solid var(--c-slate-600); border-radius: var(--radius-sm);
  transition: background var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out);
}
.cgal-box__btn:hover { background: var(--c-brass); color: var(--c-brass-ink); border-color: var(--c-brass); }
.cgal-box__btn:focus-visible { outline: 2px solid var(--c-brass); outline-offset: 2px; }
.cgal-box__close { position: absolute; top: var(--space-4); right: var(--space-4); }
.cgal-box__prev { grid-column: 1; }
.cgal-box__next { grid-column: 3; }

@media (max-width: 767px) {
  .cgal__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); }
  .cgal-box { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); padding: var(--space-8) var(--space-3) var(--space-4); }
  .cgal-box__figure { grid-column: 1 / -1; grid-row: 1; }
  .cgal-box__prev { grid-column: 1; grid-row: 2; justify-self: end; }
  .cgal-box__next { grid-column: 2; grid-row: 2; justify-self: start; }
  .cgal-box__img { max-height: calc(100vh - 220px); }
}
@media (prefers-reduced-motion: reduce) { .cgal__item:hover img { transform: none; } }
</style>
