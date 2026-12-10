<template>
  <!-- "Bombes" tab of /boutique (one-time packs, server/utils/shopPacks.ts): a power and a quantity are bought here,
       the kind is chosen in game. Products first, then what the kinds are. -->
  <div class="shop-family bombs">
    <header class="shop-family__head">
      <p class="eyebrow">{{ t('shop2.bombs.eyebrow') }}</p>
      <h2 class="shop-family__title">{{ t('bombs.title') }}</h2>
      <p class="shop-family__lead">{{ t('shop3.bombsLead') }}</p>
    </header>

    <h3 id="bombs-powers-title" class="shop-step"><span class="step-num step-num--sm" aria-hidden="true">1</span>{{ t('shop2.bombs.powersTitle') }}</h3>
    <div class="powers" role="radiogroup" aria-labelledby="bombs-powers-title">
      <button
        v-for="p in POWERS"
        :id="`bombs-power-${p}`"
        :key="p"
        type="button"
        role="radio"
        class="power"
        :class="{ on: bombPower === p }"
        :aria-checked="bombPower === p"
        :tabindex="bombPower === p ? 0 : -1"
        @click="bombPower = p"
        @keydown="onPowerKey"
      >
        <img :src="`/images/bombes/bombe-${p}-1-64.webp`" alt="" width="32" height="32" class="power-icon" loading="lazy" decoding="async">
        <span>{{ t(`bombs.powers.${p}`) }}</span>
      </button>
    </div>
    <p class="power-hint" aria-live="polite">{{ t(`bombs.powerHint.${bombPower}`) }}</p>

    <h3 id="bombs-size-title" class="shop-step"><span class="step-num step-num--sm" aria-hidden="true">2</span>{{ t('shop3.quantity') }}</h3>
    <ShopPackPicker v-model="bombSize" :packs="packs" :label="t('shop3.quantity')">
      <template #scene="{ index }">
        <img :src="`/images/bombes/bombe-${bombPower}-${index + 1}.webp`" alt="" width="150" height="150" class="pack-img" loading="lazy" decoding="async">
      </template>
    </ShopPackPicker>

    <ShopCheckout kind="bomb" :pack-id="chosen.id" :item="chosenLabel" :price="chosen.price" class="shop-family__checkout" />

    <h3 class="shop-sub-title">{{ t('bombs.kindsTitle') }}</h3>
    <ul class="kinds">
      <li v-for="k in kinds" :key="k.title" class="kind">
        <span class="kind-icon" aria-hidden="true">{{ k.icon }}</span>
        <span class="kind-title">{{ k.title }}</span>
        <span class="kind-text">{{ k.text }}</span>
      </li>
    </ul>
    <p class="kinds-example">{{ t('bombs.example') }}</p>
    <p class="shop-family__note">{{ t('bombs.note') }}</p>
  </div>
</template>

<script setup lang="ts">
import type { BombPower } from '~/composables/useShop'

const { t, tm, rt, locale } = useI18n()
const { bombPower, bombSize } = useShopState()

// same ids and prices as server/utils/shopPacks.ts (the server decides the amount anyway)
const POWERS: BombPower[] = ['petite', 'moyenne', 'grosse']
const PRICES: Record<BombPower, [string, string, string]> = {
  petite: ['0.99', '2.99', '9.99'],
  moyenne: ['1.99', '5.99', '19.99'],
  grosse: ['3.99', '11.99', '39.99'],
}
// 1 bomb, 3 + 1 offered, 10 + 4 offered: the price counts the bought ones only
const SIZES = [{ paid: 1, free: 0 }, { paid: 3, free: 1 }, { paid: 10, free: 4 }]
// 2,99 in French, 2.99 in English
const num = (n: number) => (locale.value === 'en' ? n.toFixed(2) : n.toFixed(2).replace('.', ','))
const packs = computed(() => SIZES.map((z, i) => {
  const count = z.paid + z.free
  const price = Number(PRICES[bombPower.value][i])
  return {
    id: `${bombPower.value}-${count}`,
    name: t('bombs.packName', { n: z.paid }, z.paid),
    free: z.free ? t('bombs.free', { n: z.free }, z.free) : '',
    price: t('grades.price', { price: num(price) }),
    unit: t('bombs.unit', { price: num(price / count) }),
    // honest badges: 3 + 1 is 25 % off, 10 + 4 has the lowest price per bomb
    badge: i === 1 ? t('shop3.goodDeal') : i === 2 ? t('bombs.best') : '',
  }
}))
const chosen = computed(() => packs.value[bombSize.value] ?? packs.value[1])
// "3 bombes + 1 offerte · Moyenne +75 %"
const chosenLabel = computed(() => `${chosen.value.name}${chosen.value.free ? ' ' + chosen.value.free : ''} · ${t(`bombs.powers.${bombPower.value}`)}`)

