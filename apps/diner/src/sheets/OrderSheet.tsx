import { actionErrorMessage } from '../lib/realtime'
import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Sheet } from '../components/ui/Sheet'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Stepper } from '../components/ui/Stepper'
import { BigButton } from '../components/ui/BigButton'
import { useCartStore } from '../store/cart.store'
import { useUiStore } from '../store/ui.store'
import { useSessionStore } from '../store/session.store'
import { useMenuStore } from '../store/menu.store'
import { hubIncrementCartItem } from '../lib/hub'
import { optionLine } from '../lib/optionLine'
import { peso } from '../lib/peso'
import { FoodImg } from '../components/ui/FoodImg'

export function OrderSheet() {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const open = useUiStore(s => s.orderSheetOpen)
  useEffect(() => {
    if (!open) setConfirmOpen(false)
  }, [open])
  const close = useUiStore(s => s.closeOrderSheet)
  const cart = useCartStore(s => s.cart)
  const showToast = useUiStore(s => s.showToast)
  const tableId = useSessionStore(s => s.tableId) || '12'
  const who = useSessionStore(s => s.myName)
  const dishes = useMenuStore(s => s.dishes)
  const startPendingSend = useCartStore(s => s.startPendingSend)
  const navigate = useNavigate()
  const subtotal = cart.reduce((sum, item) => sum + item.lineTotal, 0)
  const update = (item: typeof cart[number], qty: number) => {
    const delta = qty - item.qty
    if (delta === 0) return
    void hubIncrementCartItem(tableId, item, delta).catch((err) => { console.warn('[Mesa] acción falló —', err); showToast(actionErrorMessage(err, 'No se pudo actualizar el carrito.')) })
  }
  const count = cart.reduce((n, item) => n + item.qty, 0)
  return <Sheet open={open} onClose={close} label="Tu pedido"><div style={{ padding: '0 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginTop: 6 }}>
      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: -0.3, color: 'var(--ink)' }}>Tu pedido</h2>
      {count > 0 && <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{count} {count === 1 ? 'artículo' : 'artículos'} · {who}</span>}
    </div>
    {cart.length === 0 && <p style={{ color: 'var(--ink-soft)', fontSize: 14, margin: 0 }}>Aún no agregas nada</p>}
    {cart.length > 0 && <div style={{ maxHeight: '46dvh', overflowY: 'auto' }}>{cart.map(item => <div key={item.key} data-cart-key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
      <div style={{ width: 52, height: 52, flexShrink: 0 }}><FoodImg id={item.dishId} tone={item.tone} src={dishes.find(d => d.id === item.dishId)?.image} radius={14} /></div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>{item.name}</div>
        {optionLine(item) && <div style={{ color: 'var(--ink-soft)', fontSize: 12 }}>{optionLine(item)}</div>}
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>{peso(item.lineTotal)}</div>
      </div>
      <Stepper size="sm" value={item.qty} min={0} onChange={qty => update(item, qty)} />
    </div>)}</div>}
    <button type="button" className="tap" onClick={() => { close(); navigate('/menu') }} style={{ width: '100%', height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, border: '1px dashed var(--ink-soft)', background: 'transparent', color: 'var(--primary)', fontFamily: 'inherit', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}><span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>+</span>Agregar algo más</button>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4, borderTop: '1px solid var(--line)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: 14, color: 'var(--ink-soft)' }}>Subtotal de este pedido</span>
        <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>{peso(subtotal)}</span>
      </div>
      <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Se suma a la cuenta de la mesa · el pago es al final con el mesero.</div>
    </div>
    <BigButton disabled={!cart.length} onClick={() => setConfirmOpen(true)} style={{ height: 54 }}>Confirmar pedido</BigButton>
  </div><ConfirmDialog
    open={confirmOpen}
    title="¿Enviar pedido a cocina?"
    description={`${count} ${count === 1 ? 'artículo' : 'artículos'} · ${peso(subtotal)}. Se suma a la cuenta de la mesa.`}
    confirmLabel="Sí, enviar"
    cancelLabel="Seguir ordenando"
    onConfirm={() => { setConfirmOpen(false); if (cart.length === 0) return; startPendingSend(tableId, cart, who); close() }}
    onCancel={() => setConfirmOpen(false)}
  /></Sheet>
}
