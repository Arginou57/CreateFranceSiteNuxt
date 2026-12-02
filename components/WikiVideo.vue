<template>
  <figure class="wiki-video" :class="{ 'has-chapters': chapters.length }">
    <div class="wiki-video-frame" @keydown="onKey">
      <video
        ref="videoRef"
        :poster="files.poster"
        :aria-label="video.name"
        width="720"
        height="720"
        muted
        loop
        playsinline
        :preload="preload"
        loading="lazy"
        @click="toggle"
        @timeupdate="onTime"
        @loadedmetadata="onMeta"
        @play="paused = false"
        @pause="paused = true"
      >
        <source :src="files.webm" type="video/webm">
        <source :src="files.mp4" type="video/mp4">
      </video>
      <!-- loupe (Ponder identify mode): the video is paused, hovering a block shows what it is -->
      <div
        v-if="loupeOn"
        class="wv-loupe"
        @pointermove="onLoupeMove"
        @pointerdown="onLoupeMove"
        @pointerleave="hover = null"
        @click.stop="openHover"
      >
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
          <polygon v-if="hover" :points="hover.points" class="wv-loupe-poly" />
        </svg>
        <p v-if="!hover" class="wv-loupe-hint">{{ loupeData ? t('wiki.video.loupeHint') : t('wiki.video.loupeLoading') }}</p>
        <div v-if="hover" class="wv-loupe-card" :style="cardStyle">
          <img v-if="hover.icon" :src="hover.icon" alt="" width="40" height="40">
          <span>
            <strong>{{ hover.name }}</strong>
            <NuxtLink v-if="hover.path" :to="hover.path" @click.stop>{{ t('wiki.video.loupeOpen') }} →</NuxtLink>
            <small v-else-if="hover.here">{{ t('wiki.video.loupeHere') }}</small>
          </span>
        </div>
      </div>

      <!-- Ponder-like overlays: our own text bubbles and the control hints (click, keys), at the moments of the scene -->
      <template v-if="!loupeOn">
        <div v-for="c in activeControls" :key="`c${c.t}`" class="wv-ctrl" :style="anchorStyle(c.at, 'ctrl')">
          <span v-for="a in c.actions || []" :key="a" class="wv-ctrl-chip">
            <svg viewBox="0 0 24 32" width="18" height="24" aria-hidden="true">
              <rect x="2" y="2" width="20" height="28" rx="10" fill="none" stroke="currentColor" stroke-width="2" />
              <path v-if="a === 'rightClick'" d="M12 2a10 10 0 0 1 10 10v2H12z" fill="var(--c-brass)" />
              <path v-else-if="a === 'leftClick'" d="M12 2A10 10 0 0 0 2 12v2h10z" fill="var(--c-brass)" />
              <rect v-else-if="a === 'scroll'" x="10.5" y="6" width="3" height="7" rx="1.5" fill="var(--c-brass)" />
              <line x1="12" y1="2" x2="12" y2="14" stroke="currentColor" stroke-width="1.5" />
            </svg>
            {{ t(`wiki.video.ctrl.${a}`) }}
          </span>
          <span v-for="k in c.keys || []" :key="k" class="wv-ctrl-chip">
            <kbd>{{ t(`wiki.video.key.${k}`) }}</kbd>
          </span>
          <i class="wv-ctrl-arrow" aria-hidden="true" />
        </div>
        <transition-group name="wv-bubble">
          <div v-for="b in activeBubbles" :key="b.t" class="wv-bubble" :style="anchorStyle(b.at, 'bubble')">
            <p>{{ bubbleText(b) }}</p>
          </div>
        </transition-group>
      </template>

      <button v-if="paused && !loupeOn" type="button" class="wiki-video-play" :class="{ corner: !!ponder }" :aria-label="t('wiki.play')" @click="toggle">
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
      </button>

      <!-- Ponder-like controls: timeline with the key moments, previous / next key moment, time -->
      <div class="wv-bar" @click.stop>
        <button type="button" class="wv-btn" :aria-label="paused ? t('wiki.play') : t('wiki.video.pause')" @click="toggle">
          <svg v-if="paused" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
          <svg v-else viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /></svg>
        </button>
        <button v-if="chapters.length" type="button" class="wv-btn" :aria-label="t('wiki.video.prev')" :title="t('wiki.video.prev')" @click="prevChapter">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z" fill="currentColor" /></svg>
        </button>
        <button v-if="chapters.length" type="button" class="wv-btn" :aria-label="t('wiki.video.next')" :title="t('wiki.video.next')" @click="nextChapter">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z" fill="currentColor" /></svg>
        </button>
        <div
          ref="trackRef"
          class="wv-track"
          role="slider"
          tabindex="0"
          :aria-label="t('wiki.video.timeline')"
          aria-valuemin="0"
          :aria-valuemax="Math.round(duration)"
          :aria-valuenow="Math.round(current)"
          :aria-valuetext="`${fmt(current)} / ${fmt(duration)}`"
          @pointerdown="onTrackDown"
        >
          <div class="wv-fill" :style="{ width: `${pct(current)}%` }" />
          <button
            v-for="(c, i) in chapters"
            :key="i"
            type="button"
            class="wv-mark"
            :class="{ done: current >= c.t - 0.05 }"
            :style="{ left: `${pct(c.t)}%` }"
            :title="`${i + 1}. ${c.label}`"
            :aria-label="`${t('wiki.video.goto')} ${i + 1} : ${c.label}`"
            @pointerdown.stop
            @click.stop="seek(c.t, true)"
          />
          <div class="wv-knob" :style="{ left: `${pct(current)}%` }" />
        </div>
        <span class="wv-time">{{ fmt(current) }} / {{ fmt(duration) }}</span>
        <button
          v-if="hasLoupe"
          type="button"
          class="wv-btn wv-loupe-btn"
          :class="{ on: loupeOn }"
          :aria-pressed="loupeOn"
          :aria-label="t('wiki.video.loupe')"
          :title="t('wiki.video.loupe')"
          @click="toggleLoupe"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10.5 3a7.5 7.5 0 0 1 5.96 12.05l4.25 4.24-1.42 1.42-4.24-4.25A7.5 7.5 0 1 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z" fill="currentColor" /></svg>
        </button>
      </div>
    </div>

    <figcaption>{{ video.description }}</figcaption>

    <!-- chapter list under the video: the key moments, in clear text, clickable -->
    <ol v-if="chapters.length" class="wv-chapters" :aria-label="t('wiki.video.chapters')">
      <li v-for="(c, i) in chapters" :key="i">
        <button type="button" :class="{ active: activeChapter === i }" @click="seek(c.t, true)">
          <span class="wv-chap-num">{{ i + 1 }}</span>
          <span class="wv-chap-label">{{ c.label }}</span>
          <span class="wv-chap-time">{{ fmt(c.t) }}</span>
        </button>
      </li>
    </ol>
  </figure>
