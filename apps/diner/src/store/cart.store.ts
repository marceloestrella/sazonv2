import { create } from 'zustand'
import type { CartItem } from '../types'
import { sig } from '../lib/sig'
import { hubSendOrder } from '../lib/hub'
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
  pendingSend: { startedAt: number; tableId: string; items: CartItem[]; who: string } | null
  startPendingSend: (tableId: string, items: CartItem[], who: string) => void
  cancelPendingSend: () => void
}

export const useCartStore = create<CartState>()(
  (set) => ({
      cart: [],
      pendingSend: null,
      startPendingSend: (tableId, items, who) => {
        if (sendTimer) clearTimeout(sendTimer)
        const pendingSend = { startedAt: Date.now(), tableId, items: [...items], who }
        set({ pendingSend })
        sendTimer = setTimeout(() => {
          void hubSendOrder(tableId, pendingSend.items, who).then(() => {
            set((s) => ({ cart: s.cart.filter((item) => !pendingSend.items.some((sent) => sent.key === item.key)), pendingSend: null }))
          }).catch(() => {
            set({ pendingSend: null })
            useUiStore.getState().showToast('No se pudo enviar el pedido. Tu carrito sigue intacto.')
          })
        }, SEND_DELAY_MS)
      },
      cancelPendingSend: () => { if (sendTimer) clearTimeout(sendTimer); sendTimer = undefined; set({ pendingSend: null }); useUiStore.getState().openOrderSheet() },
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
  })
)
