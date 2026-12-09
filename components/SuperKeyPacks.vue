<template>
  <!-- one-time packs of Super clefs (server/utils/shopPacks.ts, owner 2026-12-09): 1 Super clef = 1 Caisse Prestige
       opening in game (Ranks PremiumCrateService), credited by Ranks SuperKeyService through the web store link -->
  <UiSection
    id="superclefs"
    class="keys"
    tone="light"
    align="center"
    :eyebrow="t('shop2.bombs.eyebrow')"
    :title="t('superKeys.title')"
    :lead="t('superKeys.lead')"
  >
    <h3 class="sub-title">{{ t('superKeys.contentsTitle') }}</h3>
    <ul class="contents">
      <li v-for="c in contents" :key="c.title" class="content">
        <span class="content-icon" aria-hidden="true">{{ c.icon }}</span>
        <span class="content-title">{{ c.title }}</span>
        <span class="content-text">{{ c.text }}</span>
      </li>
    </ul>
    <p class="no-dup">{{ t('superKeys.noDup') }}</p>

    <!-- delivery: the same pseudo as the grades and the bombs (field at the top of the page) -->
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
      <label><input v-model="immediate" type="checkbox" :aria-invalid="(waiverError && !immediate) || undefined" :aria-describedby="waiverError ? 'key-waiver-err' : undefined" @change="waiverError = false"> <span>{{ t('superKeys.immediate') }}</span></label>
      <label><input v-model="waiver" type="checkbox" :aria-invalid="(waiverError && !waiver) || undefined" :aria-describedby="waiverError ? 'key-waiver-err' : undefined" @change="waiverError = false"> <span>{{ t('superKeys.waiver') }}</span></label>
      <span v-if="waiverError" id="key-waiver-err" class="err" role="alert">{{ t('superKeys.waiverError') }}</span>
    </fieldset>

    <div class="packs">
      <article v-for="k in PACKS" :key="k.id" class="pack" :class="{ best: k.best }">
        <span v-if="k.best" class="pack-badge">{{ t('bombs.best') }}</span>
        <!-- decorative: 1, 2 or 3 keys fanned out, the count is in the pack title -->
        <div class="pack-scene" aria-hidden="true">
          <span class="fan" :class="`fan-${k.level}`">
            <img v-for="i in k.level" :key="i" src="/images/superclef/superclef-160.webp" alt="" width="96" height="96" class="key" loading="lazy" decoding="async">
          </span>
        </div>
        <div class="pack-body">
          <h4 class="pack-name">{{ t('superKeys.packName', { n: k.paid }, k.paid) }}</h4>
          <span class="pack-free-slot">
            <span v-if="k.free" class="pack-free">{{ t('bombs.free', { n: k.free }, k.free) }}</span>
          </span>
          <span class="pack-price">{{ price(k.price) }} €</span>
          <span class="pack-unit">{{ t('superKeys.unit', { price: price((Number(k.price) / k.count).toFixed(2)) }) }}</span>
          <div v-if="done[k.id]" class="pack-thanks" role="status">{{ done[k.id] }}</div>
          <div v-else :id="`paypal-key-${k.id}`" class="pack-paypal" />
        </div>
      </article>
    </div>
    <p class="keys-note">{{ t('superKeys.note') }}</p>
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

// same ids and prices as server/utils/shopPacks.ts (the server decides the amount anyway):
// 1, 3 + 1 offered, 10 + 4 offered; the price counts the bought ones only
const PACKS = [
  { paid: 1, free: 0, price: '0.99' },
  { paid: 3, free: 1, price: '2.99' },
  { paid: 10, free: 4, price: '9.99' },
].map((z, i) => ({ ...z, id: `superclef-${z.paid + z.free}`, count: z.paid + z.free, best: i === 2, level: i + 1 }))

const contents = computed(() => (tm('superKeys.contents') as unknown as Record<string, unknown>[]).map((c) => ({
  icon: rt(c.icon as any), title: rt(c.title as any), text: rt(c.text as any),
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

/** Blocks the PayPal window until the pseudo, the adult / parent box and the two waiver boxes are there. */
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
    document.querySelector('#superclefs .waivers')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return false
  }
  return true
}

function render(sdk: any) {
  for (const k of PACKS) {
    sdk.Buttons({
      style: { shape: 'rect', color: 'gold', layout: 'vertical', label: 'pay', height: 40 },
      onClick: (_d: any, actions: any) => (ready() ? actions.resolve() : actions.reject()),
      createOrder: async () => (await $fetch<{ id: string }>('/api/shop/order', {
        method: 'POST', body: { pack: k.id, pseudo: pseudo.value, consent: consent.value, immediate: immediate.value, waiver: waiver.value },
      })).id,
      onApprove: async (data: any) => {
        try {
          const r = await $fetch<{ count: number }>('/api/shop/capture', { method: 'POST', body: { orderID: data.orderID } })
          done[k.id] = t('superKeys.thanks', { name: pseudo.value, n: r.count })
        } catch {
          done[k.id] = t('superKeys.thanksPending', { id: data.orderID })
        }
      },
    }).render(`#paypal-key-${k.id}`)
  }
}

onMounted(() => {
  const start = () => loadPayPalOrders().then(render)
    .catch(() => { /* PayPal blocked or offline: the packs stay without buttons */ })
  const el = document.querySelector('#superclefs')
  if (!el || !('IntersectionObserver' in window)) return start()
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); start() } }, { rootMargin: '600px 0px' })
  io.observe(el)
})
</script>

