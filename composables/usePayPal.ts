// PayPal SDK (subscription buttons of the shop), loaded only once and only when a grade card comes near the screen:
// it used to load with the page and slowed down the first display, mostly on mobile.
const SDK_URL =
  'https://www.paypal.com/sdk/js?client-id=AS93E-_QKCB8stw2HU5dxk4c6WjAI_Qbyp8fa5iIoPbHEtXPfhLmpP4qPgccCVIw5k4PK10gGz78eopO&vault=true&intent=subscription'

let loading: Promise<any> | null = null

// one-time orders (shop packs, components/BombPacks.vue): a second SDK instance in capture mode, under its own name
// (the subscription SDK above cannot create orders)
const ORDERS_URL =
  'https://www.paypal.com/sdk/js?client-id=AS93E-_QKCB8stw2HU5dxk4c6WjAI_Qbyp8fa5iIoPbHEtXPfhLmpP4qPgccCVIw5k4PK10gGz78eopO&currency=EUR&intent=capture&components=buttons'
let loadingOrders: Promise<any> | null = null

export function loadPayPalOrders(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('client only'))
  const w = window as any
  if (w.paypalOrders) return Promise.resolve(w.paypalOrders)
  if (!loadingOrders) {
    loadingOrders = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = ORDERS_URL
      s.async = true
      s.setAttribute('data-namespace', 'paypalOrders')
      s.onload = () => (w.paypalOrders ? resolve(w.paypalOrders) : reject(new Error('PayPal indisponible')))
      s.onerror = () => { loadingOrders = null; reject(new Error('PayPal indisponible')) }
      document.head.appendChild(s)
    })
  }
  return loadingOrders
}

export function loadPayPal(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('client only'))
  const w = window as any
  if (w.paypal) return Promise.resolve(w.paypal)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = SDK_URL
      s.async = true
      s.setAttribute('data-sdk-integration-source', 'button-factory')
      s.onload = () => (w.paypal ? resolve(w.paypal) : reject(new Error('PayPal indisponible')))
      s.onerror = () => { loading = null; reject(new Error('PayPal indisponible')) }
      document.head.appendChild(s)
    })
  }
  return loading
}
