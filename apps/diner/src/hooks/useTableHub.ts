import { useCallback, useEffect, useRef } from 'react'
import { getConnection, setJoinParams, setReconnectedHandler, startConnection, stopConnection } from '../lib/realtime'
import { hubGetCart, hubJoinTableGroup, serverRoundToLocal } from '../lib/hub'
import type { ServerCartItemDto } from '../lib/hub'
import {
  fetchOrderTracking,
  fetchServiceRequests,
  fetchTableOrders,
  fetchTableSession,
  fetchTableSessionState,
  joinTableRest,
  TableSessionExpiredError,
} from '../lib/api'
import { useSessionStore } from '../store/session.store'
import type { OrderTrackingEvent, PaymentRegisteredEvent } from '../store/session.store'
import { useRoundsStore } from '../store/rounds.store'
import { useUiStore } from '../store/ui.store'
import { useCartStore } from '../store/cart.store'
import { MY_COLOR } from '../data/menu.data'
import { sig } from '../lib/sig'
import type { ToneKey } from '../types'
import type { Guest } from '../types'
import type { CartItem } from '../types'

function dtoToCartItem(dto: ServerCartItemDto, myName: string): Omit<CartItem, 'key'> {
  return { dishId: dto.dishId, name: dto.name, tone: dto.tone as ToneKey, qty: dto.qty, unitPrice: dto.unitPrice, lineTotal: dto.lineTotal, options: dto.options, removals: dto.removals, notes: dto.notes, who: dto.who, whoColor: dto.whoColor, isMe: dto.who === myName, modifierIds: dto.modifierIds ?? [] }
}

interface EnsuredGuest {
  guestId: number
  created: boolean
}

const pendingGuestJoins = new Map<string, Promise<EnsuredGuest>>()

async function ensureGuestId(
  tableId: string,
  name: string,
  color: string,
  guestId: number | null,
): Promise<EnsuredGuest> {
  const key = `${tableId}:${name}:${guestId ?? 'new'}`
  const pending = pendingGuestJoins.get(key)
  if (pending) return pending

  const promise = joinTableRest(tableId, name, color, guestId)
    .finally(() => pendingGuestJoins.delete(key))

  pendingGuestJoins.set(key, promise)
  return promise
}