</template>

<script setup lang="ts">
import type { WikiLocale, WikiPonderBubble, WikiVideoView } from '~/utils/wiki'

// the video comes ready from the server (files, key moments, Ponder overlays, loupe URL): server/lib/wikiViews.ts
const props = defineProps<{ slug: string; video: WikiVideoView; lang?: WikiLocale }>()
const { t } = useI18n()
const files = computed(() => props.video.files)
const ponder = computed(() => props.video.ponder)
const chapters = computed(() => [...(props.video.chapters || [])].sort((a, b) => a.t - b.t))
const videoRef = ref<HTMLVideoElement | null>(null)
const trackRef = ref<HTMLElement | null>(null)
const paused = ref(true)
const current = ref(0)
// declared duration (ISO 8601 « PT18S ») until the real one is known
const duration = ref(isoSeconds(props.video.duration))
const preload = ref<'none' | 'metadata' | 'auto'>('none')
let userPaused = false
let observer: IntersectionObserver | null = null

function isoSeconds(d: string): number {
  const m = /PT(?:(\d+)M)?(?:([\d.]+)S)?/.exec(d || '')
  return m ? (Number(m[1] || 0) * 60 + Number(m[2] || 0)) || 1 : 1
}

const activeChapter = computed(() => {
  let k = -1
  chapters.value.forEach((c, i) => { if (current.value >= c.t - 0.05) k = i })
  return k
})

function pct(s: number) {
  return Math.max(0, Math.min(100, (s / (duration.value || 1)) * 100))
}

