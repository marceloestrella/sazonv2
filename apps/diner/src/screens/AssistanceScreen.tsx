import { actionErrorMessage } from '../lib/realtime'
import { useState } from 'react'
import { WifiSheet } from '../sheets/WifiSheet'
import { useSessionStore } from '../store/session.store'
import { useUiStore } from '../store/ui.store'
import { hubCallWaiter } from '../lib/hub'
import { fetchServiceRequests, type ServiceRequest } from '../lib/api'
import { timeOf } from '../lib/timeOf'
import { SectionLabel } from '../components/ui/SectionLabel'

const ACTIONS: { label: string; icon: React.ReactNode; wifi?: boolean }[] = [
  { label: 'Llamar al mesero', icon: <><path d="M6 17V9a6 6 0 0 1 12 0v8"/><path d="M4 17h4v-5H4zM16 17h4v-5h-4z"/><path d="M12 21h4a2 2 0 0 0 2-2v-2"/></> },
  { label: 'Tortillas, hielo o salsa', icon: <><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></> },
  { label: 'Servilletas y cubiertos', icon: <><path d="M5 3v7a3 3 0 0 0 3 3v8M8 3v7M11 3v7"/><path d="M18 3c-2 0-3 3-3 7h3v11"/></> },
  { label: 'Problema con mi pedido', icon: <><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></> },
  { label: 'Para llevar', icon: <><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></> },
  { label: 'Cumpleaños', icon: <><path d="M4 21h16M5 21v-7h14v7"/><path d="M12 3v4M9 7h6v4H9z"/><path d="M3 14h18"/></> },
  { label: 'Silla extra', icon: <><path d="M6 3h8v9H6z"/><path d="M6 12h12v3H6z"/><path d="M7 15v6M17 15v6"/></> },
  { label: 'Silla para bebé', icon: <><path d="M8 4h8v7H8z"/><path d="M6 11h12v3H6z"/><path d="M7 14l-2 7M17 14l2 7"/><path d="M9 14v3h6v-3"/></> },
  { label: 'Perchero', icon: <><path d="M12 3a2 2 0 0 0-2 2c0 1 2 1.5 2 3"/><path d="M12 8 4 13v2h16v-2z"/><path d="M12 15v6"/></> },
  { label: 'Wi‑Fi', wifi: true, icon: <><path d="M2 9a16 16 0 0 1 20 0M5.5 12.5a11 11 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r="1"/></> },
  { label: 'Alérgenos', icon: <><path d="M12 3 3 19h18z"/><path d="M12 10v4M12 17h.01"/></> },
  { label: 'Baños', icon: <><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></> },
]

function statusOf(request: ServiceRequest): { label: string; color: string } {
  if (request.status === 'resolved') return { label: 'Atendido', color: 'var(--green)' }
  if (request.status === 'open') return { label: 'Pendiente', color: 'var(--primary)' }
  return { label: 'Mesero en camino', color: 'var(--gold-deep)' }
}

export default function AssistanceScreen() {
  const [busy, setBusy] = useState<string | null>(null)
  const [wifiOpen, setWifiOpen] = useState(false)
  const tableId = useSessionStore((s) => s.tableId) || '12'
  const tableNumber = useSessionStore((s) => s.tableNumber) || tableId
  const myName = useSessionStore((s) => s.myName)
  const showToast = useUiStore((s) => s.showToast)
  const requests = useUiStore((s) => s.serviceRequests)
  const beginServiceRequestsRefresh = useUiStore((s) => s.beginServiceRequestsRefresh)
  const setServiceRequests = useUiStore((s) => s.setServiceRequests)

  async function request(reason: string) {
    setBusy(reason)
    try {
      await hubCallWaiter(tableId, reason, myName)
      showToast('Tu mesero va en camino')
      const revision = beginServiceRequestsRefresh()
      setServiceRequests(await fetchServiceRequests(tableId), revision)
    } catch (err) {
      console.warn('[Mesa] acción falló —', err)
      showToast(actionErrorMessage(err, 'No se pudo enviar la solicitud. Revisa tu conexión.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <main className="hide-scroll" style={{ height: '100dvh', overflowY: 'auto', background: 'var(--bg)', padding: 'calc(var(--safe-top) + 12px) 18px 150px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: -0.5, color: 'var(--ink)' }}>Asistencia</h1>
        <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Mesa {tableNumber} · un toque y el mesero lo ve</div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginTop: 14 }}>
        {ACTIONS.map(({ label, icon, wifi }, index) => (
          <button
            key={label}
            type="button"
            className="tap"
            disabled={busy === label}
            onClick={() => wifi ? setWifiOpen(true) : void request(label)}
            style={{
              height: 86, padding: 8, borderRadius: 18, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
              background: index === 0 ? 'var(--primary)' : 'white',
              color: index === 0 ? 'white' : 'var(--ink)',
              boxShadow: 'var(--shadow-card)',
              opacity: busy === label ? 0.6 : 1,
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
            <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.15, textAlign: 'center' }}>{label}</span>
          </button>
        ))}
      </div>

      <WifiSheet open={wifiOpen} onClose={() => setWifiOpen(false)} />

      <SectionLabel style={{ margin: '18px 0 8px' }}>Solicitudes de la mesa</SectionLabel>
      {requests.length === 0 ? (
        <div style={{ padding: '24px 18px', borderRadius: 18, border: '1px dashed var(--line)', textAlign: 'center', color: 'var(--ink-soft)', fontSize: 13.5 }}>
          Aún no hay solicitudes en esta mesa.
        </div>
      ) : <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{requests.map((item) => {
        const status = statusOf(item)
        return (
          <div key={item.eventId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '12px 14px', borderRadius: 16, background: 'white', boxShadow: 'var(--shadow-card)' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>{item.kind === 'bill' ? 'Pedir la cuenta' : item.reason}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{timeOf(item.createdAt)} · {item.guestName}</div>
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '4px 9px', borderRadius: 10, whiteSpace: 'nowrap', color: status.color, background: `color-mix(in srgb, ${status.color} 12%, white)` }}>{status.label}</span>
          </div>
        )
      })}</div>}
    </main>
  )
}
