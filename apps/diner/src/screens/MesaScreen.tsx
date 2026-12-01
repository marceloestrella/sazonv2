import { useState } from 'react'
import { StatusChip } from '../components/ui/StatusChip'
import { useSessionStore } from '../store/session.store'
import { useRoundsStore } from '../store/rounds.store'
import { peso } from '../lib/peso'
import { roundStatus } from '../lib/roundStatus'
import { optionLine } from '../lib/optionLine'
import { SectionLabel } from '../components/ui/SectionLabel'
import type { CartItem } from '../types'

// Bucket for items that arrive without an author.
const UNASSIGNED = 'Sin nombre'

interface PersonLine {
  item: CartItem
  time: string
  status: 'open' | 'acknowledged' | 'on_the_way' | 'resolved' | 'cancelled' | undefined
}

export default function MesaScreen() {
  const guests = useSessionStore((s) => s.table)
  const myName = useSessionStore((s) => s.myName)
  const tableNumber = useSessionStore((s) => s.tableNumber) || useSessionStore.getState().tableId
  const tracking = useSessionStore((s) => s.orderTrackingByRound)
  const rounds = useRoundsStore((s) => s.rounds)
  // 'me' follows the current myName (it may arrive after mount, or change on rejoin);
  // 'all' is the whole table; { name } is one specific person.
  const [choice, setChoice] = useState<'me' | 'all' | { name: string }>('me')

  const byPerson = new Map<string, PersonLine[]>()
  for (const round of rounds) {
    const status = tracking[round.id]?.status
    for (const item of round.items) {
      // Never attribute an unnamed item to the viewer: it would show up as "Mis pedidos" for everyone.
      const who = item.who || round.who || UNASSIGNED
      byPerson.set(who, [...(byPerson.get(who) ?? []), { item, time: round.time, status }])
    }
  }

  // Chips: me first, then the other guests, then anyone with orders who is no longer in the guest list.
  const people: { name: string; color: string }[] = [
    ...guests.filter((g) => g.name === myName),
    ...guests.filter((g) => g.name !== myName),
  ].map((g) => ({ name: g.name, color: g.color }))
  for (const [who, lines] of byPerson) {
    if (!people.some((p) => p.name === who)) people.push({ name: who, color: lines[0].item.whoColor || 'var(--ink-soft)' })
  }

  // Resolve the choice; a person who disappeared falls back to "me".
  const named = typeof choice === 'object' && people.some((p) => p.name === choice.name) ? choice.name : null
  const selected: string | null = choice === 'all' ? null : named ?? (myName || null)
  const visible = [...byPerson.entries()].filter(([who]) => selected === null || who === selected)
  const sectionTitle = selected === null ? 'Pedidos de la mesa' : selected === myName ? 'Mis pedidos' : `Pedidos de ${selected}`
  const totalDishes = rounds.reduce((n, r) => n + r.items.reduce((c, i) => c + i.qty, 0), 0)

  return (
    <main className="hide-scroll" style={{ height: '100dvh', overflowY: 'auto', padding: 'calc(var(--safe-top) + 12px) 18px 150px', background: 'var(--bg)' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: -0.5, color: 'var(--ink)' }}>Mesa {tableNumber}</h1>
        <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
          {guests.length} {guests.length === 1 ? 'persona' : 'personas'} · {totalDishes} {totalDishes === 1 ? 'platillo pedido' : 'platillos pedidos'}
        </div>
      </header>

      <div aria-label="Comensales" className="hide-scroll" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '12px 0 0' }}>
        <button type="button" aria-pressed={selected === null} onClick={() => setChoice('all')} style={{ ...chipStyle(selected === null), padding: '6px 14px' }}>Todos</button>
        {people.map((person) => {
          const active = selected === person.name
          return (
            <button key={person.name} type="button" aria-pressed={active} onClick={() => setChoice(person.name === myName ? 'me' : { name: person.name })} style={chipStyle(active)}>
              <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: '50%', background: person.color, color: 'white', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 13 }}>{person.name.charAt(0).toUpperCase()}</span>
              {person.name}{person.name === myName ? ' (tú)' : ''}
            </button>
          )
        })}
      </div>

      <SectionLabel style={{ margin: '16px 0 12px' }}>{sectionTitle}</SectionLabel>

      {visible.length === 0 ? (
        <div style={{ padding: '34px 22px', borderRadius: 20, border: '1px dashed var(--line)', textAlign: 'center', color: 'var(--ink-soft)', fontSize: 13.5 }}>
          {selected === null
            ? 'Aún no hay pedidos enviados. Cuando alguien confirme un pedido aparecerá aquí.'
            : selected === myName
              ? 'Aún no has enviado pedidos. Cuando confirmes uno aparecerá aquí.'
              : `${selected} aún no ha enviado pedidos.`}
        </div>
      ) : <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{visible.map(([who, lines]) => {
        const person = people.find((p) => p.name === who)
        const count = lines.reduce((n, l) => n + l.item.qty, 0)
        return (
          <section key={who} aria-label={`Pedidos de ${who}`} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '14px 16px', borderRadius: 20, background: 'white', boxShadow: 'var(--shadow-card)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 999, background: person?.color ?? lines[0].item.whoColor, color: 'white', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 13 }}>{who.charAt(0).toUpperCase()}</span>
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

function chipStyle(active: boolean): React.CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, minHeight: 38, padding: '6px 12px 6px 6px', borderRadius: 20,
    background: active ? 'var(--primary)' : 'white', border: `1px solid ${active ? 'var(--primary)' : 'var(--line)'}`,
    color: active ? 'white' : 'var(--ink)', fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
  }
}
