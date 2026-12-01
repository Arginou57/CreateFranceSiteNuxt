import type { PayPalOrder } from './paypal'

// One-time shop packs (owner 2026-12-01): resource bombs bought on /boutique, delivered in game like the Patron's
// (Ranks action "bomb", the "days" field = how many). The amount always comes from here, never from the browser.

export interface ShopPack { id: string; bombs: number; price: string; name: string }

export const SHOP_PACKS: Record<string, ShopPack> = {
  'bombe-1': { id: 'bombe-1', bombs: 1, price: '1.99', name: '1 bombe de ressources' },
  'bombe-3': { id: 'bombe-3', bombs: 3, price: '4.99', name: '3 bombes de ressources' },
}

/** custom_id of a shop order: "shop|<pack>|<pseudo>". */
export function shopCustomId(pack: string, pseudo: string) {
  return `shop|${pack}|${pseudo}`
}

export function parseShopCustomId(v?: string | null): { pack: ShopPack; pseudo: string } | null {
  const [tag, pack, pseudo] = String(v ?? '').split('|')
  if (tag !== 'shop' || !SHOP_PACKS[pack] || !PSEUDO_RE.test(pseudo ?? '')) return null
  return { pack: SHOP_PACKS[pack], pseudo }
}

/**
 * A captured shop order: checks the amount against the pack, then (once per capture id) queues the bombs for Ranks and
 * records the payment for the admin dashboard. Used by the browser call and by the webhook (whichever comes first).
 */
export async function deliverShopCapture(o: PayPalOrder): Promise<{ ok: boolean; bombs?: number; pseudo?: string; isNew?: boolean; why?: string }> {
  const unit = o.purchase_units?.[0]
  const cap = unit?.payments?.captures?.[0]
  const parsed = parseShopCustomId(unit?.custom_id)
  if (!parsed) return { ok: false, why: 'not a shop order' }
  if (o.status !== 'COMPLETED' || !cap || cap.status !== 'COMPLETED') return { ok: false, why: `status ${cap?.status ?? o.status}` }
  if (cap.amount?.currency_code !== 'EUR' || cap.amount?.value !== parsed.pack.price) return { ok: false, why: 'amount mismatch' }
  const { pack, pseudo } = parsed
  return withStore((s) => {
    if (s.payments[cap.id]) return { ok: true, bombs: pack.bombs, pseudo, isNew: false }
    s.payments[cap.id] = {
      id: cap.id, sub: null, time: cap.create_time ?? new Date().toISOString(), gross: Number(cap.amount!.value),
      fee: Math.abs(Number(cap.seller_receivable_breakdown?.paypal_fee?.value ?? 0)), currency: 'EUR', kind: 'payment', item: pack.id, pseudo,
    }
    s.commands.push({ id: `bomb-${cap.id}`, sub: `shop-${o.id}`, pseudo, action: 'bomb', days: pack.bombs, reason: 'BOUTIQUE', createdAt: Date.now() })
    return { ok: true, bombs: pack.bombs, pseudo, isNew: true }
  })
}
