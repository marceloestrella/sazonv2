import { useEffect, useState } from 'react'
import { Sheet } from '../components/ui/Sheet'
import { useUiStore } from '../store/ui.store'
import { fetchWifi, type WifiInfo } from '../lib/api'
import { useSessionStore } from '../store/session.store'

interface Props {
  open: boolean
  onClose: () => void
}

type State = { kind: 'loading' } | { kind: 'ready'; wifi: WifiInfo } | { kind: 'unavailable' }

export function WifiSheet({ open, onClose }: Props) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const showToast = useUiStore((s) => s.showToast)
  const qrToken = useSessionStore((s) => s.tableId)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setState({ kind: 'loading' })
    if (!qrToken) { setState({ kind: 'unavailable' }); return }
    fetchWifi(qrToken)
      // An SSID without password is an open network, not a missing configuration.
      .then((wifi) => { if (!cancelled) setState(wifi.ssid ? { kind: 'ready', wifi } : { kind: 'unavailable' }) })
      .catch(() => { if (!cancelled) setState({ kind: 'unavailable' }) })
    return () => { cancelled = true }
  }, [open, qrToken])

  function copy(password: string) {
    // navigator.clipboard only exists in secure contexts (HTTPS/localhost); on plain HTTP it is undefined.
    if (!navigator.clipboard?.writeText) {
      showToast('No se pudo copiar la contraseña')
      return
    }
    navigator.clipboard.writeText(password)
      .then(() => showToast('Contraseña copiada'))
      .catch(() => showToast('No se pudo copiar la contraseña'))
  }

  const muted: React.CSSProperties = { margin: 0, fontSize: 14, color: 'var(--ink-soft)' }
  const label: React.CSSProperties = { fontSize: 13, color: 'var(--ink-soft)', marginBottom: 2 }

  return (
    <Sheet open={open} onClose={onClose} label="Wi‑Fi">
      <div style={{ padding: '0 20px 4px' }}>
        <h2 style={{ fontFamily: "'Fredoka', sans-serif", fontSize: 26, fontWeight: 700, color: 'var(--ink)', margin: '0 0 4px' }}>Wi‑Fi</h2>
        <div style={{ fontSize: 14, color: 'var(--ink-soft)' }}>Conéctate a la red del restaurante</div>
      </div>
      <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {state.kind === 'loading' && <p style={muted}>Cargando…</p>}
        {state.kind === 'unavailable' && <p style={muted}>El Wi‑Fi aún no está configurado. Pide ayuda a tu mesero.</p>}
        {state.kind === 'ready' && <>
          <div style={{ padding: '14px 15px', borderRadius: 15, border: '1px solid var(--line)', background: 'var(--surface)' }}>
            <div style={label}>Red</div>
            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--ink)', wordBreak: 'break-all' }}>{state.wifi.ssid}</div>
          </div>
          {!state.wifi.password ? <p style={muted}>Red abierta, sin contraseña.</p> : <>
            <div style={{ padding: '14px 15px', borderRadius: 15, border: '1px solid var(--line)', background: 'var(--surface)' }}>
              <div style={label}>Contraseña</div>
              <div style={{ fontWeight: 700, fontSize: 20, fontFamily: 'ui-monospace, monospace', color: 'var(--ink)', userSelect: 'text', wordBreak: 'break-all' }}>{state.wifi.password}</div>
            </div>
            <button
              type="button"
              className="tap"
              onClick={() => copy(state.wifi.password)}
              style={{ width: '100%', padding: 14, border: 0, borderRadius: 14, background: 'var(--primary)', color: 'white', fontFamily: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
            >
              Copiar contraseña
            </button>
          </>}
        </>}
      </div>
    </Sheet>
  )
}
