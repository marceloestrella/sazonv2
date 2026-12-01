import { create } from 'zustand'

import type { ServiceRequest } from '../lib/api'
import { useSessionStore } from './session.store'

interface ToastData {
  message: string
  id: number
}

interface ArrivalData {
  name: string
  color: string
}

interface UiState {
  orderSheetOpen: boolean
  openOrderSheet: () => void
  closeOrderSheet: () => void
  toast: ToastData | null
  arrival: ArrivalData | null
  waiterOpen: boolean
  waiterPending: boolean
  billRequested: boolean
  serviceRequests: ServiceRequest[]
  serviceRequestsRevision: number
  beginServiceRequestsRefresh: () => number
  setServiceRequests: (requests: ServiceRequest[], revision: number) => void
  requestBill: () => void
  showToast: (message: string) => void
  dismissToast: () => void
  showArrival: (name: string, color: string) => void
  dismissArrival: () => void
  setWaiterOpen: (open: boolean) => void
  triggerWaiter: () => void
}

let toastTimer: ReturnType<typeof setTimeout> | null = null
let arrivalTimer: ReturnType<typeof setTimeout> | null = null
let waiterTimer: ReturnType<typeof setTimeout> | null = null

export const useUiStore = create<UiState>()((set, get) => ({
  orderSheetOpen: false,
  openOrderSheet: () => set({ orderSheetOpen: true }),
  closeOrderSheet: () => set({ orderSheetOpen: false }),
  toast: null,
  arrival: null,
  waiterOpen: false,
  waiterPending: false,
  billRequested: false,
  serviceRequests: [],
  serviceRequestsRevision: 0,
  beginServiceRequestsRefresh: () => {
    const revision = get().serviceRequestsRevision + 1
    set({ serviceRequestsRevision: revision })
    return revision
  },
  setServiceRequests: (serviceRequests, revision) => {
    if (revision !== useUiStore.getState().serviceRequestsRevision) return
    const myName = useSessionStore.getState().myName
    const myBillRequest = serviceRequests.find((request) =>
      request.kind === 'bill' &&
      request.status !== 'resolved' &&
      request.status !== 'cancelled' &&
      request.guestName === myName)
    set({ serviceRequests, billRequested: Boolean(myBillRequest) })

    if (!myBillRequest) {
      useSessionStore.getState().setBillRequestSelection(null)
    } else if (myBillRequest.guestNames && myBillRequest.method && myBillRequest.tipPercent != null) {
      useSessionStore.getState().setBillRequestSelection({
        guestNames: myBillRequest.guestNames,
        method: myBillRequest.method,
        tipPercent: myBillRequest.tipPercent,
      })
    }
  },
  requestBill: () => set((state) => ({
    billRequested: true,
    serviceRequestsRevision: state.serviceRequestsRevision + 1,
  })),
  showToast: (message) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: { message, id: Date.now() } })
    toastTimer = setTimeout(() => set({ toast: null }), 2600)
  },
  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: null })
  },
  showArrival: (name, color) => {
    if (arrivalTimer) clearTimeout(arrivalTimer)
    set({ arrival: { name, color } })
    arrivalTimer = setTimeout(() => set({ arrival: null }), 4000)
  },
  dismissArrival: () => {
    if (arrivalTimer) clearTimeout(arrivalTimer)
    set({ arrival: null })
  },
  setWaiterOpen: (open) => set({ waiterOpen: open }),
  triggerWaiter: () => {
    if (waiterTimer) clearTimeout(waiterTimer)
    set({ waiterPending: true, waiterOpen: false })
    waiterTimer = setTimeout(() => set({ waiterPending: false }), 7000)
  },
}))
