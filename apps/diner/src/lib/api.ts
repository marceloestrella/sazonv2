import type { Dish, Guest } from '../types'
import type { OrderTrackingEvent } from '../store/session.store'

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

export interface TableReference {
  id: string
  number: string
}

export class TableSessionExpiredError extends Error {}

export async function fetchMenu(): Promise<MenuData> {
  const res = await fetch('/api/menu')
  if (!res.ok) throw new Error(`/api/menu ${res.status}`)
  const data = await res.json()
  return {
    categories: data.categories,
    featured: data.featured,
    popularDrinks: data.popularDrinks ?? [],
    dishes: (data.dishes as {
      id: string; name: string; description: string; price: number
      categoryId: string; tone: string; tags: string[]
      mods: Dish['mods']; remove: string[]; image: string | null
      menuGroup?: 'comida' | 'bebida'; subcategory?: string | null
      availableFrom?: string | null; availableTo?: string | null; adultsOnly?: boolean
    }[]).map((d) => ({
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
      group: d.menuGroup ?? 'comida', subcat: d.subcategory ?? undefined,
      schedule: d.availableFrom || d.availableTo ? { from: d.availableFrom ?? undefined, to: d.availableTo ?? undefined } : undefined,
      adults: d.adultsOnly ?? false,
    })),
  }
}

export async function resolveTableNumber(number: string): Promise<TableReference> {
  const res = await fetch(`/api/tables/by-number/${encodeURIComponent(number)}`)
  if (!res.ok) throw new Error(`/api/tables/by-number/${number} ${res.status}`)
  const table = await res.json() as { id: number; number: number }
  return { id: String(table.id), number: String(table.number) }
}

export async function joinTableRest(
  tableId: string,
  name: string,
  color: string,
  guestId?: number | null,
): Promise<{ guestId: number; created: boolean }> {
  const res = await fetch(`/api/tables/${tableId}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, color, guestId }),
  })
  if (res.status === 410) throw new TableSessionExpiredError('La sesión de la mesa terminó')
  if (!res.ok) throw new Error(`/api/tables/${tableId}/join ${res.status}`)
  const data = await res.json()
  return { guestId: data.guestId, created: Boolean(data.created) }
}

export interface TableSessionState {
  guests: Guest[]
  paidGuestNames: string[]
  wholeTablePaid: boolean
}

export async function fetchTableSessionState(tableId: string): Promise<TableSessionState> {
  const res = await fetch(`/api/tables/${tableId}/session`)
  if (!res.ok) throw new Error(`/api/tables/${tableId}/session ${res.status}`)
  const data = await res.json()
  return {
    guests: (data.guests as { id: number; name: string; color: string }[]).map((g) => ({
      id: g.id,
      name: g.name,
      color: g.color,
      isMe: false,
    })),
    paidGuestNames: (data.paidGuestNames as string[] | null) ?? [],
    wholeTablePaid: Boolean(data.wholeTablePaid),
  }
}

export async function fetchTableSession(tableId: string): Promise<Guest[]> {
  return (await fetchTableSessionState(tableId)).guests
}

export async function fetchTableOrders(tableId: string): Promise<unknown[]> {
  const res = await fetch(`/api/tables/${tableId}/orders`)
  if (!res.ok) throw new Error(`/api/tables/${tableId}/orders ${res.status}`)
  return await res.json() as unknown[]
}

export interface ServiceRequest {
  eventId: number
  kind: 'call' | 'bill'
  reason: string
  guestName: string
  status: 'open' | 'acknowledged' | 'resolved' | 'captured' | 'in_kitchen' | 'cancelled'
  createdAt: string
  guestNames?: string[] | null
  method?: 'cash' | 'card' | null
  tipPercent?: number | null
}

export async function fetchServiceRequests(tableId: string): Promise<ServiceRequest[]> {
  const res = await fetch(`/api/tables/${tableId}/service-requests`)
  if (!res.ok) throw new Error(`/api/tables/${tableId}/service-requests ${res.status}`)
  return await res.json() as ServiceRequest[]
}

export async function fetchOrderTracking(tableId: string): Promise<OrderTrackingEvent[]> {
  const res = await fetch(`/api/tables/${tableId}/order-tracking`)
  if (!res.ok) throw new Error(`/api/tables/${tableId}/order-tracking ${res.status}`)
  return await res.json() as OrderTrackingEvent[]
}
