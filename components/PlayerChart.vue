<!--
  Players-online history (server/api/player-history.ts), opened from the home stats band. A modal dialog:
  Escape or the backdrop closes it, the focus goes to the close button on open (the opener gets it back on close).
-->
<template>
  <Teleport to="body">
    <div class="chart-overlay" @click.self="$emit('close')">
      <div
        ref="dialogRef"
        class="chart-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-chart-title"
        @keydown="onKeydown"
      >
        <div class="chart-head">
          <h2 id="player-chart-title" class="chart-title">{{ t('chart.title') }}</h2>
          <button ref="closeRef" type="button" class="chart-close" :aria-label="t('chart.close')" @click="$emit('close')">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div class="chart-range-bar" role="group" :aria-label="t('chart.title')">
          <button
            v-for="r in ranges"
            :key="r.key"
            type="button"
            class="chart-range-btn"
            :class="{ active: activeRange === r.key }"
            :aria-pressed="activeRange === r.key"
            @click="setRange(r.key)"
          >{{ t(r.label) }}</button>
        </div>
        <div class="chart-container">
          <canvas ref="canvasRef" role="img" :aria-label="summary || t('chart.title')" :aria-describedby="summary ? 'player-chart-summary' : undefined"></canvas>
        </div>
        <!-- the numbers of the drawn curve, for screen readers (the canvas itself is only a picture) -->
        <p id="player-chart-summary" class="sr-only" aria-live="polite">{{ summary }}</p>
        <p v-if="noData" class="chart-empty">{{ t('chart.empty') }}</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

interface PlayerRecord {
  time: number
  players: number
}

type RangeKey = '24h' | '7d' | '30d'

const ranges = [
  { key: '24h' as RangeKey, label: 'chart.range24h', ms: 24 * 60 * 60 * 1000 },
  { key: '7d' as RangeKey, label: 'chart.range7d', ms: 7 * 24 * 60 * 60 * 1000 },
  { key: '30d' as RangeKey, label: 'chart.range30d', ms: 30 * 24 * 60 * 60 * 1000 },
]

// theme D colours (white card): copper line, sand grid, muted ink labels
const COLORS = {
  line: '#B4552A',
  area: 'rgba(180, 85, 42, 0.14)',
  grid: '#ECE7DD',
  label: '#5E6670',
  pointRing: '#FFFFFF',
}

const canvasRef = ref<HTMLCanvasElement | null>(null)
const dialogRef = ref<HTMLElement | null>(null)
const closeRef = ref<HTMLButtonElement | null>(null)
const noData = ref(false)
const summary = ref('')
const activeRange = ref<RangeKey>('24h')
let allData: PlayerRecord[] = []

function filterData(data: PlayerRecord[], rangeKey: RangeKey): PlayerRecord[] {
  const range = ranges.find(r => r.key === rangeKey)!
  const cutoff = Date.now() - range.ms
  return data.filter(d => d.time >= cutoff)
}

function formatXLabel(time: number, rangeKey: RangeKey): string {
  const date = new Date(time)
  if (rangeKey === '24h') {
    return `${date.getHours()}h`
  }
  return `${date.getDate()}/${date.getMonth() + 1}`
}

