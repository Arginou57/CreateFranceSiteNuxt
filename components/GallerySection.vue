<!--
  Home gallery: CurseForge pictures of the modpack (server/api/curseforge-images.ts, server-rendered for SEO).
  Keeps the #galerie anchor (footer link /#galerie). Thumbnails are lazy-loaded inside fixed-ratio cells (no layout
  shift); a click opens the full picture in a lightbox (Escape, arrows, focus kept inside).
  Animated GIFs (often 1 MB each) are never loaded in the grid: a static tile stands for them (or a still thumbnail
  when CurseForge gives one) and the GIF itself only loads in the lightbox, when the visitor asks for it. Below 768px
  only the first MOBILE_LIMIT pictures show, the others are revealed by a button (they stay in the HTML for SEO).
-->
<template>
  <UiSection
    v-if="images.length > 0"
    id="galerie"
    :eyebrow="t('home2.gallery.eyebrow')"
    :title="t('gallery.title')"
    :lead="t('gallery.subtitle')"
  >
    <ul id="galerie-grille" class="gallery-grid" :class="{ 'is-expanded': expanded }">
      <li v-for="(img, i) in images" :key="img.url" class="gallery-cell" :class="{ wide: i % 5 === 0, 'is-extra': i >= MOBILE_LIMIT }">
        <button
          type="button"
          class="gallery-item"
          :aria-label="img.title ? t('home2.gallery.zoomTitle', { title: img.title }) : t('gallery.zoom', { n: i + 1 })"
          aria-haspopup="dialog"
          @click="openLightbox(i, $event)"
        >
          <img
            v-if="stillOf(img)"
            :src="stillOf(img)!"
            :alt="img.title || t('gallery.alt', { n: i + 1 })"
            width="640"
            height="360"
            loading="lazy"
            decoding="async"
          >
          <span v-else class="gif-tile" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
          </span>
          <span v-if="img.type === 'gif'" class="gif-badge">GIF</span>
          <span v-if="img.title" class="gallery-caption">{{ img.title }}</span>
          <span class="gallery-zoom" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4M11 8v6M8 11h6" /></svg>
          </span>
        </button>
      </li>
    </ul>
    <div v-if="images.length > MOBILE_LIMIT && !expanded" class="gallery-more">
      <UiButton variant="secondary" block aria-controls="galerie-grille" :aria-expanded="expanded ? 'true' : 'false'" @click="expanded = true">
        {{ t('home2.gallery.showAll', { n: images.length }) }}
      </UiButton>
    </div>

    <!-- Lightbox -->
    <Teleport to="body">
      <Transition name="lightbox-fade">
        <div
          v-if="lightboxIndex !== null"
          ref="lightboxRef"
          class="lightbox"
          role="dialog"
          aria-modal="true"
          :aria-label="currentLabel"
          @click.self="closeLightbox"
        >
          <button ref="closeRef" type="button" class="lightbox-btn lightbox-close" :aria-label="t('gallery.close')" @click="closeLightbox">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <button type="button" class="lightbox-btn lightbox-nav lightbox-prev" :aria-label="t('gallery.prev')" @click.stop="prev">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <img
            :key="lightboxIndex"
            :src="images[lightboxIndex].url"
            :alt="currentLabel"
            class="lightbox-img"
            @touchstart.passive="onTouchStart"
            @touchend.passive="onTouchEnd"
          >
          <button type="button" class="lightbox-btn lightbox-nav lightbox-next" :aria-label="t('gallery.next')" @click.stop="next">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <div class="lightbox-counter" aria-live="polite">
            <span v-if="images[lightboxIndex].title" class="lightbox-title">{{ images[lightboxIndex].title }}</span>
            <span>{{ lightboxIndex + 1 }} / {{ images.length }}</span>
          </div>
        </div>
      </Transition>
    </Teleport>
  </UiSection>
</template>

<script setup lang="ts">
import type { GalleryImage } from '~/composables/useCurseForgeImages'

const { t } = useI18n()
const { images } = useCurseForgeImages()

const MOBILE_LIMIT = 6
const expanded = ref(false)
const isGif = (u?: string) => !!u && /\.gif(\?|$)/i.test(u)
// picture shown in the grid: never an animated GIF (null = draw the static GIF tile instead)
function stillOf(img: GalleryImage): string | null {
  if (img.type !== 'gif') return img.thumbnail || img.url
  return img.thumbnail && !isGif(img.thumbnail) ? img.thumbnail : null
}

const lightboxIndex = ref<number | null>(null)
const lightboxRef = ref<HTMLElement | null>(null)
const closeRef = ref<HTMLButtonElement | null>(null)
let opener: HTMLElement | null = null

const currentLabel = computed(() => {
  if (lightboxIndex.value === null) return ''
  const img = images.value[lightboxIndex.value]
  return img?.title || t('gallery.alt', { n: lightboxIndex.value + 1 })
})

function openLightbox(i: number, e?: Event) {
  opener = (e?.currentTarget as HTMLElement) || null
  lightboxIndex.value = i
  document.body.style.overflow = 'hidden'
  nextTick(() => closeRef.value?.focus())
}

function closeLightbox() {
  lightboxIndex.value = null
  document.body.style.overflow = ''
  opener?.focus()
  opener = null
}

function prev() {
  if (lightboxIndex.value === null) return
  lightboxIndex.value = (lightboxIndex.value - 1 + images.value.length) % images.value.length
}

function next() {
  if (lightboxIndex.value === null) return
  lightboxIndex.value = (lightboxIndex.value + 1) % images.value.length
}

