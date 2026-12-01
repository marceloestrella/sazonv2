import { create } from 'zustand'
import type { CartItem } from '../types'
import { sig } from '../lib/sig'
import { hubSendOrder } from '../lib/hub'
import { actionErrorMessage } from '../lib/realtime'
import { useUiStore } from './ui.store'

let sendTimer: ReturnType<typeof setTimeout> | undefined
export const SEND_DELAY_MS = 8000

interface CartState {
  cart: CartItem[]
  addItem: (item: Omit<CartItem, 'key'>) => void
  replaceCart: (items: Omit<CartItem, 'key'>[]) => void
  changeQty: (key: string, qty: number) => void
  removeItem: (key: string) => void
  clearCart: () => void
  // inFlight: the countdown ended and SendOrder is running; snapshots from our own send must not cancel it.
  pendingSend: { startedAt: number; tableId: string; items: CartItem[]; who: string; inFlight?: boolean } | null
  startPendingSend: (tableId: string, items: CartItem[], who: string) => void
  sendPendingNow: () => void
  cancelPendingSend: () => void
  dropPendingSend: () => void
}

export const useCartStore = create<CartState>()(
  (set, get) => {
    const flushPendingSend = () => {
      const pending = get().pendingSend
      if (!pending || pending.inFlight) return
      if (sendTimer) clearTimeout(sendTimer)
      sendTimer = undefined
      const remaining = pending.items.filter((sent) => get().cart.some((item) => item.key === sent.key))
      if (!remaining.length) {
        set({ pendingSend: null })
        useUiStore.getState().showToast('Tu pedido ya fue enviado')
        return
      }
      set({ pendingSend: { ...pending, inFlight: true } })
      void hubSendOrder(pending.tableId, remaining, pending.who).then((sent) => {
        if (!sent) useUiStore.getState().showToast('Tu pedido ya fue enviado')
        set({ pendingSend: null })
      }).catch((err) => {
        console.warn('[Mesa] no se pudo enviar el pedido —', err)
        set({ pendingSend: null })
        useUiStore.getState().showToast(actionErrorMessage(err, 'No se pudo enviar el pedido. Tu carrito sigue intacto.'))
      })
    }
    return {
      cart: [],
      pendingSend: null,
      startPendingSend: (tableId, items, who) => {
        if (sendTimer) clearTimeout(sendTimer)
        const pendingSend = { startedAt: Date.now(), tableId, items: [...items], who }
        set({ pendingSend })
        sendTimer = setTimeout(flushPendingSend, SEND_DELAY_MS)
      },
      sendPendingNow: () => flushPendingSend(),
      cancelPendingSend: () => { if (sendTimer) clearTimeout(sendTimer); sendTimer = undefined; set({ pendingSend: null }); useUiStore.getState().openOrderSheet() },
      dropPendingSend: () => { if (sendTimer) clearTimeout(sendTimer); sendTimer = undefined; set({ pendingSend: null }) },
      addItem: (item) => {
        const key = sig(item)
        set((s) => {
          const existing = s.cart.find((i) => i.key === key)
          if (existing) {
            return {
              cart: s.cart.map((i) =>
                i.key === key
                  ? { ...i, qty: i.qty + item.qty, lineTotal: (i.qty + item.qty) * i.unitPrice }
                  : i
              ),
            }
          }
          return { cart: [...s.cart, { ...item, key }] }
        })
      },
      replaceCart: (items) => set({
        cart: items.map((item) => ({ ...item, key: sig(item) })),
      }),
      changeQty: (key, qty) =>
        set((s) => ({
          cart:
            qty <= 0
              ? s.cart.filter((i) => i.key !== key)
              : s.cart.map((i) =>
                  i.key === key ? { ...i, qty, lineTotal: qty * i.unitPrice } : i
                ),
        })),
      removeItem: (key) => set((s) => ({ cart: s.cart.filter((i) => i.key !== key) })),
      clearCart: () => set({ cart: [] }),
    }
  }
)
