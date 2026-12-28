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
  start_time?: string
  billing_info?: {
    next_billing_time?: string
    last_payment?: { time?: string; amount?: { value?: string; currency_code?: string } }
    cycle_executions?: { tenure_type?: string; cycles_completed?: number }[]
    failed_payments_count?: number // payments that failed since the last success (PayPal retries, then suspends)
    outstanding_balance?: { value?: string }
  }
  subscriber?: { email_address?: string; payer_id?: string; name?: { given_name?: string; surname?: string } }
}

/** null when PayPal does not know this id. */
export async function getSubscription(id: string): Promise<PayPalSubscription | null> {
  const get = async () => fetch(`${cfg().base}/v1/billing/subscriptions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
    signal: AbortSignal.timeout(30_000),
  })
  let res = await get()
  if (res.status === 403) { token = null; res = await get() } // feature switched on since the token was issued
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`PayPal subscription ${id}: HTTP ${res.status}`)
  return (await res.json()) as PayPalSubscription
}

/** One-time order (shop packs): what the capture / order read returns that we use. */
export interface PayPalOrder {
  id: string
  status: string // CREATED, APPROVED, COMPLETED...
  payer?: { name?: { given_name?: string; surname?: string } }
  purchase_units?: {
    custom_id?: string
    payments?: { captures?: { id: string; status: string; amount?: { value?: string; currency_code?: string }; create_time?: string;
      seller_receivable_breakdown?: { paypal_fee?: { value?: string } } }[] }
  }[]
}

async function ordersCall(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Response> {
  const call = async () => fetch(`${cfg().base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000), // a hung PayPal call must not hold a claim (finishUpgrade) for minutes
  })
  let res = await call()
  if (res.status === 403) { token = null; res = await call() }
  return res
}

