// Payments the PayPal webhook did not announce are looked for every 10 min (server/utils/paymentCheck.ts).
export default defineNitroPlugin((nitro) => {
  if (import.meta.prerender || !paypalConfigured()) return
  const run = () => { checkPayments().catch(() => { /* logged by checkPayments */ }) }
  const first = setTimeout(run, 60_000)
  const every = setInterval(run, 10 * 60_000)
  first.unref?.()
  every.unref?.()
  nitro.hooks.hook('close', () => { clearTimeout(first); clearInterval(every) })
})
