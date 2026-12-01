<template>
  <!-- one-time packs of resource bombs (server/utils/shopPacks.ts): a power is bought, the kind is chosen in game -->
  <section id="bombes" class="bombs">
    <h2 class="bombs-title">✹ {{ t('bombs.title') }}</h2>
    <p class="bombs-lead">{{ t('bombs.lead') }}</p>
    <p class="kinds-title">{{ t('bombs.kindsTitle') }}</p>
    <div class="kinds">
      <div v-for="k in kinds" :key="k.title" class="kind">
        <span class="kind-icon" aria-hidden="true">{{ k.icon }}</span>
        <span class="kind-title">{{ k.title }}</span>
        <span class="kind-text">{{ k.text }}</span>
      </div>
    </div>
    <p class="kinds-example">{{ t('bombs.example') }}</p>

    <div class="powers" role="tablist" :aria-label="t('bombs.title')">
      <button
        v-for="p in POWERS"
        :key="p"
        type="button"
        role="tab"
        class="power"
        :class="[p, { on: power === p }]"
        :aria-selected="power === p"
        @click="power = p"
      >
        <img :src="`/images/bombes/bombe-${p}-1.webp`" alt="" width="26" height="26" class="power-icon">
        {{ t(`bombs.powers.${p}`) }}
      </button>
    </div>
    <p class="power-hint">{{ t(`bombs.powerHint.${power}`) }}</p>

    <div class="waivers" :class="{ invalid: waiverError }">
      <label><input v-model="immediate" type="checkbox" @change="waiverError = false"> <span>{{ t('bombs.immediate') }}</span></label>
      <label><input v-model="waiver" type="checkbox" @change="waiverError = false"> <span>{{ t('bombs.waiver') }}</span></label>
      <span v-if="waiverError" class="err" role="alert">{{ t('bombs.waiverError') }}</span>
    </div>

    <template v-for="p in POWERS" :key="p">
      <div v-show="power === p" class="packs">
        <div v-for="k in packsOf(p)" :key="k.id" class="pack" :class="{ best: k.best }">
          <span v-if="k.best" class="pack-badge">{{ t('bombs.best') }}</span>
          <img :src="`/images/bombes/bombe-${p}-${k.level}.webp`" :alt="t(`bombs.powers.${p}`)" width="150" height="150" class="pack-img" loading="lazy">
          <span class="pack-name">{{ t('bombs.packName', { n: k.paid }, k.paid) }}</span>
          <span v-if="k.free" class="pack-free">{{ t('bombs.free', { n: k.free }, k.free) }}</span>
          <span class="pack-price">{{ price(k.price) }} €</span>
          <span class="pack-unit">{{ t('bombs.unit', { price: price((Number(k.price) / k.bombs).toFixed(2)) }) }}</span>
          <div v-if="done[k.id]" class="pack-thanks" role="status">{{ done[k.id] }}</div>
          <div v-else :id="`paypal-pack-${k.id}`" class="pack-paypal" />
        </div>
      </div>
    </template>
    <p class="bombs-note">{{ t('bombs.note') }}</p>
  </section>
</template>

<script setup lang="ts">
const { t, tm, rt, locale } = useI18n()
const pseudo = useState('grade-pseudo', () => '')
const pseudoError = useState('grade-pseudo-error', () => false)
const consent = useState('grade-consent', () => false)
const consentError = useState('grade-consent-error', () => false)
const immediate = ref(false)
const waiver = ref(false)
const waiverError = ref(false)
const done = reactive<Record<string, string>>({})
const PSEUDO_RE = /^[A-Za-z0-9_]{3,16}$/

