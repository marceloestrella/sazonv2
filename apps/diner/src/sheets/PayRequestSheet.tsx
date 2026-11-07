import { useEffect, useRef, useState } from 'react'
import { Sheet } from '../components/ui/Sheet'
import { BigButton } from '../components/ui/BigButton'
import { pesoCents } from '../lib/peso'
import { useBillAccounts } from '../hooks/useBillAccounts'

export interface PayRequestSelection {
  guestNames: string[]
  method: 'cash' | 'card'
  tipPercent: number
}

interface Props {
  open: boolean
  onClose: () => void
  // Cuentas ya elegidas en la pantalla de Cuenta; aquí solo se eligen método y propina.
  guestNames: string[]
  initialSelection: PayRequestSelection | null
  onSubmit: (selection: PayRequestSelection) => void
}

export function PayRequestSheet({ open, onClose, guestNames, initialSelection, onSubmit }: Props) {
  const { subtotals } = useBillAccounts()
  const [method, setMethod] = useState<'cash' | 'card'>('cash')
  const [tipPercent, setTipPercent] = useState(0)
  const wasOpen = useRef(false)

  useEffect(() => {
    const justOpened = open && !wasOpen.current
    wasOpen.current = open
    if (!justOpened) return
    setMethod(initialSelection?.method ?? 'cash')
    setTipPercent(initialSelection?.tipPercent ?? 0)
  }, [open, initialSelection])

  const subtotalCents = guestNames.reduce((sum, name) => sum + (subtotals[name] ?? 0), 0)
  const tipCents = Math.round(subtotalCents * tipPercent / 100)
  const totalCents = subtotalCents + tipCents

  return (
    <Sheet open={open} onClose={onClose} label="Pedir cuenta">
      <div style={{ padding: '0 20px 4px' }}>
        <h2 className="pay-request-title">Pedir la cuenta</h2>
        <div className="pay-request-subtitle">Elige cómo vas a pagar</div>
      </div>
      <fieldset className="pay-request-fieldset">
        <legend>Método de pago</legend>
        <div className="pay-request-options">
          {([['cash', 'Efectivo'], ['card', 'Tarjeta']] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={method === value}
              onClick={() => setMethod(value)}
              className={method === value ? 'selected' : ''}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="pay-request-fieldset">
        <legend>Propina</legend>
        <div className="pay-request-options tip-options">
          {[0, 10, 15, 20].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={tipPercent === value}
              onClick={() => setTipPercent(value)}
              className={tipPercent === value ? 'selected' : ''}
            >
              {value}%
            </button>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="pay-request-summary">
        <SummaryLine label="Subtotal" value={pesoCents(subtotalCents)} />
        <SummaryLine label={`Propina · ${tipPercent}%`} value={pesoCents(tipCents)} />
        <SummaryLine label="Total" value={pesoCents(totalCents)} strong />
      </div>
      <div style={{ padding: '0 20px 14px' }}>
        <BigButton
          type="button"
          disabled={guestNames.length === 0 || subtotalCents === 0}
          onClick={() => onSubmit({ guestNames, method, tipPercent })}
        >
          Enviar solicitud
        </BigButton>
      </div>
      <style>{styles}</style>
    </Sheet>
  )
}

function SummaryLine({ label, value, strong = false }: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className={`pay-request-summary-line${strong ? ' strong' : ''}`}>
      <span>{label}</span>
      <span data-testid={strong ? 'pay-request-total' : undefined}>{value}</span>
    </div>
  )
}

const styles = `
  .pay-request-title {
    color: var(--ink);
    font-family: 'Archivo', sans-serif;
    font-size: 26px;
    font-weight: 800;
    margin: 0 0 4px;
  }
  .pay-request-subtitle { color: var(--ink-soft); font-size: 14px; }
  .pay-request-guests {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 30vh;
    overflow-y: auto;
    padding: 12px 20px 4px;
  }
  .pay-request-guest {
    align-items: center;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 14px;
    cursor: pointer;
    display: flex;
    gap: 11px;
    padding: 11px 12px;
  }
  .pay-request-guest.selected { background: color-mix(in srgb, var(--primary) 8%, white); }
  .pay-request-guest.disabled { cursor: default; opacity: 0.5; }
  .pay-request-guest input { accent-color: var(--primary); height: 20px; width: 20px; }
  .pay-request-avatar {
    align-items: center;
    border-radius: 50%;
    color: white;
    display: grid;
    font-weight: 800;
    height: 30px;
    justify-items: center;
    width: 30px;
  }
  .pay-request-name { color: var(--ink); flex: 1; font-weight: 750; }
  .pay-request-amount { color: var(--ink); font-weight: 750; }
  .pay-request-empty {
    color: var(--ink-soft);
    font-size: 14px;
    margin: 10px 20px 0;
  }
  .pay-request-fieldset { border: 0; margin: 12px 20px 0; padding: 0; }
  .pay-request-fieldset legend { color: var(--ink); font-weight: 750; margin-bottom: 7px; }
  .pay-request-options { display: flex; gap: 8px; }
  .pay-request-options button {
    background: white;
    border: 1px solid var(--line);
    border-radius: 12px;
    color: var(--ink);
    flex: 1;
    font-weight: 750;
    min-height: 44px;
    padding: 9px;
  }
  .pay-request-options button.selected {
    background: color-mix(in srgb, var(--primary) 9%, white);
    border-color: var(--primary);
  }
  .tip-options { gap: 7px; }
  .pay-request-summary {
    background: var(--bg);
    border-radius: 13px;
    color: var(--ink);
    margin: 12px 20px;
    padding: 11px 13px;
  }
  .pay-request-summary-line { display: flex; justify-content: space-between; font-size: 14px; }
  .pay-request-summary-line + .pay-request-summary-line { margin-top: 4px; }
  .pay-request-summary-line.strong { font-size: 18px; font-weight: 850; margin-top: 8px; }
`
