<template>
  <!-- one-time packs of resource bombs (server/utils/shopPacks.ts): a power is bought, the kind is chosen in game -->
  <section id="bombes" class="bombs">
    <h2 class="bombs-title">✹ {{ t('bombs.title') }}</h2>
    <p class="bombs-lead">{{ t('bombs.lead') }}</p>
    <ul class="bombs-what">
      <li v-for="w in what" :key="w">{{ w }}</li>
    </ul>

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
          <span class="pack-name">{{ t('bombs.packName', { n: k.bombs }, k.bombs) }}</span>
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
  petite: ['0.99', '2.49', '6.99'],
  moyenne: ['1.99', '4.99', '13.99'],
  grosse: ['3.99', '9.99', '27.99'],
}
const packsOf = (p: Power) => [1, 3, 10].map((n, i) => ({ id: `${p}-${n}`, bombs: n, price: PRICES[p][i], best: n === 10 }))
const power = ref<Power>('moyenne')
const what = computed(() => (tm('bombs.what') as unknown as unknown[]).map((w) => rt(w as any)))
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
.bombs-what { list-style: none; padding: 0; margin: 0 auto 1.4rem; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
.bombs-what li {
  font-size: 0.8rem; color: var(--text-primary); padding: 0.35rem 0.75rem; border-radius: 20px;
  background: rgba(240, 138, 36, 0.1); border: 1px solid rgba(240, 138, 36, 0.3);
}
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
.pack-name { font-family: 'Orbitron', sans-serif; font-weight: 700; color: var(--text-primary); }
.pack-price { font-family: 'Orbitron', sans-serif; font-weight: 900; font-size: 1.6rem; color: var(--terre-cuite); }
.pack-unit { font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.6rem; }
.pack-paypal { width: 100%; min-height: 44px; }
.pack-thanks { font-size: 0.82rem; line-height: 1.5; color: var(--sauge-dark, #7fb27f); padding: 0.6rem; border-radius: 10px; background: rgba(127, 178, 127, 0.1); }
.bombs-note { margin-top: 1rem; font-size: 0.75rem; color: var(--text-muted); line-height: 1.5; max-width: 720px; margin-left: auto; margin-right: auto; }
@media (max-width: 768px) {
  .bombs { padding: 1rem 1rem 2.5rem; }
  .powers { display: flex; }
  .power { flex: 1; padding: 0.55rem 0.3rem; font-size: 0.7rem; }
  .packs { grid-template-columns: 1fr; max-width: 420px; margin: 0 auto; }
}
</style>