export function useTableHub(enabled = true) {
  const myName = useSessionStore((s) => s.myName)
  const tableId = useSessionStore((s) => s.tableId)
  const storedGuestId = useSessionStore((s) => s.guestId)
  const guestId = typeof storedGuestId === 'number' ? storedGuestId : null
  const setGuestId = useSessionStore((s) => s.setGuestId)
  const setTable = useSessionStore((s) => s.setTable)
  const joinTable = useSessionStore((s) => s.joinTable)
  const table = useSessionStore((s) => s.table)
  const addGuest = useSessionStore((s) => s.addGuest)
  const removeGuest = useSessionStore((s) => s.removeGuest)
  const setPayment = useSessionStore((s) => s.setPayment)
  const setBillRequestSelection = useSessionStore((s) => s.setBillRequestSelection)
  const beginServiceRequestsRefresh = useUiStore((s) => s.beginServiceRequestsRefresh)
  const setOrderTracking = useSessionStore((s) => s.setOrderTracking)
  const upsertOrderTracking = useSessionStore((s) => s.upsertOrderTracking)
  const seedRounds = useRoundsStore((s) => s.seedRounds)
  const showToast = useUiStore((s) => s.showToast)
  const showArrival = useUiStore((s) => s.showArrival)
  const addItem = useCartStore((s) => s.addItem)
  const replaceCart = useCartStore((s) => s.replaceCart)
  const removeItem = useCartStore((s) => s.removeItem)
  const clearCart = useCartStore((s) => s.clearCart)
  const latestRef = useRef({ myName, tableId, guestId })
  const joinedKeyRef = useRef<string | null>(null)
  const knownGuestIdsRef = useRef<Set<number>>(new Set())

  latestRef.current = { myName, tableId, guestId }
  knownGuestIdsRef.current = new Set(table.map((guest) => guest.id))

  const endSession = useCallback(() => {
    latestRef.current = { myName: '', tableId: '', guestId: null }
    joinedKeyRef.current = null
    knownGuestIdsRef.current.clear()
    setReconnectedHandler(null)
    useSessionStore.getState().reset()
    clearCart()
    useRoundsStore.getState().clearRounds()
    useUiStore.getState().setWaiterOpen(false)
    useUiStore.setState({ billRequested: false, serviceRequests: [] })
    useUiStore.getState().dismissArrival()
    stopConnection()
    showToast('Cuenta liquidada · Gracias por tu visita')
  }, [clearCart, showToast])

  useEffect(() => {
    if (!enabled || !tableId) return
    const conn = getConnection()

    const onGuestJoined = (guest: Guest) => {
      if (!latestRef.current.myName) return
      const { guestId } = latestRef.current
      if (guest.id === guestId) return
      addGuest({ ...guest, isMe: false })
      showArrival(guest.name, guest.color)
    }

    const onGuestLeft = (guest: Guest) => {
      removeGuest(guest.id)
    }

    const onNewRound = (dto: unknown) => {
      const { myName, tableId: currentTableId } = latestRef.current
      if (!myName) return
      const round = serverRoundToLocal(dto as Parameters<typeof serverRoundToLocal>[0], myName)
      fetchTableOrders(currentTableId)
        .then((rounds) => {
          if (latestRef.current.myName !== myName || latestRef.current.tableId !== currentTableId) return
          seedRounds(rounds.map((item) => serverRoundToLocal(item as Parameters<typeof serverRoundToLocal>[0], myName)))
        })
        .catch((err) => console.warn('[Order sync] failed —', (err as Error).message))
      if (round.who !== myName) showToast(`Nueva ronda de ${round.who}`)
    }

    const refreshServiceRequests = () => {
      const { myName, tableId: currentTableId } = latestRef.current
      if (!myName || !currentTableId) return
      const revision = beginServiceRequestsRefresh()
      fetchServiceRequests(currentTableId)
        .then((requests) => {
          if (latestRef.current.tableId === currentTableId) {
            useUiStore.getState().setServiceRequests(requests, revision)
          }
        })
        .catch((err) => console.warn('[Requests sync] failed —', (err as Error).message))
    }

    const onWaiterCalled = (_reason: string, by: string) => {
      refreshServiceRequests()
      const { myName } = latestRef.current
      if (by === myName) return
      showToast(`${by} llamó al mesero`)
    }

    const onBillRequested = (by: string) => {
      refreshServiceRequests()
      const { myName } = latestRef.current
      if (by === myName) return
      showToast(`${by} pidió la cuenta`)
    }

    const onPaymentRegistered = (payment: PaymentRegisteredEvent) => {
      const { myName, tableId: currentTableId } = latestRef.current
      if (payment.tableId !== currentTableId) return
      refreshServiceRequests()
      const paidMyBill = payment.payerName === myName || payment.payment.guestNames.includes(myName)
      if (paidMyBill) setBillRequestSelection(null)
      if (payment.payerName === myName) {
        showToast('Tu pago fue registrado')
      } else if (payment.payment.guestNames.length === 0) {
        showToast('La cuenta de la mesa fue liquidada')
      } else if (paidMyBill) {
        showToast('Tu pago fue registrado')
      }

      if (payment.tableSessionStatus === 'settled') {
        endSession()
        return
      }

      setPayment(payment)
    }

    const onOrderStatusChanged = (tracking: OrderTrackingEvent) => {
      if (!latestRef.current.myName) return
      // Waiter/bill requests carry no round: they update the assistance list.
      if (tracking.roundId === null) refreshServiceRequests()
      upsertOrderTracking(tracking)
      if (tracking.roundId !== null && tracking.status === 'cancelled') {
        fetchTableOrders(latestRef.current.tableId).then((orders) => seedRounds(orders.map((order) => serverRoundToLocal(order as Parameters<typeof serverRoundToLocal>[0], latestRef.current.myName)))).catch(() => {})
      }
    }

    const onTableClosed = (closedTableId: string) => {
      if (closedTableId === latestRef.current.tableId) endSession()
    }

    const onCartItemAdded = (dto: ServerCartItemDto, _key: string) => {
      addItem(dtoToCartItem(dto, latestRef.current.myName))
    }

    const onCartItemRemoved = (key: string) => {
      removeItem(key)
    }

    const onCartCleared = () => {
      clearCart()
      const pending = useCartStore.getState().pendingSend
      if (pending && !pending.inFlight) { useCartStore.getState().dropPendingSend(); showToast('Tu pedido ya fue enviado') }
    }

    // Sent to late-joining guests to hydrate the shared cart
    const onCartSnapshot = (items: ServerCartItemDto[]) => {
      if (!latestRef.current.myName) return
      replaceCart(items.map(item => dtoToCartItem(item, latestRef.current.myName)))
      const pending = useCartStore.getState().pendingSend
      const keys = new Set(items.map(item => sig(dtoToCartItem(item, latestRef.current.myName))))
      if (pending && !pending.inFlight && !pending.items.some(sent => keys.has(sent.key))) {
        useCartStore.getState().dropPendingSend()
        showToast('Tu pedido ya fue enviado')
      }
    }

    conn.off('GuestJoined')
    conn.off('GuestLeft')
    conn.off('NewRound')
    conn.off('WaiterCalled')
    conn.off('BillRequested')
    conn.off('PaymentRegistered')
    conn.off('TableClosed')
    conn.off('OrderStatusChanged')
    conn.off('CartItemAdded')
    conn.off('CartItemRemoved')
    conn.off('CartCleared')
    conn.off('CartSnapshot')

    conn.on('GuestJoined',   onGuestJoined)
    conn.on('GuestLeft',     onGuestLeft)
    conn.on('NewRound',      onNewRound)
    conn.on('WaiterCalled',  onWaiterCalled)
    conn.on('BillRequested', onBillRequested)
    conn.on('PaymentRegistered', onPaymentRegistered)
    conn.on('TableClosed', onTableClosed)
    conn.on('OrderStatusChanged', onOrderStatusChanged)
    conn.on('CartItemAdded',   onCartItemAdded)
    conn.on('CartItemRemoved', onCartItemRemoved)
    conn.on('CartCleared',     onCartCleared)
    conn.on('CartSnapshot',    onCartSnapshot)

    return () => {
      conn.off('GuestJoined',   onGuestJoined)
      conn.off('GuestLeft',     onGuestLeft)
      conn.off('NewRound',      onNewRound)
      conn.off('WaiterCalled',  onWaiterCalled)
      conn.off('BillRequested', onBillRequested)
      conn.off('PaymentRegistered', onPaymentRegistered)
      conn.off('TableClosed', onTableClosed)
      conn.off('OrderStatusChanged', onOrderStatusChanged)
      conn.off('CartItemAdded',   onCartItemAdded)
      conn.off('CartItemRemoved', onCartItemRemoved)
      conn.off('CartCleared',     onCartCleared)
      conn.off('CartSnapshot',    onCartSnapshot)
      setReconnectedHandler(null)
    }
  }, [
    enabled,
    tableId,
    endSession,
    seedRounds,
    showToast,
    replaceCart,
    removeItem,
    addGuest,
    addItem,
    removeGuest,
    setPayment,
    upsertOrderTracking,
    showArrival,
    clearCart,
    setBillRequestSelection,
    beginServiceRequestsRefresh
  ])

  useEffect(() => {
    if (!enabled) return
    if (!myName || !tableId) {
      joinedKeyRef.current = null
      setReconnectedHandler(null)
      return
    }

    let alive = true

    const connectAndJoin = async () => {
      const ensured = await ensureGuestId(tableId, myName, MY_COLOR, guestId)
      if (!alive) return

      // Register first: a late connection joins the table by itself.
      setJoinParams({ qrToken: tableId, guestId: ensured.guestId })
      await startConnection()
      if (!alive) return

      const joinedKey = `${tableId}:${ensured.guestId}:${myName}`
      if (joinedKeyRef.current !== joinedKey) {
        await hubJoinTableGroup(tableId, ensured.guestId, myName, MY_COLOR, ensured.created)
        joinedKeyRef.current = joinedKey
      }
      const cartItems = await hubGetCart(tableId)
      if (alive) replaceCart(cartItems.map(item => dtoToCartItem(item, myName)))

      setReconnectedHandler(async () => {
        const guests = await fetchTableSession(tableId)
        if (latestRef.current.guestId !== ensured.guestId) return
        if (!guests.some((guest) => guest.id === ensured.guestId)) {
          endSession()
          return
        }
        await hubJoinTableGroup(tableId, ensured.guestId, myName, MY_COLOR)
        const items = await hubGetCart(tableId)
        replaceCart(items.map(item => dtoToCartItem(item, myName)))
      })

      if (!alive) return
      if (guestId !== ensured.guestId) {
        setGuestId(ensured.guestId)
      }
      joinTable(ensured.guestId, myName, MY_COLOR)
    }

    connectAndJoin().catch((err) => {
      if (alive && err instanceof TableSessionExpiredError) {
        endSession()
        return
      }
      console.warn('[Mesa] sin conexión en vivo —', (err as Error).message)
    })

    return () => {
      alive = false
    }
  }, [enabled, myName, tableId, guestId, endSession, setGuestId, joinTable, replaceCart])

  useEffect(() => {
    if (!enabled) return
    if (!myName || !tableId) return

    let alive = true

    const syncTable = async () => {
      const syncingGuestId = useSessionStore.getState().guestId
      const requestRevision = beginServiceRequestsRefresh()
      const [sessionState, orders, tracking, requests] = await Promise.all([
        fetchTableSessionState(tableId),
        fetchTableOrders(tableId),
        fetchOrderTracking(tableId),
        fetchServiceRequests(tableId),
      ])
      if (!alive) return
      const { guests } = sessionState

      const state = useSessionStore.getState()
      if (state.myName !== myName || state.tableId !== tableId) return
      if (syncingGuestId !== null && syncingGuestId === state.guestId && !guests.some((guest) => guest.id === syncingGuestId)) {
        endSession()
        return
      }
      const knownIds = knownGuestIdsRef.current
      const currentGuestId = state.guestId

      for (const guest of guests) {
        if (guest.id !== currentGuestId && knownIds.size > 0 && !knownIds.has(guest.id)) {
          showArrival(guest.name, guest.color)
        }
      }

      setTable(guests.map((guest) => ({
        ...guest,
        isMe: guest.id === currentGuestId,
      })))
      seedRounds(orders.map((round) => serverRoundToLocal(round as Parameters<typeof serverRoundToLocal>[0], myName)))
      setOrderTracking(tracking)
      useSessionStore.getState().setPaidAccounts(sessionState.paidGuestNames, sessionState.wholeTablePaid)
      useUiStore.getState().setServiceRequests(requests, requestRevision)
    }

    const intervalId = window.setInterval(() => {
      syncTable().catch((err) => {
        console.warn('[Table sync] failed —', (err as Error).message)
      })
    }, 2500)
    syncTable().catch((err) => {
      console.warn('[Table sync] failed —', (err as Error).message)
    })

    return () => {
      alive = false
      window.clearInterval(intervalId)
    }
  }, [
    enabled,
    myName,
    tableId,
    setTable,
    showArrival,
    seedRounds,
    setOrderTracking,
    endSession,
    beginServiceRequestsRefresh,
  ])
}
