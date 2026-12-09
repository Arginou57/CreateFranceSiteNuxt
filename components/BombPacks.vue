<template>
  <!-- one-time packs of resource bombs (server/utils/shopPacks.ts): a power is bought, the kind is chosen in game -->
  <UiSection
    id="bombes"
    class="bombs"
    tone="white"
    align="center"
    :eyebrow="t('shop2.bombs.eyebrow')"
    :title="t('bombs.title')"
    :lead="t('bombs.lead')"
  >
    <!-- step 1: the kind is chosen in game -->
    <h3 class="sub-title">{{ t('bombs.kindsTitle') }}</h3>
    <ul class="kinds">
      <li v-for="k in kinds" :key="k.title" class="kind">
        <span class="kind-icon" aria-hidden="true">{{ k.icon }}</span>
        <span class="kind-title">{{ k.title }}</span>
        <span class="kind-text">{{ k.text }}</span>
      </li>
    </ul>
    <p class="kinds-example">{{ t('bombs.example') }}</p>

    <!-- step 2: the power is bought here -->
    <h3 id="bombs-powers-title" class="sub-title">{{ t('shop2.bombs.powersTitle') }}</h3>
    <div class="powers" role="tablist" aria-labelledby="bombs-powers-title">
      <button
        v-for="p in POWERS"
        :id="`bombs-tab-${p}`"
        :key="p"
        type="button"
        role="tab"
        class="power"
        :class="[p, { on: power === p }]"
        :aria-selected="power === p"
        :aria-controls="`bombs-panel-${p}`"
        :tabindex="power === p ? 0 : -1"
        @click="power = p"
        @keydown="onTabKey"
      >
        <img :src="`/images/bombes/bombe-${p}-1-64.webp`" alt="" width="32" height="32" class="power-icon" loading="lazy" decoding="async">
        <span>{{ t(`bombs.powers.${p}`) }}</span>
      </button>
    </div>
    <p class="power-hint" aria-live="polite">{{ t(`bombs.powerHint.${power}`) }}</p>

    <!-- delivery: the same pseudo as the grades (field at the top of the page) -->
    <p class="deliver" :class="{ missing: !pseudoOk }">
      <template v-if="pseudoOk">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
        <span>{{ t('shop2.bombs.deliverTo') }} <strong>{{ pseudo }}</strong></span>
        <a href="#pseudo" class="deliver-link" @click="focusPseudo">{{ t('shop2.bombs.editPseudo') }}</a>
      </template>
      <template v-else>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2zM12 10v5M12 18h.01" /></svg>
        <span>{{ t('shop2.bombs.deliverMissing') }}</span>
        <a href="#pseudo" class="deliver-link" @click="focusPseudo">{{ t('shop2.bombs.setPseudo') }}</a>
      </template>
    </p>

    <fieldset class="waivers" :class="{ invalid: waiverError }">
      <legend class="waivers-title">{{ t('shop2.bombs.waiversTitle') }}</legend>
      <label><input v-model="immediate" type="checkbox" :aria-invalid="(waiverError && !immediate) || undefined" :aria-describedby="waiverError ? 'waiver-err' : undefined" @change="waiverError = false"> <span>{{ t('bombs.immediate') }}</span></label>
      <label><input v-model="waiver" type="checkbox" :aria-invalid="(waiverError && !waiver) || undefined" :aria-describedby="waiverError ? 'waiver-err' : undefined" @change="waiverError = false"> <span>{{ t('bombs.waiver') }}</span></label>
      <span v-if="waiverError" id="waiver-err" class="err" role="alert">{{ t('bombs.waiverError') }}</span>
    </fieldset>

    <template v-for="p in POWERS" :key="p">
      <div v-show="power === p" :id="`bombs-panel-${p}`" class="packs" role="tabpanel" :aria-labelledby="`bombs-tab-${p}`">
        <article v-for="k in packsOf(p)" :key="k.id" class="pack" :class="{ best: k.best }">
          <span v-if="k.best" class="pack-badge">{{ t('bombs.best') }}</span>
          <div class="pack-scene">
            <!-- decorative: the power is already in the tab and the pack title -->
            <img :src="`/images/bombes/bombe-${p}-${k.level}.webp`" alt="" width="150" height="150" class="pack-img" loading="lazy" decoding="async">
          </div>
          <div class="pack-body">
            <h4 class="pack-name">{{ t('bombs.packName', { n: k.paid }, k.paid) }}</h4>
            <span class="pack-free-slot">
              <span v-if="k.free" class="pack-free">{{ t('bombs.free', { n: k.free }, k.free) }}</span>
            </span>
            <span class="pack-price">{{ price(k.price) }} €</span>
            <span class="pack-unit">{{ t('bombs.unit', { price: price((Number(k.price) / k.bombs).toFixed(2)) }) }}</span>
            <div v-if="done[k.id]" class="pack-thanks" role="status">{{ done[k.id] }}</div>
            <div v-else :id="`paypal-pack-${k.id}`" class="pack-paypal" />
          </div>
        </article>
      </div>
    </template>
    <p class="bombs-note">{{ t('bombs.note') }}</p>
  </UiSection>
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
const pseudoOk = computed(() => PSEUDO_RE.test(pseudo.value))

