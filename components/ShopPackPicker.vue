<template>
  <!-- the three packs of a family as a radio group (owner 2026-12-10: pick a card, then one PayPal button below,
       components/ShopCheckout.vue). Arrow keys move the choice (WAI-ARIA radio group). -->
  <div class="picker" role="radiogroup" :aria-label="label">
    <button
      v-for="(p, i) in packs"
      :key="p.id"
      ref="cards"
      type="button"
      role="radio"
      class="pick"
      :class="{ on: modelValue === i }"
      :aria-checked="modelValue === i"
      :tabindex="modelValue === i ? 0 : -1"
      @click="emit('update:modelValue', i)"
      @keydown="onKey"
    >
      <span v-if="p.badge" class="pick-badge">{{ p.badge }}</span>
      <span class="pick-scene" aria-hidden="true"><slot name="scene" :pack="p" :index="i" /></span>
      <span class="pick-body">
        <span class="pick-name">{{ p.name }}</span>
        <span class="pick-free-slot"><span v-if="p.free" class="pick-free">{{ p.free }}</span></span>
        <span class="pick-price">{{ p.price }}</span>
        <span class="pick-unit">{{ p.unit }}</span>
      </span>
      <span class="pick-dot" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  packs: { id: string; name: string; free?: string; price: string; unit: string; badge?: string }[]
  modelValue: number
  label: string
}>()
const emit = defineEmits<{ 'update:modelValue': [number] }>()
const cards = ref<HTMLButtonElement[]>([])

function onKey(e: KeyboardEvent) {
  const n = props.packs.length
  const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
  let next: number | undefined
  if (e.key in moves) next = (props.modelValue + moves[e.key] + n) % n
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  if (next === undefined) return
  e.preventDefault()
  emit('update:modelValue', next)
  nextTick(() => cards.value[next!]?.focus())
}
</script>

<style scoped>
.picker { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); }
.pick {
  position: relative; display: flex; flex-direction: column; overflow: hidden; padding: 0; text-align: center;
  font: inherit; color: var(--color-text); cursor: pointer;
  border-radius: var(--radius-md); background: var(--c-white); border: 1px solid var(--color-border); box-shadow: var(--shadow-card);
  transition: border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out);
}
.pick:hover { border-color: var(--c-ink-muted); }
/* chosen: copper frame (same "featured" treatment as the grade cards) + a soft lift */
.pick.on { border-color: var(--c-copper); box-shadow: inset 0 0 0 2px var(--c-copper), var(--shadow-raised, 0 8px 20px rgba(34, 40, 46, 0.14)); }
.pick:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 3px; }
.pick-badge {
  position: absolute; z-index: 2; top: var(--space-3); right: var(--space-3);
  padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill); background: var(--c-brass); color: var(--c-brass-ink);
  font-size: var(--fs-xs); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.pick-scene {
  display: grid; place-items: center; height: 150px;
  background: var(--c-slate-900); border-bottom: 1px solid var(--c-slate-700);
}
.pick-body { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); padding: var(--space-4) var(--space-4) var(--space-5); flex: 1; }
.pick-name {
  font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); line-height: 1.1;
  text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
/* same height with or without the "+ n offered" chip: prices stay aligned */
.pick-free-slot { display: flex; align-items: center; min-height: 28px; }
.pick-free {
  padding: 2px var(--space-3); border-radius: var(--radius-pill);
  font-size: var(--fs-sm); font-weight: var(--fw-bold); color: var(--color-success);
  background: var(--c-emerald-50); border: 1px solid var(--c-emerald-200);
}
.pick-price { font-family: var(--font-heading); font-size: 2.25rem; font-weight: var(--fw-black); line-height: 1.1; color: var(--c-copper); }
.pick-unit { font-size: var(--fs-sm); color: var(--color-text-muted); }
/* radio mark, bottom centre */
.pick-dot {
  width: 22px; height: 22px; margin: 0 auto var(--space-4); border-radius: 50%; border: 2px solid var(--color-text-muted);
  display: grid; place-items: center; flex: none;
}
.pick.on .pick-dot { border-color: var(--c-copper); }
.pick.on .pick-dot::after { content: ''; width: 12px; height: 12px; border-radius: 50%; background: var(--c-copper); }

/* phones: one compact row per pack (scene | name | price) so the three fit on one screen */
@media (max-width: 767px) {
  .picker { grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
  .pick { flex-direction: row; align-items: center; text-align: left; overflow: visible; }
  .pick-scene { width: 76px; height: 76px; flex: none; margin: var(--space-2); border: none; border-radius: var(--radius-sm); overflow: hidden; }
  .pick-body {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'name price' 'free unit';
    align-items: center; column-gap: var(--space-3); row-gap: 2px; padding: var(--space-3) var(--space-3) var(--space-3) var(--space-1);
  }
  .pick-name { grid-area: name; font-size: var(--fs-md); }
  .pick-free-slot { grid-area: free; min-height: 0; }
  .pick-free { font-size: var(--fs-xs); padding: 0 var(--space-2); }
  .pick-price { grid-area: price; font-size: 1.6rem; text-align: right; }
  .pick-unit { grid-area: unit; font-size: var(--fs-xs); text-align: right; }
  .pick-dot { display: none; }
  .pick-badge { top: -10px; right: var(--space-3); padding: 2px var(--space-2); }
}
</style>
