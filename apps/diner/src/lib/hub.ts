import { hasJoinedCurrentConnection, invoke, setJoinParams } from './realtime'
import { sig } from './sig'
import type { CartItem, Round, ToneKey } from '../types'

// ── Server DTO shapes (see @nodedr-restaurant/types diner.ts) ─
export interface ServerCartItemDto {
  dishId: string
  name: string
  tone: string
  qty: number
  unitPrice: number
  lineTotal: number
  options: string[]
  removals: string[]
  notes: string
  who: string
  whoColor: string
  modifierIds?: string[]
}

interface ServerRoundDto {
  id: number | string
  items: ServerCartItemDto[]
  time: string
  who: string
}

// ── Mapper: server round → local Round ───────────────────────
export function serverRoundToLocal(dto: ServerRoundDto, myName: string): Round {
  return {
    id: String(dto.id),
    time: dto.time,
    who: dto.who,
    items: dto.items.map((it): CartItem => {
      const partial = {
        dishId: it.dishId,
        options: it.options,
        removals: it.removals,
        notes: it.notes,
        who: it.who,
      }
      return {
        key: sig(partial),
        dishId: it.dishId,
        name: it.name,
        tone: it.tone as ToneKey,
        qty: it.qty,
        unitPrice: it.unitPrice,
        lineTotal: it.lineTotal,
        options: it.options,
        removals: it.removals,
        notes: it.notes,
        who: it.who,
        whoColor: it.whoColor,
        isMe: it.who === myName,
        modifierIds: it.modifierIds ?? [],
      }
    }),
  }
}

// ── Helper: map local CartItem[] to server DTO ───────────────
function toServerItems(items: CartItem[]): ServerCartItemDto[] {
  return items.map((it) => ({
    dishId: it.dishId,
    name: it.name,
    tone: it.tone,
    qty: it.qty,
    unitPrice: it.unitPrice,
    lineTotal: it.lineTotal,
    options: it.options,
    removals: it.removals,
    notes: it.notes,
    who: it.who,
    whoColor: it.whoColor,
    modifierIds: it.modifierIds ?? [],
  }))
}

// ── Table actions ────────────────────────────────────────────
// The socket is bound to its table by hubJoinTableGroup; the tableId kept in
// the other signatures is the QR token and only documents the call site.

export async function hubJoinTableGroup(
  tableId: string,
  guestId: number,
  _name: string,
  _color: string,
  announce = false,
): Promise<void> {
  const params = { qrToken: tableId, guestId }
  setJoinParams(params)
  // The connection already joined this table without announcing: only an
  // announcing join (first arrival) still has something to tell the server.
  if (!announce && hasJoinedCurrentConnection(params)) return
  await invoke('JoinTableGroup', { ...params, announce })
}

// One idempotency key per basket: a retry after a dropped connection gets the
// same round back instead of sending it to the kitchen twice.
// crypto.randomUUID only exists in secure contexts (HTTPS/localhost); over a
// LAN http:// origin it is undefined, so fall back to getRandomValues.
function newRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

const sendKeys = new WeakMap<CartItem[], string>()

export async function hubSendOrder(_tableId: string, items: CartItem[], who: string): Promise<boolean> {
  let requestId = sendKeys.get(items)
  if (!requestId) {
    requestId = newRequestId()
    sendKeys.set(items, requestId)
  }
  const data = await invoke('SendOrder', { items: toServerItems(items), who, requestId, keys: items.map((item) => item.key) })
  return data != null
}

export async function hubGetCart(_tableId?: string): Promise<ServerCartItemDto[]> {
  return invoke('GetCart')
}

export async function hubCallWaiter(_tableId: string, reason: string, _guestName: string): Promise<void> {
  await invoke('CallWaiter', reason)
}

export async function hubRequestBill(_tableId: string, _guestName: string): Promise<void> {
  await invoke('RequestBill')
}

export async function hubRequestPayment(
  _tableId: string,
  _myName: string,
  guestNames: string[],
  method: 'cash' | 'card',
  tipPercent: number,
): Promise<void> {
  await invoke('RequestPayment', { guestNames, method, tipPercent })
}

export async function hubAddCartItem(_tableId: string, item: CartItem): Promise<void> {
  const [dto] = toServerItems([item])
  await invoke('AddCartItem', dto, item.key)
}

export async function hubRemoveCartItem(_tableId: string, key: string): Promise<void> {
  await invoke('RemoveCartItem', key)
}

export async function hubIncrementCartItem(_tableId: string, item: CartItem, delta: number): Promise<void> {
  const [dto] = toServerItems([item])
  await invoke('IncrementCartItem', dto, item.key, delta)
}