// "Modify" / "Enter my pseudo": the field is at the top of the page (components/GradesSection.vue)
function focusPseudo(e: MouseEvent) {
  const input = document.querySelector<HTMLInputElement>('.pseudo-field input')
  if (!input) return
  e.preventDefault()
  input.scrollIntoView({ behavior: 'smooth', block: 'center' })
  input.focus({ preventScroll: true })
}

// tabs of the three powers: arrow keys, Home and End move between them (WAI-ARIA tabs pattern)
function onTabKey(e: KeyboardEvent) {
  const i = POWERS.indexOf(power.value)
  const keys: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: POWERS.length - 1 }
  const next = keys[e.key]
  if (next === undefined) return
  e.preventDefault()
  power.value = POWERS[(next + POWERS.length) % POWERS.length]
  nextTick(() => document.getElementById(`bombs-tab-${power.value}`)?.focus())
}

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
            const r = await $fetch<{ count: number }>('/api/shop/capture', { method: 'POST', body: { orderID: data.orderID } })
            done[k.id] = t('bombs.thanks', { name: pseudo.value, n: r.count })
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
.sub-title {
    margin: var(--space-6) 0 var(--space-4); text-align: center;
    font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
    text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-heading);
}
.sub-title:first-child { margin-top: 0; }

/* ---- the four kinds (chosen in game) ---- */
.kinds {
    list-style: none; margin: 0; padding: 0;
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-4); text-align: left;
}
.kind {
    display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-4) var(--space-5) var(--space-5);
    border-radius: var(--radius-md); background: var(--c-paper); border: 1px solid var(--color-border);
    border-top: 3px solid var(--c-copper);
}
.kind-icon { font-size: 1.6rem; line-height: 1; }
.kind-title {
    font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-lg);
    text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
.kind-text { font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted); }
.kinds-example {
    max-width: var(--prose); margin: var(--space-4) auto 0; padding: var(--space-3) var(--space-4);
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text); text-align: left;
    border-left: 3px solid var(--c-brass); background: var(--c-paper); border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

/* ---- power tabs (segmented control) ---- */
.powers {
    display: flex; width: fit-content; max-width: 100%; margin-inline: auto; gap: var(--space-1); padding: var(--space-1); border-radius: var(--radius-md);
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
.power-hint {
    max-width: 62ch; margin: var(--space-3) auto 0; min-height: 3.2em; text-align: center;
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted);
}

/* ---- delivery line (pseudo set at the top of the page) ---- */
.deliver {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-2) var(--space-3);
    max-width: 640px; margin: var(--space-5) auto 0; padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-sm); border: 1px solid var(--color-border); background: var(--c-paper);
    font-size: var(--fs-sm); color: var(--color-text);
}
.deliver svg { flex: none; color: var(--color-success); }
.deliver.missing svg { color: var(--color-warning); }
.deliver strong { font-weight: var(--fw-bold); }
.deliver-link {
    display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 var(--space-2);
    font-weight: var(--fw-semibold); color: var(--color-link);
}

/* ---- legal boxes ---- */
.waivers {
    max-width: 640px; margin: var(--space-4) auto var(--space-6); padding: var(--space-3) var(--space-4) var(--space-4);
    display: flex; flex-direction: column; gap: var(--space-1); text-align: left;
    border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: var(--c-white);
}
.waivers-title {
    padding: 0 var(--space-2); font-family: var(--font-heading); font-size: var(--fs-base); font-weight: var(--fw-bold);
    text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-heading);
}
.waivers label {
    display: flex; gap: var(--space-3); align-items: flex-start; min-height: var(--tap); padding: var(--space-2) 0;
    font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--color-text); cursor: pointer;
}
.waivers input { margin-top: 1px; accent-color: var(--c-copper); width: 20px; height: 20px; flex-shrink: 0; cursor: pointer; }
.waivers.invalid { border-color: var(--color-danger); border-width: 2px; }
.waivers.invalid label span { color: var(--color-danger); }
.waivers .err { font-size: var(--fs-sm); font-weight: var(--fw-medium); color: var(--color-danger); }

