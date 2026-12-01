import { useEffect, useState } from 'react'
import { useCartStore, SEND_DELAY_MS } from '../../store/cart.store'
import { useUiStore } from '../../store/ui.store'
import { peso } from '../../lib/peso'

export function SendingBanner() {
  const pending = useCartStore(s => s.pendingSend)
  const cancel = useCartStore(s => s.cancelPendingSend)
  const sendNow = useCartStore(s => s.sendPendingNow)
  const toast = useUiStore(s => s.showToast)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (!pending) return; const id = window.setInterval(() => setNow(Date.now()), 200); return () => clearInterval(id) }, [pending])
  if (!pending) return null
  const remaining = Math.max(0, SEND_DELAY_MS - (now - pending.startedAt))
  const progress = Math.min(100, ((now - pending.startedAt) / SEND_DELAY_MS) * 100)
  const total = pending.items.reduce((sum, item) => sum + item.lineTotal, 0)
  const detail = `${pending.items.map(i => (i.qty > 1 ? `${i.qty} ${i.name}` : i.name)).join(', ')} · ${peso(total)}`
  return <div role="status" style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(var(--safe-bot) + 72px)', zIndex: 60, maxWidth: 456, margin: '0 auto', padding: '14px 14px 12px', borderRadius: 20, background: '#242321', color: 'white', boxShadow: '0 10px 28px #0005', display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: 44, height: 44, flexShrink: 0, boxSizing: 'border-box', border: '3px solid var(--mint)', borderRadius: 999, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 17, color: 'var(--mint)' }}>{Math.ceil(remaining / 1000)}</div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{pending.inFlight ? 'Enviando…' : 'Enviando tu pedido a cocina…'}</div>
        <div style={{ fontSize: 12, opacity: .8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{detail}</div>
      </div>
    </div>
    <div style={{ height: 4, background: '#ffffff2e', borderRadius: 2, overflow: 'hidden' }}><div style={{ height: '100%', width: `${progress}%`, background: 'var(--mint)', borderRadius: 2 }} /></div>
    <div style={{ display: 'flex', gap: 10 }}>
      <button type="button" className="tap" disabled={pending.inFlight} onClick={() => { cancel(); toast('Envío cancelado; tu carrito sigue intacto.') }} style={{ flex: 1, height: 40, border: 0, borderRadius: 12, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: '#242321', background: 'white', opacity: pending.inFlight ? .5 : 1, cursor: pending.inFlight ? 'default' : 'pointer' }}>Cancelar</button>
      <button type="button" className="tap" disabled={pending.inFlight} onClick={sendNow} style={{ flex: 1, height: 40, border: 0, borderRadius: 12, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: '#242321', background: 'var(--mint)', opacity: pending.inFlight ? .5 : 1, cursor: pending.inFlight ? 'default' : 'pointer' }}>Enviar ahora</button>
    </div>
  </div>
}
