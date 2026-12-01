import { Sheet } from '../components/ui/Sheet'
import { useSessionStore } from '../store/session.store'
import { useRoundsStore } from '../store/rounds.store'
import { useCartStore } from '../store/cart.store'
import { peso } from '../lib/peso'

interface Props {
  open: boolean
  onClose: () => void
}

export function TableSheet({ open, onClose }: Props) {
  const table = useSessionStore((s) => s.table)
  const myName = useSessionStore((s) => s.myName)
  const tableId = useSessionStore((s) => s.tableId) || '12'
  const tableNumber = useSessionStore((s) => s.tableNumber) || tableId
  const rounds = useRoundsStore((s) => s.rounds)
  const cart = useCartStore((s) => s.cart)

  const sent = rounds.flatMap((r) => r.items)
  const pendingByMe = cart.reduce((a, c) => a + c.lineTotal, 0)

  const groups = table.map((m) => {
    const items = sent.filter((it) => it.who === m.name)
    return { ...m, items, total: items.reduce((a, c) => a + c.lineTotal, 0) }
  })

  return (
    <Sheet open={open} onClose={onClose} label="En la mesa">
      <div style={{ padding: '0 20px 4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontFamily: "'Archivo', sans-serif", fontSize: 26, fontWeight: 800, color: 'var(--ink)', margin: '0 0 2px' }}>En la Mesa {tableNumber}</h2>
          <div style={{ fontSize: 13.5, color: 'var(--ink-soft)' }}>{table.length} {table.length === 1 ? 'persona' : 'personas'} ordenando</div>
        </div>
        <button
          className="tap"
          onClick={onClose}
          aria-label="Cerrar"
          style={{ width: 34, height: 34, borderRadius: 999, border: 'none', background: 'var(--bg)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-soft)' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18"/>
          </svg>
        </button>
      </div>

      <div className="hide-scroll" style={{ flex: 1, overflowY: 'auto', padding: '14px 20px 8px' }}>
        {groups.map((g) => {
          const isMe = g.name === myName
          const effectiveTotal = g.total + (isMe ? pendingByMe : 0)
          return (
            <div key={g.id} style={{ display: 'flex', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
              {/* avatar con ring dorado para el usuario */}
              <div style={{ width: 40, height: 40, borderRadius: 999, background: g.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 16, flexShrink: 0, border: isMe ? '2px solid var(--gold)' : '2px solid transparent', boxSizing: 'border-box' }}>
                {g.name.charAt(0).toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                  <span style={{ fontWeight: 800, fontSize: 15.5, color: 'var(--ink)' }}>{isMe ? `${g.name} (tú)` : g.name}</span>
                  <span style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--ink)' }}>{peso(effectiveTotal)}</span>
                </div>
                {g.items.length === 0 && !isMe ? (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', fontStyle: 'italic' }}>Aún no ordena</div>
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', lineHeight: 1.4 }}>
                    {g.items.map((it) => `${it.qty}× ${it.name}`).join(' · ') || (isMe && pendingByMe > 0 ? '' : '—')}
                    {isMe && pendingByMe > 0 && (
                      <span style={{ color: 'var(--gold-deep)', fontWeight: 600 }}>
                        {g.items.length ? ' · ' : ''}+ pedido sin enviar
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 2px 4px', color: 'var(--ink-soft)', fontSize: 12.5 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3M20 14v0M14 20h3M20 17v3"/>
          </svg>
          Comparte el QR de la mesa para que se unan más personas.
        </div>
      </div>
    </Sheet>
  )
}
