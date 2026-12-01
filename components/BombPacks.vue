<template>
  <!-- one-time packs of resource bombs (server/utils/shopPacks.ts): same pseudo and adult box as the grades -->
  <section id="bombes" class="bombs">
    <h2 class="bombs-title">✹ {{ t('bombs.title') }}</h2>
    <p class="bombs-lead">{{ t('bombs.lead') }}</p>
    <ul class="bombs-what">
      <li v-for="w in what" :key="w">{{ w }}</li>
    </ul>

    <div class="waivers" :class="{ invalid: waiverError }">
      <label><input v-model="immediate" type="checkbox" @change="waiverError = false"> <span>{{ t('bombs.immediate') }}</span></label>
      <label><input v-model="waiver" type="checkbox" @change="waiverError = false"> <span>{{ t('bombs.waiver') }}</span></label>
      <span v-if="waiverError" class="err" role="alert">{{ t('bombs.waiverError') }}</span>
    </div>

    <div class="packs">
      <div v-for="p in PACKS" :key="p.id" class="pack" :class="{ best: p.best }">
        <span v-if="p.best" class="pack-badge">{{ t('bombs.best') }}</span>
        <span class="pack-name">{{ t(`bombs.packs.${p.id}`) }}</span>
        <span class="pack-price">{{ price(p.price) }} €</span>
        <span class="pack-unit">{{ t('bombs.unit', { price: price(p.unit) }) }}</span>
        <div v-if="done[p.id]" class="pack-thanks" role="status">{{ done[p.id] }}</div>
        <div v-else :id="`paypal-pack-${p.id}`" class="pack-paypal" />
      </div>
    </div>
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
const PACKS = [
  { id: 'bombe-1', price: '1.99', unit: '1.99' },
  { id: 'bombe-3', price: '4.99', unit: '1.66', best: true },
]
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

onMounted(() => {
  const render = () => loadPayPalOrders().then((pp) => {
    for (const p of PACKS) {
      pp.Buttons({
        style: { shape: 'rect', color: 'gold', layout: 'vertical', label: 'pay', height: 40 },
        onClick: (_d: any, actions: any) => (ready() ? actions.resolve() : actions.reject()),
        createOrder: async () => (await $fetch<{ id: string }>('/api/shop/order', {
          method: 'POST', body: { pack: p.id, pseudo: pseudo.value, consent: consent.value, immediate: immediate.value, waiver: waiver.value },
        })).id,
        onApprove: async (data: any) => {
          try {
            const r = await $fetch<{ bombs: number }>('/api/shop/capture', { method: 'POST', body: { orderID: data.orderID } })
            done[p.id] = t('bombs.thanks', { name: pseudo.value, n: r.bombs })
          } catch {
            done[p.id] = t('bombs.thanksPending', { id: data.orderID })
          }
        },
      }).render(`#paypal-pack-${p.id}`)
    }
  }).catch(() => { /* PayPal blocked or offline: the packs stay without buttons */ })
  const el = document.querySelector('#bombes')
  if (!el || !('IntersectionObserver' in window)) return render()
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); render() } }, { rootMargin: '600px 0px' })
  io.observe(el)
})
</script>

<style scoped>
.bombs { position: relative; z-index: 2; max-width: 900px; margin: 0 auto; padding: 1rem 2rem 3rem; text-align: center; }
.bombs-title { font-family: 'Orbitron', sans-serif; font-size: 1.3rem; color: var(--mandarine); margin-bottom: 0.6rem; }
.bombs-lead { color: var(--text-secondary); line-height: 1.6; max-width: 640px; margin: 0 auto 0.8rem; }
.bombs-what { list-style: none; padding: 0; margin: 0 auto 1.4rem; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
.bombs-what li {
  font-size: 0.8rem; color: var(--text-primary); padding: 0.35rem 0.75rem; border-radius: 20px;
  background: rgba(240, 138, 36, 0.1); border: 1px solid rgba(240, 138, 36, 0.3);
}
.waivers { max-width: 560px; margin: 0 auto 1.4rem; display: flex; flex-direction: column; gap: 0.5rem; text-align: left; }
.waivers label { display: flex; gap: 0.55rem; align-items: flex-start; font-size: 0.8rem; line-height: 1.45; color: var(--text-secondary); cursor: pointer; }
.waivers input { margin-top: 0.15rem; accent-color: var(--terre-cuite); width: 16px; height: 16px; flex-shrink: 0; }
.waivers.invalid label span { color: #d9534f; }
.waivers .err { font-size: 0.8rem; color: #d9534f; }
.packs { display: grid; grid-template-columns: repeat(2, minmax(0, 300px)); justify-content: center; gap: 1.2rem; }
.pack {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 0.3rem; padding: 1.4rem 1.2rem 1.2rem;
  border-radius: 14px; background: var(--glass); border: 1px solid var(--glass-border); backdrop-filter: blur(12px);
}
.pack.best { border-color: rgba(240, 138, 36, 0.45); box-shadow: 0 0 24px rgba(240, 138, 36, 0.08); }
.pack-badge {
  position: absolute; top: -0.6rem; font-size: 0.6rem; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #fff;
  padding: 0.2rem 0.6rem; border-radius: 20px; background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine));
}
.pack-name { font-family: 'Orbitron', sans-serif; font-weight: 700; color: var(--text-primary); }
.pack-price { font-family: 'Orbitron', sans-serif; font-weight: 900; font-size: 1.7rem; color: var(--terre-cuite); }
.pack-unit { font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.6rem; }
.pack-paypal { width: 100%; min-height: 44px; }
.pack-thanks { font-size: 0.82rem; line-height: 1.5; color: var(--sauge-dark, #7fb27f); padding: 0.6rem; border-radius: 10px; background: rgba(127, 178, 127, 0.1); }
.bombs-note { margin-top: 1rem; font-size: 0.75rem; color: var(--text-muted); line-height: 1.5; }
@media (max-width: 768px) {
  .bombs { padding: 1rem 1rem 2.5rem; }
  .packs { grid-template-columns: 1fr; max-width: 420px; margin: 0 auto; }
}
</style>
