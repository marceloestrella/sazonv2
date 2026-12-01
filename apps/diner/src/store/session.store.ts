import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Dish, Guest } from '../types'
import { MY_COLOR } from '../data/menu.data'

export interface PaymentRegisteredEvent {
  payment: {
    guestNames: string[]
  }
  payerName?: string | null
  tableId: string
  outstanding: number
  tableSessionStatus: string
}

export interface OrderTrackingEvent {
  eventId: number
  roundId: number | null
  status: 'open' | 'acknowledged' | 'on_the_way' | 'resolved' | 'cancelled'
  createdAt: string
  updatedAt: string | null
}

interface SessionState {
  tableId: string
  tableNumber: string
  myName: string
  guestId: number | null
  table: Guest[]
  activeDish: Dish | null
  payment: PaymentRegisteredEvent | null
  paidGuestNames: string[]
  wholeTablePaid: boolean
  billRequestSelection: { guestNames: string[]; method: 'cash' | 'card'; tipPercent: number } | null
  orderTrackingByRound: Record<string, OrderTrackingEvent>
  setTableId: (id: string, number?: string) => void
  setMyName: (name: string) => void
  setGuestId: (id: number) => void
  setTable: (guests: Guest[]) => void
  addGuest: (guest: Guest) => void
  removeGuest: (id: number) => void
  setActiveDish: (dish: Dish | null) => void
  setPayment: (payment: PaymentRegisteredEvent) => void
  setPaidAccounts: (paidGuestNames: string[], wholeTablePaid: boolean) => void
  setBillRequestSelection: (
    selection: { guestNames: string[]; method: 'cash' | 'card'; tipPercent: number } | null,
  ) => void
  setOrderTracking: (tracking: OrderTrackingEvent[]) => void
  upsertOrderTracking: (tracking: OrderTrackingEvent) => void
  joinTable: (id: number, name: string, color?: string) => void
  reset: () => void
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      tableId: '',
      tableNumber: '',
      myName: '',
      guestId: null,
      table: [],
      activeDish: null,
      payment: null,
      paidGuestNames: [],
      wholeTablePaid: false,
      billRequestSelection: null,
      orderTrackingByRound: {},
      setTableId: (id, number = id) => set((state) => ({
        tableId: id,
        tableNumber: number,
        ...(id !== state.tableId
          ? {
              payment: null,
              paidGuestNames: [],
              wholeTablePaid: false,
              billRequestSelection: null,
            }
          : {}),
      })),
      setMyName: (name) => set({ myName: name }),
      setGuestId: (id) => set({ guestId: id }),
      setTable: (guests) => set({ table: guests }),
      addGuest: (guest) =>
        set((s) => ({
          table: s.table.some((g) => g.id === guest.id)
            ? s.table.map((g) => g.id === guest.id ? { ...g, ...guest } : g)
            : [...s.table, guest],
        })),
      removeGuest: (id) =>
        set((s) => ({ table: s.table.filter((g) => g.id !== id) })),
      setActiveDish: (dish) => set({ activeDish: dish }),
      setPayment: (payment) => set((state) => ({
        payment,
        paidGuestNames: [...new Set([
          ...state.paidGuestNames,
          ...payment.payment.guestNames,
        ])],
        wholeTablePaid: state.wholeTablePaid || payment.payment.guestNames.length === 0,
      })),
      // The server's list is the source of truth (covers reloads and late joins).
      setPaidAccounts: (paidGuestNames, wholeTablePaid) => set({ paidGuestNames, wholeTablePaid }),
      setBillRequestSelection: (billRequestSelection) => set({ billRequestSelection }),
      setOrderTracking: (tracking) => set({
        orderTrackingByRound: Object.fromEntries(
          tracking
            .filter((event) => event.roundId !== null)
            .map((event) => [String(event.roundId), event]),
        ),
      }),
      upsertOrderTracking: (tracking) => {
        if (tracking.roundId === null) return
        set((state) => ({
          orderTrackingByRound: {
            ...state.orderTrackingByRound,
            [String(tracking.roundId)]: tracking,
          },
        }))
      },
      joinTable: (id, name, color = MY_COLOR) =>
        set((s) => ({
          myName: name,
          guestId: id,
          table: s.table.some((g) => g.id === id)
            ? s.table.map((g) => g.id === id ? { id, name, color, isMe: true } : { ...g, isMe: false })
            : [{ id, name, color, isMe: true }, ...s.table.filter((g) => !g.isMe)],
        })),
      reset: () => set({
        tableId: '',
        tableNumber: '',
        myName: '',
        guestId: null,
        table: [],
        activeDish: null,
        payment: null,
        paidGuestNames: [],
        wholeTablePaid: false,
        billRequestSelection: null,
        orderTrackingByRound: {},
      }),
    }),
    {
      // A mobile browser can discard a backgrounded SPA. Keep only the identity
      // needed to restore it; table, cart, and orders are rehydrated from the API.
      name: 'sazon_session_v1',
      partialize: ({ tableId, tableNumber, myName, guestId }) => ({ tableId, tableNumber, myName, guestId }),
    },
  ),
)
