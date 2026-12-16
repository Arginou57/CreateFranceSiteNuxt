// PayPal SDK (subscription buttons of the shop), loaded only once and only when a grade card comes near the screen:
// it used to load with the page and slowed down the first display, mostly on mobile.
// The buttons and the card form PayPal opens in the page take the site's language (locale=): without it PayPal follows
// the browser, and a player with an English browser saw the French shop with English PayPal buttons and card form.
const CLIENT_ID = 'AS93E-_QKCB8stw2HU5dxk4c6WjAI_Qbyp8fa5iIoPbHEtXPfhLmpP4qPgccCVIw5k4PK10gGz78eopO'
const SDK_PARAMS = 'vault=true&intent=subscription'
// one-time orders (shop packs, components/BombPacks.vue): a second SDK instance in capture mode, under its own name
// (the subscription SDK above cannot create orders)
const ORDERS_PARAMS = 'currency=EUR&intent=capture&components=buttons'

const PAYPAL_LOCALES: Record<string, string> = { fr: 'fr_FR', en: 'en_GB' }

type Loaded = { lang: string; promise: Promise<any>; script: HTMLScriptElement }
const loaded: Record<string, Loaded | undefined> = {}

// one SDK script per namespace; asked in another language (the player switched the site's language), the old script
// is removed and the SDK loaded again in the new one (the shop page, and its buttons, are rebuilt on a language switch)
function load(namespace: 'paypal' | 'paypalOrders', params: string, lang: string, attrs: Record<string, string>): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('client only'))
  const w = window as any
  const prev = loaded[namespace]
  if (prev && prev.lang === lang) return prev.promise
  if (prev) {
    prev.script.remove()
    delete w[namespace]
  }
  const s = document.createElement('script')
  s.src = `https://www.paypal.com/sdk/js?client-id=${CLIENT_ID}&${params}&locale=${PAYPAL_LOCALES[lang] ?? PAYPAL_LOCALES.fr}`
  s.async = true
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v)
  const entry: Loaded = {
    lang,
    script: s,
    promise: new Promise((resolve, reject) => {
      s.onload = () => (w[namespace] ? resolve(w[namespace]) : reject(new Error('PayPal indisponible')))
      s.onerror = () => {
        if (loaded[namespace] === entry) loaded[namespace] = undefined
        reject(new Error('PayPal indisponible'))
      }
    }),
  }
  loaded[namespace] = entry
  document.head.appendChild(s)
  return entry.promise
}

export function loadPayPalOrders(lang: string): Promise<any> {
  return load('paypalOrders', ORDERS_PARAMS, lang, { 'data-namespace': 'paypalOrders' })
}

export function loadPayPal(lang: string): Promise<any> {
  return load('paypal', SDK_PARAMS, lang, { 'data-sdk-integration-source': 'button-factory' })
}
