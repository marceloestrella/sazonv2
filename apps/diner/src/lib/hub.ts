import { signalR, getConnection } from './signalr'
import { sig } from './sig'
import type { CartItem, Round, ToneKey } from '../types'

// ── Server DTO shapes (camelCase from System.Text.Json) ──────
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
      }
    }),
  }
}

// ── Helper: map local CartItem[] to server DTO ───────────────
function toServerItems(items: CartItem[]) {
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
  }))
}

function connected(): boolean {
  return getConnection().state === signalR.HubConnectionState.Connected
}

function ensureConnected(): void {
  if (!connected()) throw new Error('Sin conexión con la mesa')
}

// ── Typed hub invocations ────────────────────────────────────

export async function hubJoinTable(tableId: string, name: string, color: string): Promise<void> {
  if (!connected()) return
  await getConnection().invoke('JoinTable', Number(tableId) || tableId, name, color)
}

export async function hubJoinTableGroup(
  tableId: string,
  guestId: number,
  name: string,
  color: string,
  announce = false,
): Promise<void> {
  if (!connected()) return
  await getConnection().invoke('JoinTableGroup', Number(tableId) || tableId, guestId, name, color, announce)
}

export async function hubSendOrder(tableId: string, items: CartItem[], who: string): Promise<void> {
  ensureConnected()
  await getConnection().invoke('SendOrder', Number(tableId) || tableId, {
    items: toServerItems(items),
    who,
  })
}

export async function hubCallWaiter(tableId: string, reason: string, guestName: string): Promise<void> {
  if (!connected()) return
  await getConnection().invoke('CallWaiter', Number(tableId) || tableId, reason, guestName)
}

export async function hubRequestBill(tableId: string, guestName: string): Promise<void> {
  if (!connected()) return
  await getConnection().invoke('RequestBill', Number(tableId) || tableId, guestName)
}

export async function hubRequestPayment(tableId: string, myName: string, guestNames: string[], method: 'cash' | 'card', tipPercent: number): Promise<void> {
  ensureConnected()
  await getConnection().invoke('RequestPayment', Number(tableId) || tableId, myName, guestNames, method, tipPercent)
}

export async function hubAddCartItem(tableId: string, item: CartItem): Promise<void> {
  ensureConnected()
  const [dto] = toServerItems([item])
  await getConnection().invoke('AddCartItem', Number(tableId) || tableId, dto, item.key)
}

export async function hubRemoveCartItem(tableId: string, key: string): Promise<void> {
  ensureConnected()
  await getConnection().invoke('RemoveCartItem', Number(tableId) || tableId, key)
}
