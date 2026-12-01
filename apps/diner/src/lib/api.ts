import type { Dish, Guest } from '../types'
import type { OrderTrackingEvent } from '../store/session.store'

// REST side of the sazonv2 backend for one table. The table is always the QR
// token from the URL (/t/:qrToken); the app stores it as `tableId`.
const base = (qrToken: string) => `/api/v1/diner/${encodeURIComponent(qrToken)}`

export interface Category {
  id: string
  label: string
  emoji?: string
  menuGroup?: 'comida' | 'bebida'
}

export interface MenuData {
  dishes: Dish[]
  categories: Category[]
  featured: string[]
  popularDrinks: string[]
}

export interface WifiInfo {
  ssid: string
  password: string
}

export async function fetchWifi(qrToken: string): Promise<WifiInfo> {
  return getJson<WifiInfo>(`${base(qrToken)}/wifi`)
}

export interface TableReference {
  id: string
  number: string
}

export class TableSessionExpiredError extends Error {}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return await res.json() as T
}

export async function fetchMenu(qrToken: string): Promise<MenuData> {
  const data = await getJson<{
    categories: { id: string; label: string; emoji: string | null; menuGroup: 'comida' | 'bebida' }[]
    featured: string[]
    popularDrinks: string[]
    dishes: {
      id: string; name: string; description: string; price: number
      categoryId: string; tone: string; tags: string[]
      mods: NonNullable<Dish['mods']>; remove: string[]; image: string | null
      menuGroup: 'comida' | 'bebida'; subcategory: string | null
      availableFrom: string | null; availableTo: string | null; adultsOnly: boolean
    }[]
  }>(`${base(qrToken)}/menu`)
  return {
    categories: data.categories.map((c) => ({ ...c, emoji: c.emoji ?? undefined })),
    featured: data.featured,
    popularDrinks: data.popularDrinks,
    dishes: data.dishes.map((d) => ({
      id: d.id,
      name: d.name,
      desc: d.description,
      price: d.price,
      cat: d.categoryId,
      tone: d.tone as Dish['tone'],
      tags: d.tags,
      mods: d.mods,
      remove: d.remove,
      image: d.image ?? undefined,
      group: d.menuGroup,
      subcat: d.subcategory ?? undefined,
      schedule: d.availableFrom || d.availableTo
        ? { from: d.availableFrom ?? undefined, to: d.availableTo ?? undefined }
        : undefined,
      adults: d.adultsOnly,
    })),
  }
}

export async function resolveTable(qrToken: string): Promise<TableReference> {
  const table = await getJson<{ tableId: string; number: string }>(base(qrToken))
  return { id: table.tableId, number: table.number }
}

export async function joinTableRest(
  tableId: string,
  name: string,
  color: string,
  guestId?: number | null,
): Promise<{ guestId: number; created: boolean }> {
  const res = await fetch(`${base(tableId)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, color, guestId: guestId ?? null }),
  })
  if (res.status === 410) throw new TableSessionExpiredError('La sesión de la mesa terminó')
  if (!res.ok) throw new Error(`join ${res.status}`)
  const data = await res.json() as { guestId: number; created: boolean }
  return { guestId: data.guestId, created: Boolean(data.created) }
}

export interface TableSessionState {
  guests: Guest[]
  paidGuestNames: string[]
  wholeTablePaid: boolean
}

export async function fetchTableSessionState(tableId: string): Promise<TableSessionState> {
  const data = await getJson<{
    guests: { id: number; name: string; color: string }[]
    paidGuestNames: string[]
    wholeTablePaid: boolean
  }>(`${base(tableId)}/session`)
  return {
    guests: data.guests.map((g) => ({ id: g.id, name: g.name, color: g.color, isMe: false })),
    paidGuestNames: data.paidGuestNames ?? [],
    wholeTablePaid: Boolean(data.wholeTablePaid),
  }
}

export async function fetchTableSession(tableId: string): Promise<Guest[]> {
  return (await fetchTableSessionState(tableId)).guests
}

export async function fetchTableOrders(tableId: string): Promise<unknown[]> {
  return await getJson<unknown[]>(`${base(tableId)}/orders`)
}

export interface ServiceRequest {
  eventId: string
  kind: 'call' | 'bill'
  reason: string
  guestName: string
  status: 'open' | 'acknowledged' | 'resolved' | 'cancelled'
  createdAt: string
  guestNames?: string[] | null
  method?: 'cash' | 'card' | null
  tipPercent?: number | null
}

export async function fetchServiceRequests(tableId: string): Promise<ServiceRequest[]> {
  return await getJson<ServiceRequest[]>(`${base(tableId)}/service-requests`)
}

export async function fetchOrderTracking(tableId: string): Promise<OrderTrackingEvent[]> {
  return await getJson<OrderTrackingEvent[]>(`${base(tableId)}/order-tracking`)
}