// same ids and prices as server/utils/shopPacks.ts (the server decides the amount anyway)
type Power = 'petite' | 'moyenne' | 'grosse'
const POWERS: Power[] = ['petite', 'moyenne', 'grosse']
const PRICES: Record<Power, [string, string, string]> = {
  petite: ['0.99', '2.99', '9.99'],
  moyenne: ['1.99', '5.99', '19.99'],
  grosse: ['3.99', '11.99', '39.99'],
}
// 1 bomb, 3 + 1 offered, 10 + 4 offered: the price counts the bought ones only
const SIZES = [{ paid: 1, free: 0 }, { paid: 3, free: 1 }, { paid: 10, free: 4 }]
const packsOf = (p: Power) => SIZES.map((z, i) => ({
  id: `${p}-${z.paid + z.free}`, paid: z.paid, free: z.free, bombs: z.paid + z.free, price: PRICES[p][i], best: i === 2, level: i + 1,
}))
const power = ref<Power>('moyenne')
const kinds = computed(() => (tm('bombs.kinds') as unknown as Record<string, unknown>[]).map((k) => ({
  icon: rt(k.icon as any), title: rt(k.title as any), text: rt(k.text as any),
})))
const price = (p: string) => (locale.value === 'en' ? p : p.replace('.', ','))

/** Blocks the PayPal window until the pseudo and the three boxes are there (scrolls to what is missing). */
function ready(): boolean {
  if (!PSEUDO_RE.test(pseudo.value)) {
    pseudoError.value = true
    document.querySelector('.pseudo-field input')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return false
  }
  if (!consent.value) {
    consentError.value = true
    document.querySelector('.consent')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return false
  }
  if (!immediate.value || !waiver.value) {
    waiverError.value = true
    document.querySelector('.waivers')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return false
  }
  return true
}

// PayPal buttons of a power are drawn the first time its tab is shown (hidden containers measure 0 px)
const rendered = new Set<Power>()
let sdk: any = null
function renderPower(p: Power) {
  if (!sdk || rendered.has(p)) return
  rendered.add(p)
  nextTick(() => {
    for (const k of packsOf(p)) {
      sdk.Buttons({
        style: { shape: 'rect', color: 'gold', layout: 'vertical', label: 'pay', height: 40 },
        onClick: (_d: any, actions: any) => (ready() ? actions.resolve() : actions.reject()),
        createOrder: async () => (await $fetch<{ id: string }>('/api/shop/order', {
          method: 'POST', body: { pack: k.id, pseudo: pseudo.value, consent: consent.value, immediate: immediate.value, waiver: waiver.value },
        })).id,
        onApprove: async (data: any) => {
          try {
            const r = await $fetch<{ bombs: number }>('/api/shop/capture', { method: 'POST', body: { orderID: data.orderID } })
            done[k.id] = t('bombs.thanks', { name: pseudo.value, n: r.bombs })
          } catch {
            done[k.id] = t('bombs.thanksPending', { id: data.orderID })
          }
        },
      }).render(`#paypal-pack-${k.id}`)
    }
  })
}
watch(power, (p) => renderPower(p))

onMounted(() => {
  const start = () => loadPayPalOrders().then((pp) => { sdk = pp; renderPower(power.value) })
    .catch(() => { /* PayPal blocked or offline: the packs stay without buttons */ })
  const el = document.querySelector('#bombes')
  if (!el || !('IntersectionObserver' in window)) return start()
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); start() } }, { rootMargin: '600px 0px' })
  io.observe(el)
})
</script>