function getXLabelKey(time: number, rangeKey: RangeKey): string {
  const date = new Date(time)
  if (rangeKey === '24h') {
    return `${date.getHours()}`
  }
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function getGapThreshold(rangeKey: RangeKey): number {
  // Seuil pour considérer un trou dans les données (pas de trait diagonal)
  if (rangeKey === '24h') return 5 * 60 * 1000       // 5 min
  if (rangeKey === '7d') return 30 * 60 * 1000        // 30 min
  return 2 * 60 * 60 * 1000                            // 2h
}

function splitSegments(data: PlayerRecord[], gapThreshold: number): PlayerRecord[][] {
  if (data.length === 0) return []
  const segments: PlayerRecord[][] = [[data[0]]]
  for (let i = 1; i < data.length; i++) {
    if (data[i].time - data[i - 1].time > gapThreshold) {
      segments.push([data[i]])
    } else {
      segments[segments.length - 1].push(data[i])
    }
  }
  return segments
}

function drawChart(canvas: HTMLCanvasElement, data: PlayerRecord[], rangeKey: RangeKey) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dpr = window.devicePixelRatio || 1
  const rect = canvas.getBoundingClientRect()
  canvas.width = rect.width * dpr
  canvas.height = rect.height * dpr
  ctx.scale(dpr, dpr)

  const w = rect.width
  const h = rect.height
  const pad = { top: 20, right: 20, bottom: 35, left: 40 }
  const chartW = w - pad.left - pad.right
  const chartH = h - pad.top - pad.bottom

  ctx.clearRect(0, 0, w, h)

  if (data.length < 2) {
    noData.value = true
    summary.value = ''
    return
  }
  noData.value = false
  {
    const values = data.map((d) => d.players)
    const range = ranges.find((r) => r.key === rangeKey)!
    summary.value = t('chart.summary', {
      range: t(range.label),
      max: Math.max(...values),
      avg: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
    })
  }

  const maxPlayers = Math.max(...data.map(d => d.players), 1)
  const yMax = Math.ceil(maxPlayers * 1.2) || 1
  const timeMin = data[0].time
  const timeMax = data[data.length - 1].time
  const timeRange = timeMax - timeMin || 1

  const toX = (t: number) => pad.left + ((t - timeMin) / timeRange) * chartW
  const toY = (p: number) => pad.top + chartH - (p / yMax) * chartH

  // Grille horizontale
  ctx.strokeStyle = COLORS.grid
  ctx.lineWidth = 1
  const ySteps = 4
  for (let i = 0; i <= ySteps; i++) {
    const y = pad.top + (i / ySteps) * chartH
    ctx.beginPath()
    ctx.moveTo(pad.left, y)
    ctx.lineTo(pad.left + chartW, y)
    ctx.stroke()
  }

  // Labels Y
  ctx.fillStyle = COLORS.label
  ctx.font = '12px "IBM Plex Sans", system-ui, sans-serif'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= ySteps; i++) {
    const val = Math.round(yMax * (1 - i / ySteps))
    const y = pad.top + (i / ySteps) * chartH
    ctx.fillText(String(val), pad.left - 8, y)
  }

  // Labels X
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const seenKeys = new Set<string>()
  const labelPositions: { x: number; label: string }[] = []
  for (const d of data) {
    const key = getXLabelKey(d.time, rangeKey)
    if (seenKeys.has(key)) continue
    seenKeys.add(key)
    labelPositions.push({ x: toX(d.time), label: formatXLabel(d.time, rangeKey) })
  }
  const maxLabels = 8
  const step = Math.max(1, Math.floor(labelPositions.length / maxLabels))
  for (let i = 0; i < labelPositions.length; i++) {
    if (i % step !== 0) continue
    ctx.fillText(labelPositions[i].label, labelPositions[i].x, pad.top + chartH + 8)
  }

  // Découper les données en segments (couper aux trous)
  const gapThreshold = getGapThreshold(rangeKey)
  const segments = splitSegments(data, gapThreshold)

  // Dessiner chaque segment séparément (pas de trait diagonal entre segments)
  for (const seg of segments) {
    if (seg.length < 2) continue

    // Aire sous la courbe (aplat léger)
    ctx.beginPath()
    ctx.moveTo(toX(seg[0].time), toY(0))
    for (const d of seg) {
      ctx.lineTo(toX(d.time), toY(d.players))
    }
    ctx.lineTo(toX(seg[seg.length - 1].time), toY(0))
    ctx.closePath()
    ctx.fillStyle = COLORS.area
    ctx.fill()

    // Ligne de la courbe pour ce segment
    ctx.beginPath()
    ctx.moveTo(toX(seg[0].time), toY(seg[0].players))
    for (let i = 1; i < seg.length; i++) {
      ctx.lineTo(toX(seg[i].time), toY(seg[i].players))
    }
    ctx.strokeStyle = COLORS.line
    ctx.lineWidth = 2.5
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  // Points : uniquement sur la vue 1 mois (trop chargé sur 24h/7j)
  if (rangeKey === '30d') {
    const maxPoints = 60
    const pointStep = Math.max(1, Math.floor(data.length / maxPoints))
    for (let i = 0; i < data.length; i++) {
      if (i % pointStep !== 0 && i !== data.length - 1) continue
      const d = data[i]
      ctx.beginPath()
      ctx.arc(toX(d.time), toY(d.players), 3, 0, Math.PI * 2)
      ctx.fillStyle = COLORS.line
      ctx.fill()
      ctx.strokeStyle = COLORS.pointRing
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }
}

function redraw() {
  if (!canvasRef.value) return
  const filtered = filterData(allData, activeRange.value)
  drawChart(canvasRef.value, filtered, activeRange.value)
}

function setRange(key: RangeKey) {
  activeRange.value = key
  redraw()
}

async function loadAndDraw() {
  try {
    allData = await $fetch<PlayerRecord[]>('/api/player-history')
    redraw()
  } catch {
    noData.value = true
  }
}

// Escape closes; Tab stays inside the dialog
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
    return
  }
  if (e.key !== 'Tab' || !dialogRef.value) return
  const items = Array.from(dialogRef.value.querySelectorAll<HTMLElement>('button:not([disabled])'))
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}

