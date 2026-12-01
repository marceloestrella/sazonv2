import { actionErrorMessage } from '../lib/realtime'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCartStore } from '../store/cart.store'
import { useRoundsStore } from '../store/rounds.store'
import { useSessionStore } from '../store/session.store'
import { useUiStore } from '../store/ui.store'
import { BigButton } from '../components/ui/BigButton'
import { peso, pesoCents } from '../lib/peso'
import { hubRequestPayment } from '../lib/hub'
import { PayRequestSheet, type PayRequestSelection } from '../sheets/PayRequestSheet'
import { useBillAccounts } from '../hooks/useBillAccounts'
import { MiniPill } from '../components/ui/SectionLabel'

type Mode = 'table' | 'mine' | 'custom'

const MODES: [Mode, string][] = [['table', 'Toda la mesa'], ['mine', 'Solo lo mío'], ['custom', 'Elegir']]

export default function BillScreen() {
  const navigate = useNavigate()
  const accounts = useBillAccounts()
  const myName = useSessionStore((s) => s.myName)
  const tableId = useSessionStore((s) => s.tableId) || '12'
  const tableNumber = useSessionStore((s) => s.tableNumber) || tableId
  const payment = useSessionStore((s) => s.payment)
  const resetSession = useSessionStore((s) => s.reset)
  const billRequestSelection = useSessionStore((s) => s.billRequestSelection)
  const setBillRequestSelection = useSessionStore((s) => s.setBillRequestSelection)
  const clearRounds = useRoundsStore((s) => s.clearRounds)
  const clearCart = useCartStore((s) => s.clearCart)
  const showToast = useUiStore((s) => s.showToast)
  const triggerWaiter = useUiStore((s) => s.triggerWaiter)
  const markBillRequested = useUiStore((s) => s.requestBill)
  const billRequested = useUiStore((s) => s.billRequested)

  const [mode, setMode] = useState<Mode>('table')
  const [picked, setPicked] = useState<string[]>([])
  const [sheetOpen, setSheetOpen] = useState(false)

  const isSettled = payment?.tableSessionStatus === 'settled'
  const paymentAppliesToMe = payment !== null && (payment.payment.guestNames.length === 0 || payment.payment.guestNames.includes(myName))
  const coveredMeBy = accounts.coveredBy[myName]
  const others = accounts.eligibleNames.filter((name) => name !== myName)

  // "Toda la mesa" y "Solo lo mío" son atajos de "Elegir": yo siempre voy incluido.
  const chosenOthers = mode === 'table' ? others : mode === 'mine' ? [] : picked.filter((name) => others.includes(name))
  const myAmount = accounts.subtotals[myName] ?? 0
  const chosen = [...(myAmount > 0 && accounts.eligibleNames.includes(myName) ? [myName] : []), ...chosenOthers]
  const totalCents = chosen.reduce((sum, name) => sum + (accounts.subtotals[name] ?? 0), 0)
  const apart = accounts.guests.filter((g) => g.name !== myName && (accounts.subtotals[g.name] ?? 0) > 0 && !chosenOthers.includes(g.name))
  const apartCents = apart.reduce((sum, g) => sum + (accounts.subtotals[g.name] ?? 0), 0)
  const tableCents = Object.values(accounts.subtotals).reduce((sum, cents) => sum + cents, 0)

  function togglePick(name: string, on: boolean) {
    const base = mode === 'custom' ? picked : chosenOthers
    setMode('custom')
    setPicked(on ? [...base, name] : base.filter((n) => n !== name))
  }

  function leaveTable() {
    resetSession()
    clearCart()
    clearRounds()
    navigate('/scan', { replace: true })
  }

  async function submit(selection: PayRequestSelection) {
    try {
      await hubRequestPayment(tableId, myName, selection.guestNames, selection.method, selection.tipPercent)
      triggerWaiter()
      markBillRequested()
      setBillRequestSelection(selection)
      showToast('Cuenta solicitada · El mesero va en camino')
      setSheetOpen(false)
    } catch (error) {
      console.warn('[Mesa] acción falló —', error)
      showToast(actionErrorMessage(error, 'No se pudo solicitar la cuenta. Revisa tu conexión.'))
    }
  }

  const buttonLabel = isSettled
    ? 'Salir de la mesa'
    : coveredMeBy
      ? `${coveredMeBy} pagó tu cuenta`
      : billRequested
        ? `Cambiar cobro · ${pesoCents(totalCents)}`
        : `Pedir mi cuenta · ${pesoCents(totalCents)}`

  const visibleGuests = mode === 'mine' ? accounts.guests.filter((g) => g.name === myName) : accounts.guests

  return (
    <div className="hide-scroll" style={{ height: '100dvh', overflowY: 'auto', background: 'var(--bg)' }}>
      <header style={{ padding: 'calc(var(--safe-top) + 12px) 18px 12px', display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 480, margin: '0 auto' }}>
        <h1 style={{ margin: 0, fontWeight: 800, fontSize: 26, letterSpacing: -0.5, color: 'var(--ink)' }}>Cuenta</h1>
        <div style={{ color: 'var(--ink-soft)', fontSize: 13 }}>Mesa {tableNumber} · total de la mesa {pesoCents(tableCents)}</div>
      </header>

      <main style={{ padding: '0 18px 230px', maxWidth: 480, margin: '0 auto' }}>
        {paymentAppliesToMe && (
          <div role="status" aria-live="polite" style={{ marginBottom: 14, padding: '15px 16px', borderRadius: 16, background: 'var(--status-delivered-bg)', color: 'var(--status-delivered-fg)' }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{isSettled ? 'Cuenta liquidada' : 'Pago registrado'}</div>
            <div style={{ marginTop: 3, fontSize: 13 }}>{isSettled ? 'Gracias. Ya puedes salir de la mesa.' : 'El mesero registró tu pago correctamente.'}</div>
          </div>
        )}
        {coveredMeBy && !isSettled && (
          <div role="status" style={{ marginBottom: 14, padding: '13px 16px', borderRadius: 16, background: 'var(--status-delivered-bg)', color: 'var(--status-delivered-fg)', fontWeight: 700 }}>
            {coveredMeBy} pagó tu cuenta
          </div>
        )}

        <div role="tablist" aria-label="Alcance de la cuenta" style={{ display: 'flex', padding: 4, borderRadius: 16, background: 'oklch(0 0 0 / 0.05)' }}>
          {MODES.map(([id, label]) => (
            <button key={id} role="tab" type="button" className="tap" aria-selected={mode === id}
              onClick={() => { if (id === 'custom') setPicked(chosenOthers); setMode(id) }}
              style={{ flex: 1, padding: '10px 4px', border: 'none', borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit', fontWeight: mode === id ? 700 : 600, fontSize: 13, background: mode === id ? 'white' : 'transparent', color: mode === id ? 'var(--ink)' : 'var(--ink-soft)', boxShadow: mode === id ? '0 1px 4px rgb(24 24 27 / 12%)' : 'none' }}>
              {label}
            </button>
          ))}
        </div>

        {mode !== 'mine' && (
          <p style={{ margin: '14px 0 10px', fontSize: 13, lineHeight: 1.4, color: 'var(--ink-soft)' }}>Marca a quién le invitas. Lo compartido se divide entre quienes lo pidieron.</p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: mode === 'mine' ? 14 : 0 }}>
        {visibleGuests.map((guest) => {
          const mine = guest.name === myName
          const amount = accounts.subtotals[guest.name] ?? 0
          const paid = accounts.wholeTablePaid || accounts.paidGuestNames.includes(guest.name)
          const ownRequest = !mine && accounts.requestedOwn[guest.name]
          const coveredBy = !mine ? accounts.coveredBy[guest.name] : undefined
          const blocked = paid || ownRequest || Boolean(coveredBy) || amount === 0
          const checked = mine ? chosen.includes(myName) : chosenOthers.includes(guest.name)
          const note = paid ? 'Pagada' : ownRequest ? 'ya pidió su cuenta' : coveredBy ? `${coveredBy} paga su cuenta` : amount === 0 ? 'Sin consumo' : null
          const items = accounts.itemsByGuest[guest.name] ?? []
          return (
            <section key={guest.id} aria-label={`Cuenta de ${guest.name}`} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', background: 'white', border: `2px solid ${checked ? 'var(--primary)' : 'var(--line)'}`, borderRadius: 20, opacity: blocked && !mine ? 0.55 : checked ? 1 : 0.75 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: mine || blocked ? 'default' : 'pointer' }}>
                <input
                  type="checkbox"
                  aria-label={mine ? `${guest.name} (tú)` : `Cubrir cuenta de ${guest.name}`}
                  checked={checked}
                  disabled={mine || blocked}
                  onChange={(e) => togglePick(guest.name, e.target.checked)}
                  style={{ accentColor: 'var(--primary)', width: 22, height: 22, margin: 0, flexShrink: 0 }}
                />
                <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: '50%', background: guest.color, color: 'white', fontWeight: 700, fontSize: 13, flexShrink: 0 }}>{guest.name.charAt(0).toUpperCase()}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{guest.name}{mine && <MiniPill>tú</MiniPill>}</span>
                  {note && <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-soft)' }}>{note}</span>}
                </span>
                <strong style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{pesoCents(amount)}</strong>
              </label>
              {items.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingLeft: 32, fontSize: 13, color: 'var(--ink-soft)' }}>
                  {items.map((item, i) => (
                    <div key={`${item.key}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span>{item.qty} {item.name}</span><span>{peso(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })}
        </div>
      </main>

      <footer style={{ position: 'fixed', bottom: 'calc(var(--safe-bot) + 62px)', left: 0, right: 0, maxWidth: 480, margin: '0 auto', zIndex: 3, padding: '12px 18px 14px', background: 'white', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {!isSettled && (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div data-testid="bill-selection" style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Tu cuenta: {chosen.length ? chosen.map((n) => (n === myName ? 'tú' : n)).join(' + ') : 'nada por pagar'}
              </div>
              {apart.length > 0 && (
                <div style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {apart.map((g) => g.name).join(', ')} {apart.length === 1 ? 'paga' : 'pagan'} aparte · {pesoCents(apartCents)}
                </div>
              )}
            </div>
            <strong data-testid="bill-total" style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink)' }}>{pesoCents(totalCents)}</strong>
          </div>
        )}
        <BigButton
          disabled={!isSettled && (Boolean(coveredMeBy) || chosen.length === 0)}
          onClick={isSettled ? leaveTable : () => setSheetOpen(true)}
          style={{ height: 52 }}
        >
          {buttonLabel}
        </BigButton>
      </footer>

      <PayRequestSheet open={sheetOpen} onClose={() => setSheetOpen(false)} guestNames={chosen} initialSelection={billRequestSelection} onSubmit={submit} />
    </div>
  )
}