// swipe left / right on touch screens
let touchX: number | null = null
function onTouchStart(e: TouchEvent) { touchX = e.changedTouches[0]?.clientX ?? null }
function onTouchEnd(e: TouchEvent) {
  if (touchX === null) return
  const dx = (e.changedTouches[0]?.clientX ?? touchX) - touchX
  touchX = null
  if (Math.abs(dx) < 40) return
  if (dx > 0) prev()
  else next()
}

function onKeydown(e: KeyboardEvent) {
  if (lightboxIndex.value === null) return
  if (e.key === 'Escape') closeLightbox()
  else if (e.key === 'ArrowLeft') prev()
  else if (e.key === 'ArrowRight') next()
  else if (e.key === 'Tab' && lightboxRef.value) {
    // keep the focus inside the lightbox
    const items = Array.from(lightboxRef.value.querySelectorAll<HTMLElement>('button'))
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.gallery-grid {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  grid-auto-rows: 180px;
  grid-auto-flow: dense;
  gap: var(--space-3);
}
.gallery-cell { min-width: 0; }
.gallery-cell.wide { grid-column: span 2; grid-row: span 2; }

.gallery-item {
  position: relative; display: block; width: 100%; height: 100%; padding: 0;
  border: 1px solid var(--c-sand-300); border-radius: var(--radius-md); overflow: hidden;
  background: var(--c-paper-200); cursor: zoom-in;
  transition: border-color var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out);
}
.gallery-item img {
  width: 100%; height: 100%; object-fit: cover; display: block;
  transition: transform var(--dur-slow) var(--ease-out);
}
.gallery-item:hover, .gallery-item:focus-visible { border-color: var(--c-copper); box-shadow: var(--shadow-raised); }
.gallery-item:hover img { transform: scale(1.03); }
.gallery-item:focus-visible { outline: 2px solid var(--c-brass-dark); outline-offset: 3px; }

.gallery-zoom {
  position: absolute; top: var(--space-2); left: var(--space-2);
  display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px;
  border-radius: var(--radius-sm); background: rgba(44, 54, 64, 0.88); color: var(--c-paper);
  opacity: 0; transition: opacity var(--dur-base) var(--ease-out);
}
.gallery-item:hover .gallery-zoom, .gallery-item:focus-visible .gallery-zoom { opacity: 1; }

/* captions stay visible (they describe the build), on a solid slate strip for contrast */
.gallery-caption {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 1;
  padding: var(--space-2) var(--space-3); text-align: left;
  font-size: var(--fs-xs); font-weight: var(--fw-medium); color: var(--c-paper);
  background: rgba(44, 54, 64, 0.9);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.wide .gallery-caption { font-size: var(--fs-sm); }

.gif-tile {
  display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;
  background: var(--c-slate-900); color: var(--c-brass);
}
.gallery-item:hover .gif-tile { background: var(--c-slate-800); }
.gallery-more { display: none; }

.gif-badge {
  position: absolute; top: var(--space-2); right: var(--space-2); z-index: 1;
  font-family: var(--font-heading); font-size: var(--fs-xs); font-weight: var(--fw-bold); letter-spacing: var(--tracking-caps);
  color: var(--c-brass-ink); background: var(--c-brass); padding: 2px var(--space-2); border-radius: var(--radius-sm);
}

/* ======== LIGHTBOX ======== */
.lightbox {
  position: fixed; inset: 0; z-index: var(--z-modal);
  background: rgba(29, 34, 40, 0.96);
  display: flex; align-items: center; justify-content: center;
  padding: var(--space-8) var(--space-9);
}
.lightbox-img {
  max-width: 100%; max-height: 100%; object-fit: contain;
  border-radius: var(--radius-md);
}
.lightbox-btn {
  position: absolute; z-index: 2; display: inline-flex; align-items: center; justify-content: center;
  width: 48px; height: 48px; border-radius: var(--radius-sm);
  background: var(--c-slate-800); border: 1px solid var(--c-slate-600); color: var(--c-paper); cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out);
}
.lightbox-btn:hover { background: var(--c-brass); color: var(--c-brass-ink); border-color: var(--c-brass); }
.lightbox-btn:focus-visible { outline: 2px solid var(--c-brass); outline-offset: 3px; }
.lightbox-close { top: var(--space-4); right: var(--space-4); }
.lightbox-nav { top: 50%; transform: translateY(-50%); }
.lightbox-prev { left: var(--space-5); }
.lightbox-next { right: var(--space-5); }

.lightbox-counter {
  position: absolute; bottom: var(--space-4); left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: var(--space-4); max-width: calc(100% - 2 * var(--space-4));
  font-size: var(--fs-sm); color: var(--c-mist); font-variant-numeric: tabular-nums; white-space: nowrap;
}
.lightbox-title { color: var(--c-paper); font-weight: var(--fw-medium); overflow: hidden; text-overflow: ellipsis; }

.lightbox-fade-enter-active, .lightbox-fade-leave-active { transition: opacity var(--dur-slow) var(--ease-out); }
.lightbox-fade-enter-from, .lightbox-fade-leave-to { opacity: 0; }

@media (max-width: 767px) {
  .gallery-grid:not(.is-expanded) .is-extra { display: none; }
  .gallery-more { display: block; margin-top: var(--space-4); }
  .gallery-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 120px; gap: var(--space-2); }
  .gallery-cell.wide { grid-column: span 2; grid-row: span 2; }
  .gallery-zoom { display: none; }
  .lightbox { padding: var(--space-8) var(--space-2); }
  .lightbox-nav { top: auto; bottom: var(--space-3); transform: none; width: var(--tap); height: var(--tap); }
  .lightbox-prev { left: var(--space-3); }
  .lightbox-next { right: var(--space-3); }
  .lightbox-counter { bottom: var(--space-5); max-width: calc(100% - 140px); }
}
</style>
