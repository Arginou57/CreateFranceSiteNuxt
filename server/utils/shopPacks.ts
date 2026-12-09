import type { PayPalOrder } from './paypal'

// One-time shop packs (owner 2026-12-01): resource bombs bought on /boutique, delivered in game like the Patron's
// (Ranks action "bomb": tier = power, days = how many). Super clefs (owner 2026-12-09): Ranks action "superkey"
// (days = how many), credited by SuperKeyService.give once per capture id. The amount always comes from here, never
// from the browser.

export type BombPower = 'petite' | 'moyenne' | 'grosse'
export type ShopKind = 'bomb' | 'superkey'
/** count: bombs or Super clefs delivered (bought + offered); power: bombs only. */
export interface ShopPack { id: string; kind: ShopKind; power?: BombPower; count: number; price: string; name: string }

// Petite +25 %, Moyenne +75 %, Grosse +200 % (owner 2026-12-01); the kind (fishing, loot, XP, ores) is chosen in game
// packs "bought + offered" (owner 2026-12-01): 1, 3 + 1 offerte, 10 + 4 offertes; the price is the bought ones only
const free = (n: number) => (n ? ` + ${n} offerte${n > 1 ? 's' : ''}` : '')
const P = (power: BombPower, label: string, paid: number, free_: number, price: string): ShopPack =>
  ({ id: `${power}-${paid + free_}`, kind: 'bomb', power, count: paid + free_, price,
    name: `${paid} bombe${paid > 1 ? 's' : ''} ${label}${free(free_)}` })
// Super clefs (owner 2026-12-09): 1 = one Caisse Prestige opening; same "bought + offered" sizes, Petite prices ("vraiment pas chers")
const K = (paid: number, free_: number, price: string): ShopPack =>
  ({ id: `superclef-${paid + free_}`, kind: 'superkey', count: paid + free_, price,
    name: `${paid} Super clef${paid > 1 ? 's' : ''}${free(free_)}` })
export const SHOP_PACKS: Record<string, ShopPack> = Object.fromEntries([
  P('petite', 'Petite (+25 %)', 1, 0, '0.99'), P('petite', 'Petite (+25 %)', 3, 1, '2.99'), P('petite', 'Petite (+25 %)', 10, 4, '9.99'),
  P('moyenne', 'Moyenne (+75 %)', 1, 0, '1.99'), P('moyenne', 'Moyenne (+75 %)', 3, 1, '5.99'), P('moyenne', 'Moyenne (+75 %)', 10, 4, '19.99'),
  P('grosse', 'Grosse (+200 %)', 1, 0, '3.99'), P('grosse', 'Grosse (+200 %)', 3, 1, '11.99'), P('grosse', 'Grosse (+200 %)', 10, 4, '39.99'),
  K(1, 0, '0.99'), K(3, 1, '2.99'), K(10, 4, '9.99'),
].map((x) => [x.id, x]))

/** What a pack delivers, for the Discord messages: "3 bombes de ressources", "1 Super clef". */
export function shopPackLabel(pack: ShopPack) {
  const n = pack.count
  return pack.kind === 'superkey' ? `${n} Super clef${n > 1 ? 's' : ''}` : `${n} bombe${n > 1 ? 's' : ''} de ressources`
}

/** Bombs given each month with a grade, cumulative (owner 2026-12-01): one Ranks "bomb" command per power. */
export const GRADE_BOMBS: Record<string, BombPower[]> = {
  mecene: ['petite'],
  bienfaiteur: ['petite', 'moyenne'],
  patron: ['petite', 'moyenne', 'grosse'],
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
 * A captured shop order: checks the amount against the pack, then (once per capture id) queues the bombs or Super clefs
 * for Ranks and
 * records the payment for the admin dashboard. Used by the browser call and by the webhook (whichever comes first).
 */
export async function deliverShopCapture(o: PayPalOrder): Promise<{ ok: boolean; pack?: ShopPack; pseudo?: string; isNew?: boolean; why?: string }> {
  const unit = o.purchase_units?.[0]
  const cap = unit?.payments?.captures?.[0]
  const parsed = parseShopCustomId(unit?.custom_id)
  if (!parsed) return { ok: false, why: 'not a shop order' }
  if (o.status !== 'COMPLETED' || !cap || cap.status !== 'COMPLETED') return { ok: false, why: `status ${cap?.status ?? o.status}` }
  if (cap.amount?.currency_code !== 'EUR' || cap.amount?.value !== parsed.pack.price) return { ok: false, why: 'amount mismatch' }
  const { pack, pseudo } = parsed
  return withStore((s) => {
    if (s.payments[cap.id]) return { ok: true, pack, pseudo, isNew: false }
    s.payments[cap.id] = {
      id: cap.id, sub: null, time: cap.create_time ?? new Date().toISOString(), gross: Number(cap.amount!.value),
      fee: Math.abs(Number(cap.seller_receivable_breakdown?.paypal_fee?.value ?? 0)), currency: 'EUR', kind: 'payment', item: pack.id, pseudo,
    }
    // the command id is also the Super clef transaction id in Ranks (its ledger refuses a second credit)
    s.commands.push(pack.kind === 'superkey'
      ? { id: `superkey-${cap.id}`, sub: `shop-${o.id}`, pseudo, action: 'superkey', days: pack.count, reason: 'BOUTIQUE_SUPERCLEF', createdAt: Date.now() }
      : { id: `bomb-${cap.id}`, sub: `shop-${o.id}`, pseudo, action: 'bomb', tier: pack.power, days: pack.count, reason: 'BOUTIQUE', createdAt: Date.now() })
    return { ok: true, pack, pseudo, isNew: true }
  })
}