const kinds = computed(() => (tm('bombs.kinds') as unknown as Record<string, unknown>[]).map((k) => ({
  icon: rt(k.icon as any), title: rt(k.title as any), text: rt(k.text as any),
})))

// arrow keys, Home and End move between the three powers (WAI-ARIA radio group)
function onPowerKey(e: KeyboardEvent) {
  const i = POWERS.indexOf(bombPower.value)
  const keys: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: POWERS.length - 1 }
  const next = keys[e.key]
  if (next === undefined) return
  e.preventDefault()
  bombPower.value = POWERS[(next + POWERS.length) % POWERS.length]
  nextTick(() => document.getElementById(`bombs-power-${bombPower.value}`)?.focus())
}
</script>

<style scoped>
/* ---- power choice (segmented control) ---- */
.powers {
  display: flex; width: fit-content; max-width: 100%; gap: var(--space-1); padding: var(--space-1); border-radius: var(--radius-md);
  background: var(--c-paper-200); border: 1px solid var(--color-border);
}
.power {
  display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--tap);
  padding: var(--space-1) var(--space-4) var(--space-1) var(--space-2); border-radius: var(--radius-sm);
  border: 1px solid transparent; background: transparent; color: var(--color-text);
  font-family: var(--font-heading); font-size: var(--fs-md); font-weight: var(--fw-bold); letter-spacing: 0.02em;
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}
.power:hover:not(.on) { background: var(--c-white); border-color: var(--color-border); }
.power.on { background: var(--c-slate-900); color: var(--c-paper); border-color: var(--c-slate-900); }
.power.on:focus-visible { outline-color: var(--c-brass-dark); }
.power-icon { width: 32px; height: 32px; object-fit: contain; flex: none; }
/* reserved height (no jump when the power changes): one line on wide screens, up to three on phones */
.power-hint { max-width: 62ch; margin: calc(-1 * var(--space-2)) 0 0; min-height: 1.6em; font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted); }

.pack-img { width: 128px; height: 128px; object-fit: contain; filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.4)); }

/* ---- the four kinds (chosen in game) ---- */
.kinds {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4);
}
.kind {
  display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-md); background: var(--c-white); border: 1px solid var(--color-border);
  border-top: 3px solid var(--c-copper);
}
.kind-icon { font-size: 1.6rem; line-height: 1; }
.kind-title {
  font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-lg);
  text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
.kind-text { font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted); }
.kinds-example {
  max-width: var(--prose); margin: var(--space-4) 0 0; padding: var(--space-3) var(--space-4);
  font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text);
  border-left: 3px solid var(--c-brass); background: var(--c-white); border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

@media (max-width: 767px) {
  .powers { width: 100%; }
  .power {
    flex: 1; flex-direction: column; justify-content: center; gap: 2px; padding: var(--space-2) var(--space-1);
    font-size: var(--fs-sm); text-align: center; line-height: 1.15;
  }
  .pack-img { width: 64px; height: 64px; }
  .power-hint { min-height: 4.8em; }
}
@media (max-width: 479px) {
  .kinds { grid-template-columns: minmax(0, 1fr); }
  .kind { padding: var(--space-4); }
}
</style>
