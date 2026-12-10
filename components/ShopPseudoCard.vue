<template>
  <!-- one pseudo for the whole shop (owner 2026-12-10): sent with the grade subscription (custom_id) and the one-time
       orders, then to the Ranks mod. Sticky on wide screens (pages/boutique.vue), on top of the tabs on phones. -->
  <aside id="pseudo" class="pseudo-card" aria-labelledby="pseudo-card-title">
    <h2 id="pseudo-card-title" class="pc-title">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
      {{ t('shop3.pseudoTitle') }}
    </h2>
    <p class="pc-lead">{{ t('shop3.pseudoLead') }}</p>

    <!-- the label only names the field; the help / error / account messages are linked by aria-describedby -->
    <div class="pseudo-field" :class="{ invalid: pseudoError, ok: buyer.state === 'found' }">
      <label for="pseudo-input" class="pseudo-label">{{ t('grades.pseudoLabel') }}</label>
      <span class="pseudo-row">
        <span class="head-slot" aria-hidden="true">
          <img v-if="buyer.state === 'found'" :src="`https://mc-heads.net/avatar/${buyer.id}/32`" alt="" width="32" height="32" class="head">
          <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
        </span>
        <input
          id="pseudo-input"
          v-model.trim="pseudo"
          type="text"
          :aria-describedby="pseudoError ? 'pseudo-err' : 'pseudo-msg'"
          maxlength="16"
          autocomplete="nickname"
          spellcheck="false"
          :aria-invalid="pseudoError || undefined"
          :placeholder="t('grades.pseudoPlaceholder')"
          @input="onPseudoInput"
        >
      </span>
      <p v-if="pseudoError" id="pseudo-err" class="pseudo-msg pseudo-error" role="alert">{{ t('grades.pseudoError') }}</p>
      <p v-else-if="buyer.state === 'found'" id="pseudo-msg" class="pseudo-msg pseudo-ok">✓ {{ t('grades.buyerFound', { name: buyer.name }) }}</p>
      <p v-else-if="buyer.state === 'missing'" id="pseudo-msg" class="pseudo-msg pseudo-warn"><span aria-hidden="true">⚠ </span>{{ t('grades.buyerMissing') }}</p>
      <p v-else id="pseudo-msg" class="pseudo-msg pseudo-hint">{{ t('shop3.pseudoHint') }}</p>
      <p v-if="current" class="pseudo-msg pseudo-sub" role="status">{{ t('shop3.upgrade.pseudoSub', { name: NAMES[current.tier] ?? current.tier, date: untilDate }) }}</p>
    </div>

    <!-- PayPal is for adults: asked once, before any PayPal window opens -->
    <label class="consent" :class="{ invalid: consentError }">
      <input v-model="consent" type="checkbox" :aria-invalid="consentError || undefined" :aria-describedby="consentError ? 'consent-err' : undefined" @change="consentError = false">
      <span>{{ t('shop3.consent') }}</span>
    </label>
    <span v-if="consentError" id="consent-err" class="pseudo-msg pseudo-error consent-error" role="alert">{{ t('grades.consentError') }}</span>

    <ul class="pc-trust">
      <li v-for="key in TRUST" :key="key">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
        {{ t(`shop2.hero.trust.${key}`) }}
      </li>
    </ul>
  </aside>
</template>

<script setup lang="ts">
import type { ShopCurrentGrade } from '~/composables/useShop'