function fmt(s: number) {
  const v = Math.max(0, Math.floor(s))
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`
}

function play() {
  const v = videoRef.value
  if (!v) return
  v.play().then(() => { paused.value = false }).catch(() => { paused.value = true })
}

function toggle() {
  const v = videoRef.value
  if (!v) return
  if (loupeOn.value) { loupeOn.value = false; hover.value = null }
  if (v.paused) {
    userPaused = false
    play()
  } else {
    userPaused = true
    v.pause()
  }
}

function onTime() {
  if (videoRef.value) current.value = videoRef.value.currentTime
}

function onMeta() {
  const v = videoRef.value
  if (v && Number.isFinite(v.duration) && v.duration > 0) duration.value = v.duration
}

/** go to a time; `andPlay` (chapter jump) starts playback unless the user paused on purpose, like the Ponder UI */
function seek(s: number, andPlay = false) {
  const v = videoRef.value
  if (!v) return
  const to = Math.max(0, Math.min(s, (duration.value || s) - 0.05))
  current.value = to
  const apply = () => {
    v.currentTime = to
    if (andPlay && !userPaused && !loupeOn.value) play()   // the loupe keeps the image still
  }
  if (v.readyState >= 1) apply()
  else {
    preload.value = 'auto'
    v.addEventListener('loadedmetadata', apply, { once: true })
    v.load()
  }
}

function prevChapter() {
  // like a music player: back to the start of the current key moment, or to the previous one if just after it
  const cs = chapters.value
  let target = 0
  for (const c of cs) if (c.t < current.value - 1.0) target = c.t
  seek(target, true)
}

function nextChapter() {
  const c = chapters.value.find((x) => x.t > current.value + 0.2)
  if (c) seek(c.t, true)
  else seek(0, true)
}

function trackTime(e: PointerEvent) {
  const r = trackRef.value!.getBoundingClientRect()
  return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (duration.value || 0)
}

function onTrackDown(e: PointerEvent) {
  const el = trackRef.value
  if (!el) return
  el.setPointerCapture(e.pointerId)
  seek(trackTime(e))
  const move = (ev: PointerEvent) => seek(trackTime(ev))
  const up = () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
}

// keyboard on the player: space = pause, ← → = previous / next key moment (or 5 s without key moments)
function onKey(e: KeyboardEvent) {
  if ((e.target as HTMLElement)?.tagName === 'BUTTON' && e.key === ' ') return
  if (e.key === 'Escape' && loupeOn.value) { toggleLoupe(); return }
  if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle() }
  else if (e.key === 'ArrowRight') { e.preventDefault(); chapters.value.length ? nextChapter() : seek(current.value + 5) }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); chapters.value.length ? prevChapter() : seek(current.value - 5) }
}

// ------------------------------------------------------------------ Ponder overlays
const bubbles = computed(() => [...(ponder.value?.bubbles || [])].sort((a, b) => a.t - b.t))
// A bubble stays on screen at least the time needed to read it (~14 characters / s, 1.8 s minimum), but never past the
// start of the next bubble, unless its own « until » says the Ponder shows them together (number labels, several
// pointers): then several bubbles are on screen at once, each at its own anchor.
function readEnd(b: WikiPonderBubble, next: WikiPonderBubble | undefined) {
  const read = b.t + Math.max(1.8, bubbleText(b).length / 14)
  const nextT = next?.t ?? Infinity
  const until = b.until ?? nextT
  if (until > nextT + 0.05) return until                 // deliberately overlaps the next one (labels)
  return Math.min(Math.max(until, read), nextT - 0.1)
}
const activeBubbles = computed(() => {
  const list = bubbles.value
  return list.filter((b, i) => current.value >= b.t && current.value < readEnd(b, list[i + 1]))
})
const activeControls = computed(() =>
  (ponder.value?.controls || []).filter((c) => current.value >= c.t && current.value < c.t + c.d),
)

function bubbleText(b: WikiPonderBubble) {
  return props.lang === 'en' ? b.en || b.fr : b.fr
}

/** control hint right above the anchor; text bubble beside it (right side, or left when the anchor is on the right),
 *  higher than the hint so they never overlap, always inside the frame */
function anchorStyle(at: [number, number], kind: 'bubble' | 'ctrl') {
  const x = at[0] / 10
  const y = at[1] / 10
  if (kind === 'ctrl') return { left: `${Math.min(88, Math.max(12, x))}%`, top: `${Math.max(8, y - 3)}%` }
  const gap = 11
  const onRight = x + gap + 30 <= 97
  const top = `${Math.max(3, Math.min(y - 22, 60))}%`
  return onRight
    ? { left: `${x + gap}%`, top, maxWidth: `${Math.min(46, 97 - x - gap)}%` }
    : { right: `${100 - x + gap}%`, top, maxWidth: `${Math.min(46, x - gap - 3)}%` }
}

// ------------------------------------------------------------------ loupe (Ponder identify mode)
interface LoupeData { dt: number; dur: number; ids: string[]; names: Record<string, { fr: string; en: string }>; frames: number[][][] }
const { locale } = useI18n()
const hasLoupe = computed(() => !!props.video.files.loupe)
const loupeOn = ref(false)
const loupeData = ref<LoupeData | null>(null)
const hover = ref<{ id: string; name: string; icon: string | null; path: string | null; here: boolean; points: string; x: number; y: number } | null>(null)
let resumeAfterLoupe = false

// item id → page that documents it, fetched once (shared by every video of the page) when a loupe opens
const itemPages = useState<Record<string, { path: string; slug: string }> | null>(`wiki-items-${props.lang || 'fr'}`, () => null)
async function loadItemPages() {
  if (itemPages.value) return
  try {
    itemPages.value = await $fetch<Record<string, { path: string; slug: string }>>('/api/wiki/items', { query: { lang: props.lang || 'fr' } })
  } catch {
    itemPages.value = {}
  }
}

async function toggleLoupe() {
  const v = videoRef.value
  if (!loupeOn.value) {
    resumeAfterLoupe = !!v && !v.paused
    v?.pause()
    loupeOn.value = true
    if (!loupeData.value) {
      try {
        const [d] = await Promise.all([$fetch<LoupeData>(props.video.files.loupe!), loadItemPages()])
        loupeData.value = d
      } catch {
        loupeOn.value = false
      }
    }
  } else {
    loupeOn.value = false
    hover.value = null
    if (resumeAfterLoupe && !userPaused) play()
  }
}

function inPoly(x: number, y: number, e: number[]) {
  let inside = false
  const n = (e.length - 2) / 2
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = e[2 + 2 * i], yi = e[3 + 2 * i], xj = e[2 + 2 * j], yj = e[3 + 2 * j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function onLoupeMove(ev: PointerEvent) {
  const d = loupeData.value
  if (!d) return
  const r = (ev.currentTarget as HTMLElement).getBoundingClientRect()
  const x = ((ev.clientX - r.left) / r.width) * 1000
  const y = ((ev.clientY - r.top) / r.height) * 1000
  const fi = Math.max(0, Math.min(d.frames.length - 1, Math.round(current.value / d.dt)))
  // the frames are sorted by depth: the first outline under the pointer is the visible block
  const e = d.frames[fi].find((q) => inPoly(x, y, q))
  if (!e) { hover.value = null; return }
  const id = d.ids[e[0]]
  const lang: WikiLocale = locale.value === 'en' ? 'en' : 'fr'
  const page = itemPages.value?.[id]
  const pts: string[] = []
  for (let k = 2; k < e.length; k += 2) pts.push(`${e[k]},${e[k + 1]}`)
  hover.value = {
    id,
    name: d.names[id]?.[lang] || id,
    icon: wikiItemIcon(id),
    path: page && page.slug !== props.slug ? page.path : null,
    here: page?.slug === props.slug,
    points: pts.join(' '),
    x: x / 10,
    y: y / 10,
  }
}

function openHover() {
  if (hover.value?.path) navigateTo(hover.value.path)
}

// the card follows the pointer, flipped to stay inside the video
const cardStyle = computed(() => {
  const h = hover.value
  if (!h) return {}
  return {
    left: h.x < 55 ? `${h.x + 3}%` : undefined,
    right: h.x >= 55 ? `${100 - h.x + 3}%` : undefined,
    top: h.y < 70 ? `${h.y + 3}%` : undefined,
    bottom: h.y >= 70 ? `${100 - h.y + 3}%` : undefined,
  }
})

onMounted(() => {
  const v = videoRef.value
  if (!v) return
  // les animations ne se chargent et ne tournent que lorsqu'elles sont visibles (données mobiles)
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduce || !('IntersectionObserver' in window)) return
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && !userPaused) play()
      else if (!e.isIntersecting && !v.paused) v.pause()
    }
  }, { threshold: 0.35 })
  observer.observe(v)
})

onUnmounted(() => observer?.disconnect())
</script>

<style scoped>
.wiki-video { margin: 0; min-width: 0; }
.wiki-video-frame {
  container-type: inline-size; position: relative; aspect-ratio: 1 / 1; width: 100%; border-radius: var(--radius-md); overflow: hidden;
  background: var(--c-slate-900); border: 1px solid var(--color-border); box-shadow: var(--shadow-card);
}
.wiki-video video { display: block; width: 100%; max-width: 100%; height: 100%; object-fit: cover; cursor: pointer; }
/* big play button: brass on the video, like the primary CTA on dark */
.wiki-video-play {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: 64px; height: 64px; border-radius: 50%; border: none; cursor: pointer;
  background: var(--c-brass); color: var(--c-brass-ink); display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35); transition: background-color var(--dur-fast) var(--ease-out);
}
.wiki-video-play:hover { background: var(--c-brass-hover); }
.wiki-video-play:focus-visible { outline: 2px solid var(--c-brass); outline-offset: 3px; }
.wiki-video-play.corner { left: auto; top: auto; right: var(--space-3); bottom: 60px; transform: none; width: var(--tap); height: var(--tap); }

/* control bar, over the bottom of the video (always visible on touch screens, on hover / focus otherwise) */
.wv-bar {
  position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: var(--space-1);
  padding: var(--space-2); background: rgba(44, 54, 64, 0.9); border-top: 1px solid rgba(255, 255, 255, 0.08);
  transition: opacity var(--dur-base) var(--ease-out);
}
@media (hover: hover) {
  .wiki-video-frame .wv-bar { opacity: 0; }
  .wiki-video-frame:hover .wv-bar, .wiki-video-frame:focus-within .wv-bar, .has-chapters .wv-bar { opacity: 1; }
}
.wv-btn {
  flex: none; width: 36px; height: 36px; border-radius: var(--radius-sm); border: none; cursor: pointer; display: flex; align-items: center;
  justify-content: center; color: var(--c-paper); background: rgba(255, 255, 255, 0.08);
}
.wv-btn:hover { background: var(--c-slate-600); }
.wv-btn:focus-visible { outline: 2px solid var(--c-brass); outline-offset: 1px; }
.wv-track { position: relative; flex: 1; min-width: 48px; height: 28px; cursor: pointer; touch-action: none; outline: none; }
.wv-track::before {
  content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 5px; margin-top: -2.5px; border-radius: 3px;
  background: rgba(244, 241, 235, 0.25);
}
.wv-track:focus-visible::before { box-shadow: 0 0 0 2px var(--c-brass); }
.wv-fill {
  position: absolute; left: 0; top: 50%; height: 5px; margin-top: -2.5px; border-radius: 3px; background: var(--c-brass);
  pointer-events: none;
}
.wv-knob {
  position: absolute; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: var(--c-paper);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5); pointer-events: none;
}
/* key moments: Ponder-like notches */
.wv-mark {
  position: absolute; top: 50%; width: 16px; height: 24px; margin: -12px 0 0 -8px; padding: 0; border: none; background: none; cursor: pointer;
}
.wv-mark::after {
  content: ''; position: absolute; left: 6px; top: 3px; width: 4px; height: 18px; border-radius: 2px;
  background: var(--c-paper); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
}
.wv-mark.done::after { background: var(--c-brass); }
/* larger invisible hit area (the visible notch stays 4px wide): easier to hit with a finger */
.wv-mark::before { content: ''; position: absolute; inset: -10px -8px; }
.wv-mark:hover::after, .wv-mark:focus-visible::after { transform: scaleY(1.2); background: var(--c-brass-hover); }
.wv-mark:focus-visible { outline: none; }
.wv-time { flex: none; font-family: var(--font-mono); font-size: var(--fs-xs); color: var(--c-paper); font-variant-numeric: tabular-nums; padding: 0 var(--space-1); }
/* small players (video floated beside the text): drop the clock, the chapter list below gives the times */
@container (max-width: 330px) {
  .wv-time { display: none; }
  .wv-bar { gap: 2px; padding: var(--space-1); }
}
@media (pointer: coarse) {
  .wv-btn { width: var(--tap); height: var(--tap); }
  .wv-track { height: var(--tap); }
}

/* Ponder overlays (the in-game look: dark violet bubbles, kept on purpose) */
.wv-bubble {
  position: absolute; max-width: 46%; padding: 0.45rem 0.65rem; border-radius: 4px; pointer-events: none; z-index: 3;
  background: rgba(16, 12, 24, 0.9); border: 2px solid var(--c-ponder); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6), 0 6px 18px rgba(0, 0, 0, 0.4);
}
.wv-bubble p { margin: 0; color: #fff; font-size: clamp(0.75rem, 1.9vw, 0.875rem); line-height: 1.4; text-shadow: 0 1px 0 rgba(0, 0, 0, 0.6); }
.wv-bubble-enter-active, .wv-bubble-leave-active { transition: opacity var(--dur-base), transform var(--dur-base); }
.wv-bubble-enter-from, .wv-bubble-leave-to { opacity: 0; transform: translateY(4px); }
.wv-ctrl {
  position: absolute; transform: translate(-50%, -100%); display: flex; gap: 0.3rem; align-items: center; padding: 0.25rem 0.4rem;
  border-radius: var(--radius-sm); background: rgba(16, 12, 24, 0.88); border: 1px solid rgba(255, 255, 255, 0.25); pointer-events: none; z-index: 3;
}
.wv-ctrl-chip { display: inline-flex; align-items: center; gap: 0.25rem; color: #fff; font-size: 0.75rem; white-space: nowrap; }
.wv-ctrl-chip kbd {
  font-family: var(--font-mono); font-size: 0.75rem; color: var(--c-ink); background: var(--c-paper); border-radius: 4px; padding: 0.05rem 0.4rem;
  box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.25);
}
.wv-ctrl-arrow {
  position: absolute; left: 50%; bottom: -7px; width: 0; height: 0; margin-left: -6px;
  border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 7px solid rgba(16, 12, 24, 0.88);
}

/* loupe */
.wv-loupe { position: absolute; inset: 0; cursor: crosshair; }
.wv-loupe svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.wv-loupe-poly { fill: rgba(227, 182, 90, 0.25); stroke: var(--c-brass); stroke-width: 4; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
.wv-loupe-hint {
  position: absolute; left: 50%; top: var(--space-3); transform: translateX(-50%); padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill);
  font-size: var(--fs-xs); color: var(--c-paper); background: rgba(44, 54, 64, 0.9); white-space: nowrap; pointer-events: none;
}
.wv-loupe-card {
  position: absolute; display: flex; gap: var(--space-2); align-items: center; padding: var(--space-2) var(--space-3) var(--space-2) var(--space-2);
  border-radius: var(--radius-sm); background: var(--c-slate-900); border: 1px solid var(--c-brass); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45); max-width: 70%;
}
.wv-loupe-card img { width: 40px; height: 40px; flex: none; }
.wv-loupe-card span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wv-loupe-card strong { color: var(--c-paper); font-size: var(--fs-sm); }
.wv-loupe-card a { color: var(--c-brass); font-size: var(--fs-xs); text-decoration: none; }
.wv-loupe-card small { color: var(--c-mist); font-size: var(--fs-xs); }
.wv-loupe-btn.on { background: var(--c-brass); color: var(--c-brass-ink); }

.wiki-video figcaption { color: var(--color-text-muted); font-size: var(--fs-sm); line-height: var(--lh-snug); margin-top: var(--space-2); }

.wv-chapters { list-style: none; display: grid; gap: var(--space-1); margin-top: var(--space-3); }
.wv-chapters button {
  width: 100%; min-height: 40px; display: flex; align-items: center; gap: var(--space-3); padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2);
  border-radius: var(--radius-sm); cursor: pointer; text-align: left; color: var(--color-text); background: var(--color-surface);
  border: 1px solid var(--color-border); transition: border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out);
}
.wv-chapters button:hover { border-color: var(--color-accent); }
.wv-chapters button.active { border-color: var(--color-accent); box-shadow: inset 3px 0 0 var(--color-accent); }
.wv-chap-num {
  flex: none; width: 1.5rem; height: 1.5rem; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-bold); color: var(--color-text); background: var(--color-surface-muted);
}
.wv-chapters button.active .wv-chap-num { background: var(--c-copper); color: var(--c-white); }
.wv-chap-label { flex: 1; font-size: var(--fs-sm); line-height: var(--lh-snug); }
.wv-chap-time { font-family: var(--font-mono); font-size: var(--fs-xs); color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
@media (pointer: coarse) { .wv-chapters button { min-height: var(--tap); } }
</style>