onMounted(() => {
  document.body.style.overflow = 'hidden'
  closeRef.value?.focus()
  loadAndDraw()
  window.addEventListener('resize', redraw)
})

onUnmounted(() => {
  document.body.style.overflow = ''
  window.removeEventListener('resize', redraw)
})
</script>

<style scoped>
.chart-overlay {
  position: fixed; inset: 0; z-index: var(--z-modal);
  display: flex; align-items: center; justify-content: center; padding: var(--space-4);
  background: rgba(29, 34, 40, 0.72);
  animation: chart-fade var(--dur-base) var(--ease-out);
}

.chart-modal {
  position: relative; width: 100%; max-width: 640px;
  padding: var(--space-5); border-radius: var(--radius-md);
  background: var(--c-white); color: var(--c-ink); border: 1px solid var(--c-sand-300);
  box-shadow: var(--shadow-raised);
}

.chart-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); margin-bottom: var(--space-4); }
.chart-title {
  font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: 0.02em; color: var(--c-ink);
}
.chart-close {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: var(--tap); height: var(--tap); border-radius: var(--radius-sm);
  background: none; border: 1px solid transparent; color: var(--c-ink-muted); cursor: pointer;
}
.chart-close:hover { color: var(--c-ink); background: var(--c-paper); }
.chart-close:focus-visible, .chart-range-btn:focus-visible { outline: 2px solid var(--c-brass-dark); outline-offset: 2px; }

.chart-range-bar { display: inline-flex; gap: var(--space-1); padding: var(--space-1); margin-bottom: var(--space-4); border-radius: var(--radius-sm); background: var(--c-paper); }
.chart-range-btn {
  min-height: 36px; padding: 0 var(--space-4); border-radius: calc(var(--radius-sm) - 2px); border: 0;
  background: none; color: var(--c-ink-muted); font: inherit; font-size: var(--fs-sm); font-weight: var(--fw-semibold); cursor: pointer;
}
@media (pointer: coarse) { .chart-range-btn { min-height: var(--tap); } }
.chart-range-btn:hover { color: var(--c-ink); }
.chart-range-btn.active { background: var(--c-white); color: var(--c-copper-dark); box-shadow: 0 1px 3px rgba(34, 40, 46, 0.12); }

.chart-container { width: 100%; height: 260px; }
.chart-container canvas { width: 100%; height: 100%; display: block; }

.chart-empty { text-align: center; color: var(--c-ink-muted); font-size: var(--fs-sm); margin-top: var(--space-2); }

@keyframes chart-fade { from { opacity: 0; } to { opacity: 1; } }

@media (max-width: 479px) {
  .chart-modal { padding: var(--space-4); }
  .chart-container { height: 210px; }
}
</style>
