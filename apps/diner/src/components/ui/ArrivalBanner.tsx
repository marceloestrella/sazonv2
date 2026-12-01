import { useUiStore } from '../../store/ui.store'
import { Avatar } from './Avatar'

export function ArrivalBanner() {
  const arrival = useUiStore((s) => s.arrival)
  const dismissArrival = useUiStore((s) => s.dismissArrival)

  if (!arrival) return null

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={dismissArrival}
      style={{
        position: 'fixed',
        top: 'calc(var(--safe-top) + 12px)',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 16px 10px 10px',
        borderRadius: 999,
        background: 'white',
        boxShadow: '0 4px 20px rgba(0,0,0,0.18)',
        border: '1px solid rgba(0,0,0,0.07)',
        cursor: 'pointer',
        animation: 'arrivalIn 0.28s cubic-bezier(0.34,1.56,0.64,1)',
        whiteSpace: 'nowrap',
        maxWidth: 'calc(100% - 36px)',
      }}
    >
      <Avatar name={arrival.name} color={arrival.color} size="md" />
      <div style={{ minWidth: 0 }}>
        <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>{arrival.name}</span>
        <span style={{ fontSize: 14, color: 'var(--ink-soft)' }}> se unió a la mesa</span>
      </div>
      <style>{`
        @keyframes arrivalIn {
          from { opacity: 0; transform: translateX(-50%) translateY(-12px) scale(0.9); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0)    scale(1);   }
        }
      `}</style>
    </div>
  )
}
