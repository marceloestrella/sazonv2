import { useMemo } from 'react'
import { useRoundsStore } from '../store/rounds.store'
import { useSessionStore } from '../store/session.store'
import { useUiStore } from '../store/ui.store'

const isOpen = (status: string) => status !== 'resolved' && status !== 'cancelled'

export function useBillAccounts() {
  const rounds = useRoundsStore((state) => state.rounds)
  const table = useSessionStore((state) => state.table)
  const myName = useSessionStore((state) => state.myName)
  const paidGuestNames = useSessionStore((state) => state.paidGuestNames)
  const wholeTablePaid = useSessionStore((state) => state.wholeTablePaid)
  const requests = useUiStore((state) => state.serviceRequests)
  return useMemo(() => {
    const guests = table.length ? table : [{ id: -1, name: myName, color: '#d46a2e', isMe: true }]
    const subtotals: Record<string, number> = {}
    const itemsByGuest: Record<string, typeof rounds[number]['items']> = {}
    rounds.forEach((round) => round.items.forEach((item) => {
      const name = item.isMe ? myName : item.who
      subtotals[name] = (subtotals[name] ?? 0) + Math.round(item.lineTotal * 100)
      ;(itemsByGuest[name] ??= []).push(item)
    }))
    // Las solicitudes de otros bloquean cuentas; la mía no, para poder cambiarla.
    const openBills = requests.filter((request) => request.kind === 'bill' && isOpen(request.status) && request.guestName !== myName)
    const coveredBy: Record<string, string> = {}
    const requestedOwn: Record<string, boolean> = {}
    openBills.forEach((request) => {
      requestedOwn[request.guestName] = true
      request.guestNames?.forEach((name) => {
        if (request.guestName !== name) coveredBy[name] = request.guestName
      })
    })
    const eligibleNames = guests.filter((guest) => subtotals[guest.name] > 0 && !wholeTablePaid && !paidGuestNames.includes(guest.name) && !requestedOwn[guest.name] && !coveredBy[guest.name]).map((guest) => guest.name)
    return { guests, subtotals, itemsByGuest, eligibleNames, paidGuestNames, wholeTablePaid, coveredBy, requestedOwn }
  }, [rounds, table, myName, paidGuestNames, wholeTablePaid, requests])
}
