<template>
  <!-- one-time purchase of the chosen pack (components/ShopPackPicker.vue): who receives it, the two legal boxes (shared by
       the bombs and the Super clefs: ticked once) and ONE PayPal button that always buys the pack chosen at click time -->
  <div class="checkout">
    <p class="choice">
      <span>{{ t('shop3.choice') }} : <strong>{{ item }}</strong> · <strong class="choice-price">{{ price }}</strong></span>
      <span v-if="pseudoOk" class="choice-who">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
        <span>{{ t('shop2.bombs.deliverTo') }} <strong>{{ pseudo }}</strong></span>
        <a href="#pseudo" class="choice-link" @click.prevent="focusPseudo">{{ t('shop2.bombs.editPseudo') }}</a>
      </span>
      <span v-else class="choice-who missing">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2zM12 10v5M12 18h.01" /></svg>
        <span>{{ t('shop3.pseudoMissing') }}</span>
        <a href="#pseudo" class="choice-link" @click.prevent="focusPseudo">{{ t('shop2.bombs.setPseudo') }}</a>
      </span>
    </p>

    <fieldset ref="waiversBox" class="waivers" :class="{ invalid: waiverError }">
      <legend class="waivers-title">{{ t('shop2.bombs.waiversTitle') }}</legend>
      <label><input v-model="immediate" type="checkbox" :aria-invalid="(waiverError && !immediate) || undefined" :aria-describedby="waiverError ? `waiver-err-${kind}` : undefined" @change="waiverError = false"> <span>{{ t('shop3.immediate') }}</span></label>
      <label><input v-model="waiver" type="checkbox" :aria-invalid="(waiverError && !waiver) || undefined" :aria-describedby="waiverError ? `waiver-err-${kind}` : undefined" @change="waiverError = false"> <span>{{ t('bombs.waiver') }}</span></label>
      <span v-if="waiverError" :id="`waiver-err-${kind}`" class="err" role="alert">{{ t('shop3.waiverError') }}</span>
      <span v-else class="waivers-note">{{ t('shop3.waiversNote') }}</span>
    </fieldset>

    <!-- always in the page (screen readers announce what appears inside) -->
    <div role="status" aria-live="polite" class="live">
      <div v-if="thanks" class="thanks">{{ thanks }}</div>
      <div v-if="failed" class="failed">{{ failed }}</div>
    </div>
    <!-- the PayPal SDK draws its two buttons (PayPal + card) here: the height is reserved so nothing jumps -->
    <div ref="box" class="paypal" />
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  kind: 'bomb' | 'superkey'
  packId: string // server/utils/shopPacks.ts id of the chosen pack
  item: string // what is bought, as shown: "3 Super clefs + 1 offerte"
  price: string // shown price: "2,99 €"
}>()
const { t, locale } = useI18n()
const { pseudo, consent, immediate, waiver, waiverError } = useShopState()
const pseudoOk = computed(() => SHOP_PSEUDO_RE.test(pseudo.value))
const thanks = ref('')
const failed = ref('') // PayPal refused the capture: nothing was taken (never shown as "still validating")
const box = ref<HTMLElement | null>(null)
const waiversBox = ref<HTMLElement | null>(null)

/** Pseudo, adult / parent box, then the two boxes of this purchase; scrolls to what is missing. */
function ready(): boolean {
  if (!shopBuyerReady()) return false
  if (!immediate.value || !waiver.value) {
    waiverError.value = true
    waiversBox.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return false
  }
  return true
}

let stop = () => {}
let orderedFor = ''
onMounted(() => {
  if (!box.value) return
  const el = box.value
  stop = whenShown(el, () => {
    loadPayPalOrders(locale.value).then((sdk) => {
      sdk.Buttons({
        style: { shape: 'rect', color: 'gold', layout: 'vertical', label: 'pay', height: 45 },
        onClick: (_d: any, actions: any) => {
          if (!ready()) return actions.reject()
          thanks.value = ''
          failed.value = ''
          return actions.resolve()
        },
        // pack and pseudo frozen when the order is created: the page may change while PayPal is open, the thanks
        // name the player the order delivers to
        createOrder: async () => {
          orderedFor = pseudo.value
          return (await $fetch<{ id: string }>('/api/shop/order', {
            method: 'POST', body: { pack: props.packId, pseudo: orderedFor, consent: consent.value, immediate: immediate.value, waiver: waiver.value },
          })).id
        },
        onApprove: async (data: any, actions: any) => {
          const name = orderedFor || pseudo.value
          failed.value = ''
          try {
            const r = await $fetch<{ count: number }>('/api/shop/capture', { method: 'POST', body: { orderID: data.orderID } })
            thanks.value = t(props.kind === 'bomb' ? 'bombs.thanks' : 'superKeys.thanks', { name, n: r.count })
          } catch (e: any) {
            const d = e?.data?.data ?? {}
            // card or PayPal balance refused: PayPal reopens its window to pick another way to pay (its documented advice)
            if (d.retry) return actions.restart()
            if (d.reason === 'pending') thanks.value = t(props.kind === 'bomb' ? 'bombs.thanksPending' : 'superKeys.thanksPending', { id: data.orderID })
            // "nothing charged" only when PayPal refused the capture; any other error (network, timeout...) is unknown
            else if (d.reason === 'declined') failed.value = t('shop3.payFailed', { id: data.orderID })
            else failed.value = t('shop3.payUnknown', { id: data.orderID })
          }
        },
        onError: () => { failed.value = t('shop3.payError') },
      }).render(el)
    }).catch(() => { /* PayPal blocked or offline: no button */ })
  })
})
onBeforeUnmount(() => stop())
</script>

<style scoped>
.checkout {
  display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-5);
  background: var(--c-white); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-card);
}
.choice { display: flex; flex-direction: column; gap: var(--space-2); margin: 0; font-size: var(--fs-base); color: var(--color-text); }
.choice strong { font-weight: var(--fw-bold); }
.choice-price { color: var(--c-copper-dark); }
.choice-who { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); font-size: var(--fs-sm); }
.choice-who svg { flex: none; color: var(--color-success); }
.choice-who.missing svg { color: var(--color-warning); }
.choice-link {
  display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 var(--space-2);
  font-weight: var(--fw-semibold); color: var(--color-link);
}
.choice-link:hover { color: var(--color-link-hover); }

.waivers {
  margin: 0; padding: var(--space-2) var(--space-4) var(--space-3);
  display: flex; flex-direction: column; gap: var(--space-1); text-align: left;
  border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: var(--c-paper);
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
.waivers-note { font-size: var(--fs-xs); color: var(--color-text-muted); }

/* PayPal's two vertical buttons at height 45 (PayPal + card): about 140 px, reserved so nothing jumps */
.paypal { width: 100%; max-width: 420px; min-height: 140px; align-self: center; }
.failed {
  padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm);
  font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text);
  background: var(--c-white); border: 1px solid var(--color-danger); border-left-width: 4px;
}
.thanks {
  padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm); text-align: left;
  font-size: var(--fs-sm); line-height: var(--lh-body); color: var(--color-text);
  background: var(--c-emerald-50); border: 1px solid var(--color-success); border-left-width: 4px;
}

@media (max-width: 767px) {
  .checkout { padding: var(--space-4); }
  .waivers { padding-inline: var(--space-3); }
}
</style>
