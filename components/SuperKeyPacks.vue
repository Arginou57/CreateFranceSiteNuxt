<template>
  <!-- "Super clefs" tab of /boutique (one-time packs, server/utils/shopPacks.ts, owner 2026-12-09): 1 Super clef = 1
       Caisse Prestige opening in game (Ranks PremiumCrateService), credited by Ranks SuperKeyService through the web
       store link. Products first, then what the crate holds. -->
  <div class="shop-family keys">
    <header class="shop-family__head">
      <p class="eyebrow">{{ t('shop2.bombs.eyebrow') }}</p>
      <h2 class="shop-family__title">{{ t('superKeys.title') }}</h2>
      <p class="shop-family__lead">{{ t('superKeys.lead') }} <a href="#superclefs-contenu" class="lead-link" @click.prevent="toContents">{{ t('shop3.keysContentsLink') }}</a></p>
    </header>

    <ShopPackPicker v-model="keySize" :packs="packs" :label="t('shop3.keysPacksLabel')">
      <!-- decorative: 1, 2 or 3 keys fanned out, the count is in the pack name -->
      <template #scene="{ index }">
        <span class="key-glow">
          <span class="fan" :class="`fan-${index + 1}`">
            <img v-for="i in index + 1" :key="i" src="/images/superclef/superclef-160.webp" alt="" width="88" height="88" class="key" loading="lazy" decoding="async">
          </span>
        </span>
      </template>
    </ShopPackPicker>

    <ShopCheckout kind="superkey" :pack-id="chosen.id" :item="chosenLabel" :price="chosen.price" class="shop-family__checkout" />

    <h3 id="superclefs-contenu" class="shop-sub-title">{{ t('superKeys.contentsTitle') }}</h3>
    <ul class="contents">
      <li v-for="c in contents" :key="c.title" class="content">
        <span class="content-icon" aria-hidden="true">{{ c.icon }}</span>
        <span class="content-title">{{ c.title }}</span>
        <span class="content-text">{{ c.text }}</span>
      </li>
    </ul>
    <p class="no-dup">{{ t('superKeys.noDup') }}</p>
    <p class="shop-family__note">{{ t('superKeys.note') }}</p>
  </div>
</template>

<script setup lang="ts">
const { t, tm, rt, locale } = useI18n()
const { keySize } = useShopState()
// the address keeps #superclefs (the tab), the page only scrolls
const toContents = () => document.getElementById('superclefs-contenu')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

// same ids and prices as server/utils/shopPacks.ts (the server decides the amount anyway):
// 1, 3 + 1 offered, 10 + 4 offered; the price counts the bought ones only
const SIZES = [
  { paid: 1, free: 0, price: 0.99 },
  { paid: 3, free: 1, price: 2.99 },
  { paid: 10, free: 4, price: 9.99 },
]
const num = (n: number) => (locale.value === 'en' ? n.toFixed(2) : n.toFixed(2).replace('.', ','))
const packs = computed(() => SIZES.map((z, i) => {
  const count = z.paid + z.free
  return {
    id: `superclef-${count}`,
    name: t('superKeys.packName', { n: z.paid }, z.paid),
    free: z.free ? t('bombs.free', { n: z.free }, z.free) : '',
    price: t('grades.price', { price: num(z.price) }),
    unit: t('superKeys.unit', { price: num(z.price / count) }),
    // honest badges: 3 + 1 is 25 % off, 10 + 4 has the lowest price per key
    badge: i === 1 ? t('shop3.goodDeal') : i === 2 ? t('bombs.best') : '',
  }
}))
const chosen = computed(() => packs.value[keySize.value] ?? packs.value[1])
// "3 Super clefs + 1 offerte"
const chosenLabel = computed(() => `${chosen.value.name}${chosen.value.free ? ' ' + chosen.value.free : ''}`)

const contents = computed(() => (tm('superKeys.contents') as unknown as Record<string, unknown>[]).map((c) => ({
  icon: rt(c.icon as any), title: rt(c.title as any), text: rt(c.text as any),
})))
</script>

<style scoped>
/* violet of the Super clef in game (Ranks SuperKeyService.COLOR #C77DFF), only on the key scenes */
.keys { --key-violet: #c77dff; }

.lead-link { font-weight: var(--fw-semibold); color: var(--color-link); white-space: nowrap; }
.lead-link:hover { color: var(--color-link-hover); }

/* the picker's slate scene, with a violet glow behind the keys */
.key-glow {
  display: grid; place-items: center; width: 100%; height: 100%;
  background: radial-gradient(circle at 50% 55%, color-mix(in srgb, var(--key-violet) 30%, transparent) 0, transparent 62%);
}
/* the keys are pixel art (16 x 16 in game): never smoothed */
.fan { position: relative; display: block; width: 88px; height: 88px; }
.key { position: absolute; inset: 0; width: 88px; height: 88px; image-rendering: pixelated; filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.45)); }
.fan-2 .key:nth-child(1) { transform: translateX(-20px) rotate(-14deg); }
.fan-2 .key:nth-child(2) { transform: translateX(16px) rotate(8deg); }
.fan-3 .key:nth-child(1) { transform: translateX(-34px) rotate(-20deg); }
.fan-3 .key:nth-child(2) { transform: translateY(-6px); }
.fan-3 .key:nth-child(3) { transform: translateX(34px) rotate(16deg); }

/* ---- what the Caisse Prestige holds ---- */
.contents {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4);
}
.content {
  display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-md); background: var(--c-white); border: 1px solid var(--color-border);
  border-top: 3px solid var(--key-violet);
}
.content-icon { font-size: 1.6rem; line-height: 1; }
.content-title {
  font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-lg);
  text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
.content-text { font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted); }
.no-dup {
  max-width: var(--prose); margin: var(--space-4) 0 0; padding: var(--space-3) var(--space-4);
  font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text);
  border-left: 3px solid var(--key-violet); background: var(--c-white); border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

/* phones: the scene is a 76 px square (ShopPackPicker), the fan shrinks with it */
@media (max-width: 767px) {
  .fan, .key { width: 44px; height: 44px; }
  .fan-2 .key:nth-child(1) { transform: translateX(-10px) rotate(-14deg); }
  .fan-2 .key:nth-child(2) { transform: translateX(8px) rotate(8deg); }
  .fan-3 .key:nth-child(1) { transform: translateX(-16px) rotate(-20deg); }
  .fan-3 .key:nth-child(3) { transform: translateX(16px) rotate(16deg); }
}
@media (max-width: 479px) {
  .contents { grid-template-columns: minmax(0, 1fr); }
  .content { padding: var(--space-4); }
}
</style>