/* ---- packs: white cards, bomb on a slate panel, copper price ---- */
.packs { display: grid; grid-template-columns: repeat(3, minmax(0, 320px)); justify-content: center; gap: var(--space-5); }
.pack {
    position: relative; display: flex; flex-direction: column; overflow: hidden;
    border-radius: var(--radius-md); background: var(--c-white); border: 1px solid var(--color-border); box-shadow: var(--shadow-card);
    transition: border-color var(--dur-base) var(--ease-out);
}
.pack:hover { border-color: var(--c-ink-muted); }
/* "featured" offer, same treatment everywhere (GradeCard, GradesTeaser): 2px copper frame + brass badge */
.pack.best { border: 2px solid var(--c-copper); }
.pack-badge {
    position: absolute; z-index: 2; top: var(--space-3); right: var(--space-3);
    padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill); background: var(--c-brass); color: var(--c-brass-ink);
    font-size: var(--fs-xs); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.pack-scene {
    display: grid; place-items: center; height: 180px;
    background: var(--c-slate-900); border-bottom: 1px solid var(--c-slate-700);
}
.pack-img {
    width: 150px; height: 150px; object-fit: contain;
    filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.4)); transition: transform var(--dur-slow) var(--ease-out);
}
.pack:hover .pack-img { transform: translateY(-3px); }
@media (prefers-reduced-motion: reduce) { .pack:hover .pack-img { transform: none; } }
.pack-body { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); padding: var(--space-4) var(--space-5) var(--space-5); flex: 1; }
.pack-name {
    font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
    text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
/* same height with or without the "+ n offered" chip: prices and buttons stay aligned */
.pack-free-slot { display: flex; align-items: center; min-height: 28px; }
.pack-free {
    padding: 2px var(--space-3); border-radius: var(--radius-pill);
    font-size: var(--fs-sm); font-weight: var(--fw-bold); color: var(--color-success);
    background: var(--c-emerald-50); border: 1px solid var(--c-emerald-200);
}
.pack-price {
    font-family: var(--font-heading); font-size: 2.25rem; font-weight: var(--fw-black); line-height: 1.1; color: var(--c-copper);
}
.pack-unit { font-size: var(--fs-sm); color: var(--color-text-muted); margin-bottom: var(--space-3); }
/* PayPal's two vertical buttons (PayPal + card) are 126 px high: reserved so nothing jumps when they load */
.pack-paypal { width: 100%; min-height: 126px; margin-top: auto; }
.pack-thanks {
    width: 100%; margin-top: auto; padding: var(--space-3); border-radius: var(--radius-sm); text-align: left;
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text);
    background: var(--c-emerald-50); border: 1px solid var(--color-success); border-left-width: 4px;
}
.bombs-note {
    max-width: var(--prose); margin: var(--space-6) auto 0;
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted);
}

@media (max-width: 959px) {
    .kinds { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .packs { gap: var(--space-4); }
    .pack-body { padding-inline: var(--space-4); }
}
@media (max-width: 767px) {
    .powers { width: 100%; }
    .power {
        flex: 1; flex-direction: column; justify-content: center; gap: 2px; padding: var(--space-2) var(--space-1);
        font-size: var(--fs-sm); text-align: center; line-height: 1.15;
    }
    .packs { grid-template-columns: minmax(0, 1fr); max-width: 420px; margin: 0 auto; }
    .deliver { justify-content: flex-start; }
    .deliver > span { flex: 1 1 0; min-width: 0; }
    .deliver-link { margin-left: calc(18px + var(--space-2)); padding-left: 0; }
    .pack-scene { height: 150px; }
    .pack-img { width: 120px; height: 120px; }
}
@media (max-width: 479px) {
    /* the link goes under the message instead of squeezing it into a narrow column */
    .deliver { flex-wrap: wrap; }
    .deliver-link { flex-basis: 100%; }
    .kinds { grid-template-columns: minmax(0, 1fr); }
    .kind { padding: var(--space-4); }
}
</style>