const { t, locale } = useI18n()
const route = useRoute()
const { pseudo, pseudoError, consent, consentError, buyer, grade, current } = useShopState()
const TRUST = ['delivery', 'fair', 'secure'] as const
const NAMES: Record<string, string> = { mecene: 'Mécène', bienfaiteur: 'Bienfaiteur', patron: 'Patron' }
const untilDate = computed(() => (current.value?.until ? new Date(current.value.until + 'T12:00:00').toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' }) : '…'))

let buyerTimer: ReturnType<typeof setTimeout> | undefined
function onPseudoInput() {
  pseudoError.value = false
  buyer.value = { state: '', name: '', id: '' }
  current.value = null
  clearTimeout(buyerTimer)
  const name = pseudo.value
  if (!SHOP_PSEUDO_RE.test(name)) return
  buyerTimer = setTimeout(async () => {
    // already a subscriber? the grade cards then offer an upgrade instead of a second subscription (one retry: the
    // server's flood guard can refuse a lookup made right after another)
    const lookUp = (retry: boolean): Promise<void> => $fetch<{ current: ShopCurrentGrade | null; quotes?: Record<string, string>; renewalSoon?: boolean }>('/api/shop/upgrade', { query: { pseudo: name } })
      .then((r) => { if (pseudo.value === name) current.value = r.current ? { ...r.current, quotes: r.quotes ?? {}, renewalSoon: r.renewalSoon } : null })
      .catch(() => { if (retry && pseudo.value === name) return new Promise<void>((ok) => setTimeout(() => ok(lookUp(false)), 1500)) })
    lookUp(true)
    try {
      const r = await $fetch<{ found: boolean; name?: string; id?: string; unknown?: boolean }>('/api/mc/profile', { query: { name } })
      if (pseudo.value !== name || r.unknown) return
      buyer.value = r.found ? { state: 'found', name: r.name!, id: r.id! } : { state: 'missing', name: '', id: '' }
    } catch { /* lookup down: nothing shown */ }
  }, 450)
}

// the browser puts back the last pseudo by itself on a reload (form restore, no input event): read it, or the cards
// stay as for a new buyer while the field shows a pseudo
function syncRestored() {
  const v = document.querySelector<HTMLInputElement>('#pseudo-input')?.value.trim() ?? ''
  if (v && v !== pseudo.value) { pseudo.value = v; onPseudoInput() }
}

onMounted(() => {
  setTimeout(syncRestored, 300)
  window.addEventListener('pageshow', syncRestored)
  // in-game / launcher link: /boutique?pseudo=Steve fills the field (and picks a grade with &grade=mecene)
  const q = String(route.query.pseudo ?? '')
  if (!pseudo.value && SHOP_PSEUDO_RE.test(q)) { pseudo.value = q; onPseudoInput() }
  const g = String(route.query.grade ?? '')
  if (['mecene', 'bienfaiteur', 'patron'].includes(g)) grade.value = g
})
onBeforeUnmount(() => window.removeEventListener('pageshow', syncRestored))
</script>

<style scoped>
.pseudo-card {
  display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-5);
  background: var(--c-white); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-card);
  scroll-margin-top: var(--shop-tabs-h, 0px);
}
.pc-title {
  display: flex; align-items: center; gap: var(--space-2); margin: 0;
  font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-black);
  text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-heading);
}
.pc-title svg { flex: none; color: var(--c-copper); }
.pc-lead { margin: 0; font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--color-text-muted); }

.pseudo-field { display: flex; flex-direction: column; gap: var(--space-2); }
.pseudo-label { font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--color-text); }
.pseudo-row { display: flex; align-items: center; gap: var(--space-3); }
/* the head's place is kept, so the field does not move when the account is found */
.head-slot {
  flex: none; width: 44px; height: 44px; display: grid; place-items: center; border-radius: var(--radius-sm);
  background: var(--c-slate-900); color: var(--c-mist);
}
.head-slot .head { border-radius: 4px; image-rendering: pixelated; }
.pseudo-field input {
  flex: 1; min-width: 0; min-height: var(--tap); padding: 0 var(--space-3); font-size: var(--fs-base);
  border-radius: var(--radius-sm); background: var(--c-white); border: 1px solid var(--color-text-muted); color: var(--color-text);
  transition: border-color var(--dur-fast) var(--ease-out);
}
.pseudo-field input::placeholder { color: var(--color-text-muted); }
.pseudo-field input:hover { border-color: var(--color-text); }
.pseudo-field input:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; border-color: var(--color-text); }
.pseudo-field.ok input { border-color: var(--color-success); border-width: 2px; }
.pseudo-field.invalid input { border-color: var(--color-danger); border-width: 2px; }
.pseudo-msg { margin: 0; font-size: var(--fs-sm); line-height: var(--lh-snug); }
.pseudo-error { color: var(--color-danger); font-weight: var(--fw-medium); }
.pseudo-ok { color: var(--color-success); font-weight: var(--fw-medium); }
.pseudo-warn { color: var(--color-warning); font-weight: var(--fw-medium); }
.pseudo-hint { color: var(--color-text-muted); }
.pseudo-sub {
  padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); font-weight: var(--fw-medium);
  color: var(--color-text); background: var(--c-paper); border-left: 3px solid var(--c-brass);
}
.consent {
  display: flex; gap: var(--space-3); align-items: flex-start; min-height: var(--tap); padding: var(--space-2) 0;
  font-size: var(--fs-sm); line-height: var(--lh-snug); color: var(--color-text); cursor: pointer;
}
.consent input { margin-top: 1px; accent-color: var(--c-copper); width: 20px; height: 20px; flex-shrink: 0; cursor: pointer; }
.consent.invalid span { color: var(--color-danger); }
.consent-error { margin-top: calc(-1 * var(--space-2)); }

.pc-trust {
  list-style: none; margin: 0; padding: var(--space-3) 0 0; border-top: 1px solid var(--color-divider);
  display: flex; flex-direction: column; gap: var(--space-2);
}
.pc-trust li { display: flex; align-items: center; gap: var(--space-2); font-size: var(--fs-sm); color: var(--color-text-muted); }
.pc-trust svg { flex: none; color: var(--color-success); }

/* phones: the card sits above the products, so only what is needed to buy (the hero lead already says "delivered
   in game, even offline") */
@media (max-width: 767px) {
  .pseudo-card { padding: var(--space-4); gap: var(--space-2); }
  .pc-lead, .pc-trust { display: none; }
}
</style>