<style scoped>
.bombs { position: relative; z-index: 2; max-width: 980px; margin: 0 auto; padding: 1rem 2rem 3rem; text-align: center; }
.bombs-title { font-family: 'Orbitron', sans-serif; font-size: 1.3rem; color: var(--mandarine); margin-bottom: 0.6rem; }
.bombs-lead { color: var(--text-secondary); line-height: 1.6; max-width: 680px; margin: 0 auto 0.8rem; }
.kinds-title { font-size: 0.85rem; font-weight: 600; color: var(--text-primary); margin: 0.4rem 0 0.8rem; }
.kinds { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.8rem; margin: 0 auto 0.8rem; text-align: left; }
.kind {
  display: flex; flex-direction: column; gap: 0.35rem; padding: 1rem; border-radius: 12px;
  background: rgba(240, 138, 36, 0.06); border: 1px solid rgba(240, 138, 36, 0.22);
}
.kind-icon { font-size: 1.4rem; line-height: 1; }
.kind-title { font-family: 'Orbitron', sans-serif; font-weight: 700; font-size: 0.82rem; color: var(--mandarine); }
.kind-text { font-size: 0.78rem; line-height: 1.5; color: var(--text-secondary); }
.kinds-example { font-size: 0.8rem; color: var(--text-muted); max-width: 680px; margin: 0 auto 1.6rem; line-height: 1.5; font-style: italic; }
.powers { display: inline-flex; gap: 0.4rem; padding: 0.3rem; border-radius: 12px; background: var(--glass); border: 1px solid var(--glass-border); }
.power {
  font: inherit; font-family: 'Orbitron', sans-serif; font-size: 0.8rem; font-weight: 700; cursor: pointer;
  padding: 0.55rem 1rem; border-radius: 9px; border: 1px solid transparent; background: transparent; color: var(--text-secondary);
}
.power.on { color: #fff; background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine)); }
.power:not(.on):hover { border-color: rgba(240, 138, 36, 0.35); }
.power-hint { font-size: 0.82rem; color: var(--text-secondary); margin: 0.7rem auto 1.1rem; max-width: 620px; line-height: 1.5; min-height: 2.4em; }
.waivers { max-width: 580px; margin: 0 auto 1.4rem; display: flex; flex-direction: column; gap: 0.5rem; text-align: left; }
.waivers label { display: flex; gap: 0.55rem; align-items: flex-start; font-size: 0.8rem; line-height: 1.45; color: var(--text-secondary); cursor: pointer; }
.waivers input { margin-top: 0.15rem; accent-color: var(--terre-cuite); width: 16px; height: 16px; flex-shrink: 0; }
.waivers.invalid label span { color: #d9534f; }
.waivers .err { font-size: 0.8rem; color: #d9534f; }
.packs { display: grid; grid-template-columns: repeat(3, minmax(0, 280px)); justify-content: center; gap: 1.2rem; }
.pack {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 0.3rem; padding: 1.4rem 1.1rem 1.1rem;
  border-radius: 14px; background: var(--glass); border: 1px solid var(--glass-border); backdrop-filter: blur(12px);
}
.pack.best { border-color: rgba(240, 138, 36, 0.45); box-shadow: 0 0 24px rgba(240, 138, 36, 0.08); }
.pack-badge {
  position: absolute; top: -0.6rem; font-size: 0.6rem; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #fff;
  padding: 0.2rem 0.6rem; border-radius: 20px; background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine));
}
.pack-img { width: 150px; height: 150px; object-fit: contain; margin: -0.4rem 0 0.2rem; filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.45)); transition: transform 0.3s ease; }
.pack:hover .pack-img { transform: translateY(-3px) scale(1.04); }
.power { display: inline-flex; align-items: center; gap: 0.45rem; }
.power-icon { width: 26px; height: 26px; object-fit: contain; }
.pack-name { font-family: 'Orbitron', sans-serif; font-weight: 700; color: var(--text-primary); }
.pack-free {
  font-size: 0.78rem; font-weight: 700; color: var(--sauge-dark, #7fb27f); padding: 0.15rem 0.6rem; border-radius: 20px;
  background: rgba(127, 178, 127, 0.12); border: 1px solid rgba(127, 178, 127, 0.35);
}
.pack-price { font-family: 'Orbitron', sans-serif; font-weight: 900; font-size: 1.6rem; color: var(--terre-cuite); }
.pack-unit { font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.6rem; }
.pack-paypal { width: 100%; min-height: 44px; }
.pack-thanks { font-size: 0.82rem; line-height: 1.5; color: var(--sauge-dark, #7fb27f); padding: 0.6rem; border-radius: 10px; background: rgba(127, 178, 127, 0.1); }
.bombs-note { margin-top: 1rem; font-size: 0.75rem; color: var(--text-muted); line-height: 1.5; max-width: 720px; margin-left: auto; margin-right: auto; }
@media (max-width: 768px) {
  .bombs { padding: 1rem 1rem 2.5rem; }
  .powers { display: flex; }
  .power { flex: 1; flex-direction: column; gap: 0.2rem; padding: 0.5rem 0.3rem; font-size: 0.68rem; }
  .pack-img { width: 120px; height: 120px; }
  .packs { grid-template-columns: 1fr; max-width: 420px; margin: 0 auto; }
  .kinds { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 420px) { .kinds { grid-template-columns: 1fr; } }
</style>