/** Creates a one-time EUR order of one item; the server decides the amount (never the browser). */
export async function createOrder(o: { amount: string; name: string; description: string; customId: string; sku: string }): Promise<string> {
  const res = await ordersCall('POST', '/v2/checkout/orders', {
    intent: 'CAPTURE',
    purchase_units: [{
      custom_id: o.customId,
      description: o.description.slice(0, 127),
      amount: { currency_code: 'EUR', value: o.amount, breakdown: { item_total: { currency_code: 'EUR', value: o.amount } } },
      items: [{ name: o.name.slice(0, 127), description: o.description.slice(0, 127), sku: o.sku, quantity: '1', category: 'DIGITAL_GOODS',
        unit_amount: { currency_code: 'EUR', value: o.amount } }],
    }],
    application_context: { brand_name: 'Create France', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' },
  })
  if (!res.ok) throw new Error(`PayPal order: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`)
  return ((await res.json()) as PayPalOrder).id
}

/**
 * Grade upgrade (owner 2026-12-10, server/utils/gradeUpgrade.ts): a subscription created here, not in the browser, so the
 * buyer cannot change the amount. It starts on the old subscription's next billing date and charges the prorated
 * difference at once as its setup fee (PayPal: "any setup or one-time fee [...] is charged immediately upon sign-up").
 */
export async function createServerSubscription(o: { planId: string; customId: string; startTime?: string; setupFee?: string }): Promise<string> {
  const res = await ordersCall('POST', '/v1/billing/subscriptions', {
    plan_id: o.planId,
    custom_id: o.customId,
    ...(o.startTime ? { start_time: o.startTime } : {}),
    ...(o.setupFee ? { plan: { payment_preferences: { setup_fee: { currency_code: 'EUR', value: o.setupFee }, setup_fee_failure_action: 'CANCEL', auto_bill_outstanding: true } } } : {}),
    application_context: { brand_name: 'Create France', shipping_preference: 'NO_SHIPPING', user_action: 'SUBSCRIBE_NOW' },
  })
  if (!res.ok) throw new Error(`PayPal subscription create: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`)
  return ((await res.json()) as { id: string }).id
}

/** Cancels a subscription on the merchant side (the grade stays until the end of the period already paid). */
export async function cancelSubscription(id: string, reason: string): Promise<boolean> {
  const res = await ordersCall('POST', `/v1/billing/subscriptions/${encodeURIComponent(id)}/cancel`, { reason: reason.slice(0, 127) })
  if (res.status === 204 || res.status === 200) return true
  console.warn(`[grades] cancel ${id}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`)
  return false
}

/**
 * Captures an approved order; an order already captured is read back instead (replay of the browser call).
 * When PayPal refuses the capture (422: INSTRUMENT_DECLINED, PAYER_ACTION_REQUIRED, PAYEE_ACCOUNT_RESTRICTED...), the
 * order is read back with the refusal in `captureIssue`: no money was taken (owner 2026-12-10: a buyer was shown "PayPal
 * still validating" while nothing had been captured, and the reason was lost).
 */
export async function captureOrder(id: string): Promise<(PayPalOrder & { captureIssue?: string }) | null> {
  const res = await ordersCall('POST', `/v2/checkout/orders/${encodeURIComponent(id)}/capture`, {})
  if (res.ok) return (await res.json()) as PayPalOrder
  if (res.status === 404) return null
  if (res.status === 422) {
    const j: any = await res.json().catch(() => ({}))
    const issue = String(j?.details?.[0]?.issue ?? j?.name ?? 'UNPROCESSABLE_ENTITY')
    if (issue !== 'ORDER_ALREADY_CAPTURED') {
      console.warn(`[shop] capture ${id} refused by PayPal: ${issue} - ${j?.details?.[0]?.description ?? j?.message ?? ''} (debug_id ${j?.debug_id ?? '?'})`)
    }
    const order = await getOrder(id)
    return order && issue !== 'ORDER_ALREADY_CAPTURED' ? { ...order, captureIssue: issue } : order
  }
  throw new Error(`PayPal capture ${id}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`)
}

export async function getOrder(id: string): Promise<PayPalOrder | null> {
  const res = await ordersCall('GET', `/v2/checkout/orders/${encodeURIComponent(id)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`PayPal order ${id}: HTTP ${res.status}`)
  return (await res.json()) as PayPalOrder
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

/** Payments of one subscription, up to date at once (unlike the Transaction Search below, a few hours late). */
export async function subscriptionTransactions(id: string, start: Date, end: Date) {
  const q = new URLSearchParams({ start_time: start.toISOString(), end_time: end.toISOString() })
  const res = await ordersCall('GET', `/v1/billing/subscriptions/${encodeURIComponent(id)}/transactions?${q}`)
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`PayPal subscription transactions ${id}: HTTP ${res.status}`)
  const j: any = await res.json()
  return ((j.transactions ?? []) as any[]).map((t) => ({
    id: String(t.id),
    status: String(t.status ?? ''), // COMPLETED, DECLINED, PARTIALLY_REFUNDED, PENDING, REFUNDED, FAILED
    time: String(t.time),
    gross: Number(t.amount_with_breakdown?.gross_amount?.value ?? 0),
    fee: Math.abs(Number(t.amount_with_breakdown?.fee_amount?.value ?? 0)),
    currency: String(t.amount_with_breakdown?.gross_amount?.currency_code ?? 'EUR'),
  }))
}

export interface PayPalTxn {
  id: string
  time: string
  ref: string | null // subscription id (I-...) or the original transaction of a refund
  refType: string | null // SUB, TXN...
  event: string // T0002 = subscription payment, T11xx = refunds / reversals
  status: string // S success, P pending, V reversed, D denied
  gross: number
  fee: number // positive amount taken by PayPal
  currency: string
  payer: string | null
}

/**
 * Transaction Search API (the app needs the "Transaction search" feature on developer.paypal.com). One call covers at
 * most 31 days; data can lag ~3 h behind. Throws with the HTTP status so the dashboard can explain a 403.
 */
export async function searchTransactions(start: Date, end: Date): Promise<PayPalTxn[]> {
  try {
    return await searchOnce(start, end)
  } catch (e: any) {
    if (e?.status !== 403) throw e
    token = null // a feature just switched on in the app only shows up in a NEW token: ask again, once
    return searchOnce(start, end)
  }
}

async function searchOnce(start: Date, end: Date): Promise<PayPalTxn[]> {
  const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z')
  const out: PayPalTxn[] = []
  for (let page = 1; page <= 20; page++) {
    const q = new URLSearchParams({
      start_date: iso(start),
      end_date: iso(end),
      fields: 'transaction_info,payer_info',
      page_size: '500',
      page: String(page),
    })
    const res = await fetch(`${cfg().base}/v1/reporting/transactions?${q}`, { headers: { Authorization: `Bearer ${await accessToken()}` } })
    if (!res.ok) {
      const err: any = new Error(`PayPal transactions: HTTP ${res.status}`)
      err.status = res.status
      throw err
    }
    const j: any = await res.json()
    for (const d of j.transaction_details ?? []) {
      const t = d.transaction_info ?? {}
      out.push({
        id: t.transaction_id,
        time: t.transaction_initiation_date,
        ref: t.paypal_reference_id ?? null,
        refType: t.paypal_reference_id_type ?? null,
        event: t.transaction_event_code ?? '',
        status: t.transaction_status ?? '',
        gross: Number(t.transaction_amount?.value ?? 0),
        fee: Math.abs(Number(t.fee_amount?.value ?? 0)),
        currency: t.transaction_amount?.currency_code ?? 'EUR',
        payer: d.payer_info?.payer_name?.alternate_full_name ?? null,
      })
    }
    if (page >= (j.total_pages ?? 1)) break
  }
  return out
}
