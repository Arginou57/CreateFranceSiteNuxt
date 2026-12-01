<!--
  GearCanvas: STATIC decorative gears for a dark band (theme D: no permanently spinning gears, no physics loop).
  It used to be a full-screen canvas animated on every page; it is no longer in app.vue. Drop it into a dark section
  if you want the brass gear motif (the parent must be position: relative; the gears sit behind the content).

  Props
    opacity   number, default 0.12 (stroke opacity of the brass outlines)
    side      'right' (default) | 'left'   (which side of the band the gear cluster sits on)
  Example
    <section class="hero surface-dark" style="position: relative">
      <GearCanvas side="right" />
      ...
    </section>
-->
<template>
  <svg
    class="gear-deco"
    :class="`gear-deco--${side}`"
    viewBox="0 0 400 400"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
  >
    <g fill="none" :stroke="'#E3B65A'" :stroke-opacity="opacity" stroke-width="2">
      <g v-for="(g, i) in gears" :key="i" :transform="`translate(${g.x} ${g.y}) rotate(${g.rot})`">
        <path :d="g.path" />
        <circle :r="g.r * 0.3" />
        <circle :r="g.r * 0.08" :fill="'#E3B65A'" :fill-opacity="opacity" />
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ opacity?: number; side?: 'left' | 'right' }>(), { opacity: 0.12, side: 'right' })

// deterministic gear outlines (same on server and client, no hydration mismatch)
function gearPath(r: number, teeth: number): string {
  const inner = r * 0.8
  const pts: string[] = []
  for (let i = 0; i < teeth; i++) {
    const a = (k: number) => ((i + k) / teeth) * Math.PI * 2
    const p = (rad: number, ang: number) => `${(Math.cos(ang) * rad).toFixed(2)} ${(Math.sin(ang) * rad).toFixed(2)}`
    pts.push(`${i === 0 ? 'M' : 'L'}${p(inner, a(0))}`, `L${p(r, a(0.15))}`, `L${p(r, a(0.35))}`, `L${p(inner, a(0.5))}`)
  }
  return pts.join(' ') + ' Z'
}

const gears = [
  { x: 250, y: 150, r: 110, teeth: 18, rot: 4 },
  { x: 345, y: 290, r: 62, teeth: 11, rot: 12 },
  { x: 140, y: 300, r: 48, teeth: 9, rot: 0 },
].map((g) => ({ ...g, path: gearPath(g.r, g.teeth) }))
</script>

<style scoped>
.gear-deco {
  position: absolute; top: 0; bottom: 0; width: min(520px, 60%); height: 100%;
  pointer-events: none; z-index: 0;
}
.gear-deco--right { right: 0; }
.gear-deco--left { left: 0; transform: scaleX(-1); }
</style>
