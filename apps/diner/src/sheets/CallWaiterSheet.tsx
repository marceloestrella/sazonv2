import { Sheet } from '../components/ui/Sheet'
import { useUiStore } from '../store/ui.store'
import { useSessionStore } from '../store/session.store'
import { hubCallWaiter } from '../lib/hub'

const REASONS = [
  { id: 'cuenta',    label: 'Pedir la cuenta',         icon: <><path d="M6 3h12v18l-2.5-1.6L13 21l-2.5-1.6L8 21l-2-1.6V3z"/><path d="M9 8h6M9 12h6"/></> },
  { id: 'agua',      label: 'Más agua',                icon: <path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/> },
  { id: 'cubiertos', label: 'Cubiertos o servilletas', icon: <><path d="M7 3v6a2 2 0 0 0 4 0V3M9 9v12"/><path d="M17 3c-2 0-3 2-3 5s1 4 3 4v9"/></> },
  { id: 'salsa',     label: 'Más salsa / tortillas',   icon: <path d="M12 3c1 3-2 4-2 7a2 2 0 0 0 4 0c0 0 1 1 1 3a4 4 0 1 1-8 0c0-4 4-6 5-10z"/> },
  { id: 'ayuda',     label: 'Necesito ayuda',          icon: <><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/></> },
]

interface Props {
  open: boolean
  onClose: () => void
}

export function CallWaiterSheet({ open, onClose }: Props) {
  const triggerWaiter = useUiStore((s) => s.triggerWaiter)
  const showToast = useUiStore((s) => s.showToast)
  const tableId = useSessionStore((s) => s.tableId) || '12'
  const tableNumber = useSessionStore((s) => s.tableNumber) || tableId
  const myName = useSessionStore((s) => s.myName)

  function pick(r: { id: string; label: string }) {
    triggerWaiter()
    showToast(`Mesero notificado · ${r.label}`)
    hubCallWaiter(tableId, r.id, myName).catch(() => {})
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} label="Llamar al mesero">
      <div style={{ padding: '0 20px 4px' }}>
        <h2 style={{ fontFamily: "'Archivo', sans-serif", fontSize: 26, fontWeight: 800, color: 'var(--ink)', margin: '0 0 4px' }}>Llamar al mesero</h2>
        <div style={{ fontSize: 14, color: 'var(--ink-soft)' }}>Mesa {tableNumber} · ¿en qué te ayudamos?</div>
      </div>
      <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 9, overflowY: 'auto' }}>
        {REASONS.map((r) => (
          <button
            key={r.id}
            className="tap"
            onClick={() => pick(r)}
            style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '14px 15px', borderRadius: 15, border: '1px solid var(--line)', background: 'var(--surface)', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', width: '100%' }}
          >
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--bg)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {r.icon}
              </svg>
            </div>
            <span style={{ flex: 1, fontWeight: 700, fontSize: 15.5, color: 'var(--ink)' }}>{r.label}</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--ink-soft)', flexShrink: 0 }} aria-hidden="true">
              <path d="M9 6l6 6-6 6"/>
            </svg>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
