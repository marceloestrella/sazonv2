import { StatusChip } from '../components/ui/StatusChip'
import { useSessionStore } from '../store/session.store'
import { useRoundsStore } from '../store/rounds.store'
import { peso } from '../lib/peso'
import { roundStatus } from '../lib/roundStatus'
import { optionLine } from '../lib/optionLine'
import { SectionLabel } from '../components/ui/SectionLabel'
import type { CartItem } from '../types'

interface PersonLine {
  item: CartItem
  time: string
  status: 'open' | 'acknowledged' | 'on_the_way' | 'resolved' | undefined
}

export default function MesaScreen() {
  const guests = useSessionStore((s) => s.table)
  const myName = useSessionStore((s) => s.myName)
  const tableNumber = useSessionStore((s) => s.tableNumber) || useSessionStore.getState().tableId
  const tracking = useSessionStore((s) => s.orderTrackingByRound)
  const rounds = useRoundsStore((s) => s.rounds)

  const byPerson = new Map<string, PersonLine[]>()
  for (const round of rounds) {
    const status = tracking[round.id]?.status
    for (const item of round.items) {
      const who = item.who || round.who || myName
      byPerson.set(who, [...(byPerson.get(who) ?? []), { item, time: round.time, status }])
    }
  }
  const totalDishes = rounds.reduce((n, r) => n + r.items.reduce((c, i) => c + i.qty, 0), 0)

  return (
    <main className="hide-scroll" style={{ height: '100dvh', overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: 'calc(var(--safe-top) + 12px) 18px 150px', background: 'var(--bg)' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: -0.5, color: 'var(--ink)' }}>Mesa {tableNumber}</h1>
        <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
          {guests.length} {guests.length === 1 ? 'persona' : 'personas'} · {totalDishes} {totalDishes === 1 ? 'platillo pedido' : 'platillos pedidos'}
        </div>
      </header>

      <div aria-label="Comensales" className="hide-scroll" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '12px 0 0' }}>
        {guests.map((guest) => <div key={guest.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, padding: '6px 10px 6px 6px', borderRadius: 20, background: 'white', border: '1px solid var(--line)', color: 'var(--ink)', fontSize: 13, fontWeight: 600 }}><span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: '50%', background: guest.color, color: 'white', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 13 }}>{guest.name.charAt(0).toUpperCase()}</span>{guest.name}</div>)}
      </div>

      <SectionLabel style={{ margin: '16px 0 12px' }}>Pedidos de la mesa</SectionLabel>

      {byPerson.size === 0 ? (
        <div style={{ padding: '34px 22px', borderRadius: 20, border: '1px dashed var(--line)', textAlign: 'center', color: 'var(--ink-soft)', fontSize: 13.5 }}>
          Aún no hay pedidos enviados. Cuando alguien confirme un pedido aparecerá aquí.
        </div>
      ) : <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{[...byPerson.entries()].map(([who, lines]) => {
        const guest = guests.find((g) => g.name === who)
        const count = lines.reduce((n, l) => n + l.item.qty, 0)
        return (
          <section key={who} aria-label={`Pedidos de ${who}`} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '14px 16px', borderRadius: 20, background: 'white', boxShadow: 'var(--shadow-card)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 999, background: guest?.color ?? lines[0].item.whoColor, color: 'white', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 13 }}>{who.charAt(0).toUpperCase()}</span>
              <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>{who}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{count} {count === 1 ? 'platillo' : 'platillos'}</div>
            </div>
            {lines.map(({ item, time, status }, i) => (
              <div key={`${item.key}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>
                    {item.qty} {item.name}
                    {optionLine(item) && <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-soft)' }}> · {optionLine(item)}</span>}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{time} · {peso(item.lineTotal)}</div>
                </div>
                <StatusChip status={roundStatus(status)} />
              </div>
            ))}
          </section>
        )
      })}</div>}
    </main>
  )
}
