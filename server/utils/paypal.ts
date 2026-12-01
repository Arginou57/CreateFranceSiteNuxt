// PayPal REST API (live) for the grade subscriptions: OAuth token, subscription details, webhook signature check.
// Credentials come from runtimeConfig (NUXT_PAYPAL_CLIENT_ID / NUXT_PAYPAL_CLIENT_SECRET, GitHub Actions secrets → VPS env).

let token: { value: string; until: number } | null = null

function cfg() {
  const c = useRuntimeConfig()
  return { base: c.paypalApiBase as string, id: c.paypalClientId as string, secret: c.paypalClientSecret as string, webhookId: c.paypalWebhookId as string }
}

export function paypalConfigured(): boolean {
  const c = cfg()
  return !!(c.id && c.secret)
}

async function accessToken(): Promise<string> {
  if (token && Date.now() < token.until) return token.value
  const c = cfg()
  if (!c.id || !c.secret) throw new Error('PayPal credentials missing (NUXT_PAYPAL_CLIENT_SECRET)')
  const res = await fetch(`${c.base}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${c.id}:${c.secret}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  if (!res.ok) throw new Error(`PayPal token: HTTP ${res.status}`)
  const j: any = await res.json()
  // refreshed one minute before PayPal's expiry
  token = { value: j.access_token, until: Date.now() + Math.max(60, (j.expires_in ?? 3600) - 60) * 1000 }
  return token.value
}

export interface PayPalSubscription {
  id: string
  status: string // APPROVAL_PENDING, APPROVED, ACTIVE, SUSPENDED, CANCELLED, EXPIRED
  plan_id: string
  custom_id?: string
  billing_info?: { next_billing_time?: string; last_payment?: { time?: string } }
}

/** null when PayPal does not know this id. */
export async function getSubscription(id: string): Promise<PayPalSubscription | null> {
  const res = await fetch(`${cfg().base}/v1/billing/subscriptions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`PayPal subscription ${id}: HTTP ${res.status}`)
  return (await res.json()) as PayPalSubscription
}

/**
 * Asks PayPal whether a webhook call really comes from it. The event is passed RAW (not re-serialized): PayPal checks
 * the signature against the exact bytes it sent.
 */
export async function verifyWebhook(headers: Record<string, string | undefined>, rawBody: string): Promise<boolean> {
  const webhookId = cfg().webhookId
  if (!webhookId) throw new Error('NUXT_PAYPAL_WEBHOOK_ID missing')
  const h = (k: string) => JSON.stringify(headers[k] ?? '')
  const body = `{"auth_algo":${h('paypal-auth-algo')},"cert_url":${h('paypal-cert-url')},"transmission_id":${h('paypal-transmission-id')},`
    + `"transmission_sig":${h('paypal-transmission-sig')},"transmission_time":${h('paypal-transmission-time')},`
    + `"webhook_id":${JSON.stringify(webhookId)},"webhook_event":${rawBody}}`
  const res = await fetch(`${cfg().base}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body,
  })
  if (!res.ok) return false
  const j: any = await res.json()
  return j.verification_status === 'SUCCESS'
}