<style scoped>
/* violet of the Super clef in game (Ranks SuperKeyService.COLOR #C77DFF), only on the key scenes */
.keys { --key-violet: #c77dff; --key-violet-deep: #3a1e5a; }

.sub-title {
    margin: 0 0 var(--space-4); text-align: center;
    font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
    text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-heading);
}

/* ---- what the Caisse Prestige holds ---- */
.contents {
    list-style: none; margin: 0; padding: 0;
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-4); text-align: left;
}
.content {
    display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-4) var(--space-5) var(--space-5);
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
    max-width: var(--prose); margin: var(--space-4) auto 0; padding: var(--space-3) var(--space-4);
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text); text-align: left;
    border-left: 3px solid var(--key-violet); background: var(--c-white); border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

/* ---- delivery line (pseudo set at the top of the page) ---- */
.deliver {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--space-2) var(--space-3);
    max-width: 640px; margin: var(--space-6) auto 0; padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-sm); border: 1px solid var(--color-border); background: var(--c-white);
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

/* ---- packs: same cards as the bombs, keys on a slate panel with a violet glow ---- */
.packs { display: grid; grid-template-columns: repeat(3, minmax(0, 320px)); justify-content: center; gap: var(--space-5); }
.pack {
    position: relative; display: flex; flex-direction: column; overflow: hidden;
    border-radius: var(--radius-md); background: var(--c-white); border: 1px solid var(--color-border); box-shadow: var(--shadow-card);
    transition: border-color var(--dur-base) var(--ease-out);
}
.pack:hover { border-color: var(--c-ink-muted); }
.pack.best { border: 2px solid var(--c-copper); }
.pack-badge {
    position: absolute; z-index: 2; top: var(--space-3); right: var(--space-3);
    padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill); background: var(--c-brass); color: var(--c-brass-ink);
    font-size: var(--fs-xs); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.pack-scene {
    display: grid; place-items: center; height: 180px;
    background: radial-gradient(circle at 50% 55%, color-mix(in srgb, var(--key-violet) 28%, transparent) 0, transparent 62%), var(--c-slate-900);
    border-bottom: 1px solid var(--c-slate-700);
}
/* the keys are pixel art (16 x 16 in game): never smoothed */
.fan { position: relative; display: block; width: 96px; height: 96px; transition: transform var(--dur-slow) var(--ease-out); }
.key {
    position: absolute; inset: 0; width: 96px; height: 96px; image-rendering: pixelated;
    filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.45));
}
.fan-2 .key:nth-child(1) { transform: translateX(-22px) rotate(-14deg); }
.fan-2 .key:nth-child(2) { transform: translateX(18px) rotate(8deg); }
.fan-3 .key:nth-child(1) { transform: translateX(-38px) rotate(-20deg); }
.fan-3 .key:nth-child(2) { transform: translateY(-6px); }
.fan-3 .key:nth-child(3) { transform: translateX(38px) rotate(16deg); }
.pack:hover .fan { transform: translateY(-3px); }
@media (prefers-reduced-motion: reduce) { .pack:hover .fan { transform: none; } }
.pack-body { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); padding: var(--space-4) var(--space-5) var(--space-5); flex: 1; }
.pack-name {
    font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
    text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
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
.pack-paypal { width: 100%; min-height: 126px; margin-top: auto; }
.pack-thanks {
    width: 100%; margin-top: auto; padding: var(--space-3); border-radius: var(--radius-sm); text-align: left;
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text);
    background: var(--c-emerald-50); border: 1px solid var(--color-success); border-left-width: 4px;
}
.keys-note {
    max-width: var(--prose); margin: var(--space-6) auto 0;
    font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text-muted);
}

@media (max-width: 959px) {
    .contents { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .packs { gap: var(--space-4); }
    .pack-body { padding-inline: var(--space-4); }
}
@media (max-width: 767px) {
    .packs { grid-template-columns: minmax(0, 1fr); max-width: 420px; margin: 0 auto; }
    .deliver { justify-content: flex-start; }
    .deliver > span { flex: 1 1 0; min-width: 0; }
    .deliver-link { margin-left: calc(18px + var(--space-2)); padding-left: 0; }
    .pack-scene { height: 150px; }
}
@media (max-width: 479px) {
    .deliver { flex-wrap: wrap; }
    .deliver-link { flex-basis: 100%; }
    .contents { grid-template-columns: minmax(0, 1fr); }
    .content { padding: var(--space-4); }
}
</style>
