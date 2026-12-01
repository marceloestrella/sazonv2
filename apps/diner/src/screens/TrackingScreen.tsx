import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRoundsStore } from '../store/rounds.store'
import { useSessionStore } from '../store/session.store'
import { BigButton } from '../components/ui/BigButton'
import { CallWaiterSheet } from '../sheets/CallWaiterSheet'
import { peso } from '../lib/peso'
import type { CartItem } from '../types'

function optionLine(item: CartItem): string {
  return [...item.options, ...item.removals.map((removal) => `sin ${removal.toLowerCase()}`)].join(' · ')
}

const trackingSteps = [
  { status: 'open', label: 'Recibido', detail: 'Ya enviamos tu pedido', icon: '✓' },
  { status: 'acknowledged', label: 'En cocina', detail: 'Lo están preparando', icon: '⌁' },
  { status: 'resolved', label: 'Servido', detail: 'Listo en tu mesa', icon: '✓' },
] as const

function statusIndex(status: string | undefined) {
  const index = trackingSteps.findIndex((step) => step.status === status)
  return index < 0 ? 0 : index
}

function statusColor(status: string | undefined) {
  if (status === 'resolved') return 'var(--green)'
  if (status === 'cancelled') return 'var(--status-danger-fg, #b42318)'
  if (status === 'acknowledged') return 'var(--gold-deep)'
  return 'var(--primary)'
}

function RoundProgress({ status }: { status?: string }) {
  if (status === 'cancelled') return <div className="rounded-xl px-4 py-3 text-sm font-semibold" style={{ color: statusColor(status), background: 'var(--status-danger-bg, #fef3f2)' }}>Cancelado</div>
  const currentStep = statusIndex(status)
  const current = trackingSteps[currentStep]
  const color = statusColor(status)

  return (
    <section aria-label={`Estado de la ronda: ${current.label}`} style={{ margin: '14px 0 16px', padding: '13px 12px 11px', borderRadius: 16, background: `color-mix(in srgb, ${color} 9%, white)`, border: `1px solid color-mix(in srgb, ${color} 22%, var(--line))` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <div style={{ width: 29, height: 29, borderRadius: 10, display: 'grid', placeItems: 'center', background: color, color: 'white', fontWeight: 900, fontSize: current.icon === '⌁' ? 21 : 14, lineHeight: 1 }} aria-hidden="true">{current.icon}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink)' }}>{current.label}</div>
          <div style={{ fontSize: 11.5, color: 'var(--ink-soft)', marginTop: 1 }}>{current.detail}</div>
        </div>
      </div>
      <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', alignItems: 'flex-start', marginTop: 13 }}>
        <div aria-hidden="true" style={{ position: 'absolute', top: 8, left: 'calc(16.667% + 1px)', right: 'calc(16.667% + 1px)', height: 3, borderRadius: 99, background: 'var(--line)' }}>
          <div style={{ width: `${currentStep * 50}%`, height: '100%', borderRadius: 99, background: color, transition: 'width .35s ease' }} />
        </div>
        {trackingSteps.map((step, index) => {
          const completed = index <= currentStep
          const active = index === currentStep
          return (
            <div key={step.status} style={{ minWidth: 0, position: 'relative', textAlign: 'center' }}>
              <div style={{ position: 'relative', zIndex: 1, justifySelf: 'center', width: 19, height: 19, borderRadius: 99, display: 'grid', placeItems: 'center', background: completed ? color : 'white', border: completed ? 'none' : '2px solid var(--line)', boxShadow: active ? `0 0 0 4px color-mix(in srgb, ${color} 18%, transparent)` : 'none', color: 'white', fontSize: 11, fontWeight: 900 }}>{completed ? '✓' : ''}</div>
              <div style={{ marginTop: 7, fontSize: 10, fontWeight: active ? 800 : 600, color: completed ? 'var(--ink)' : 'var(--ink-soft)', lineHeight: 1.1 }}>{step.label}</div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default function TrackingScreen() {
  const navigate = useNavigate()
  const rounds = useRoundsStore((state) => state.rounds)
  const myName = useSessionStore((state) => state.myName)
  const myRounds = rounds.filter((round) => round.who === myName)
  const tableId = useSessionStore((state) => state.tableId) || '12'
  const tableNumber = useSessionStore((state) => state.tableNumber) || tableId
  const orderTrackingByRound = useSessionStore((state) => state.orderTrackingByRound)
  const [waiterOpen, setWaiterOpen] = useState(false)
  const totalItems = myRounds.reduce((total, round) => total + round.items.reduce((count, item) => count + item.qty, 0), 0)

  return (
    <div style={{ minHeight: '100dvh', position: 'relative', background: 'linear-gradient(180deg, color-mix(in srgb, var(--primary) 5%, var(--bg)) 0, var(--bg) 280px)', overflow: 'hidden' }}>
      <header style={{ position: 'fixed', top: 0, left: 0, right: 0, maxWidth: 480, margin: '0 auto', zIndex: 30, paddingTop: 'var(--safe-top)', background: 'color-mix(in srgb, var(--bg) 88%, transparent)', backdropFilter: 'blur(16px)', borderBottom: '1px solid color-mix(in srgb, var(--line) 75%, transparent)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 18px 13px' }}>
          <button className="tap" onClick={() => navigate(-1)} aria-label="Volver" style={{ width: 40, height: 40, borderRadius: 14, border: '1px solid var(--line)', background: 'white', color: 'var(--ink)', display: 'grid', placeItems: 'center', cursor: 'pointer', boxShadow: '0 3px 10px rgba(49,30,17,.06)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 850, fontSize: 19, letterSpacing: -.3, color: 'var(--ink)', lineHeight: 1.1 }}>Seguimiento del pedido</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--ink-soft)', marginTop: 3 }}><span style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--green)' }} /> Mesa {tableNumber} · actualizado en tiempo real</div>
          </div>
        </div>
      </header>

      <main className="hide-scroll" style={{ height: '100dvh', overflowY: 'auto', padding: 'calc(var(--safe-top) + 79px) 18px 190px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 2px 12px' }}>
          <div>
            <div style={{ fontWeight: 800, color: 'var(--ink)', fontSize: 16 }}>Tus rondas</div>
            <div style={{ marginTop: 2, color: 'var(--ink-soft)', fontSize: 12.5 }}>{myRounds.length} {myRounds.length === 1 ? 'pedido enviado' : 'pedidos enviados'} · {totalItems} {totalItems === 1 ? 'platillo' : 'platillos'}</div>
          </div>
          <div style={{ width: 35, height: 35, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'color-mix(in srgb, var(--primary) 12%, white)', color: 'var(--primary)' }} aria-hidden="true">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M7 3v4m10-4v4M6 11h12v8H6z"/><path d="M9 15h6"/></svg>
          </div>
        </div>

        {myRounds.length === 0 ? (
          <div style={{ padding: '38px 24px', borderRadius: 22, border: '1px dashed var(--line)', textAlign: 'center', background: 'color-mix(in srgb, white 70%, transparent)' }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--ink)' }}>Aún no hay rondas enviadas</div>
            <div style={{ marginTop: 5, fontSize: 13, color: 'var(--ink-soft)' }}>Cuando envíes un pedido, podrás seguirlo aquí.</div>
          </div>
        ) : myRounds.map((round, index) => {
          const roundTotal = round.items.reduce((total, item) => total + item.lineTotal, 0)
          const status = orderTrackingByRound[round.id]?.status
          const accent = statusColor(status)
          return (
            <article key={round.id} data-round-id={round.id} style={{ position: 'relative', background: 'var(--surface)', borderRadius: 22, border: '1px solid var(--line)', padding: 16, marginBottom: 15, overflow: 'hidden', boxShadow: '0 8px 20px rgba(57,35,19,.035)' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: accent }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 35, height: 35, borderRadius: 12, display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${accent} 13%, white)`, color: accent, fontWeight: 900, fontSize: 14 }}>{index + 1}</div>
                  <div><div style={{ fontWeight: 850, fontSize: 16, color: 'var(--ink)' }}>Ronda {index + 1}</div><div style={{ fontSize: 11.5, color: 'var(--ink-soft)', marginTop: 2 }}>Enviada a las {round.time}</div></div>
                </div>
                <div style={{ textAlign: 'right' }}><div style={{ fontWeight: 850, fontSize: 15, color: 'var(--ink)' }}>{peso(roundTotal)}</div><div style={{ marginTop: 2, fontSize: 11, color: 'var(--ink-soft)' }}>{round.items.reduce((count, item) => count + item.qty, 0)} platillos</div></div>
              </div>
              <RoundProgress status={status} />
              <div style={{ borderTop: '1px solid var(--line)', paddingTop: 5 }}>
                {round.items.map((item) => (
                  <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0' }}>
                    <span style={{ minWidth: 27, height: 27, borderRadius: 9, background: 'var(--bg)', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', fontWeight: 850, fontSize: 12.5, color: 'var(--ink)' }}>{item.qty}</span>
                    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 750, color: 'var(--ink)' }}>{item.name}</div>{optionLine(item) && <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11.5, color: 'var(--ink-soft)', marginTop: 3 }}>{optionLine(item)}</div>}</div>
                    <span style={{ fontSize: 13, color: 'var(--ink-soft)', fontWeight: 700, flexShrink: 0 }}>{peso(item.lineTotal)}</span>
                  </div>
                ))}
              </div>
            </article>
          )
        })}

        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <BigButton variant="ghost" onClick={() => setWaiterOpen(true)} style={{ flex: 1, minHeight: 52 } as React.CSSProperties}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2.5h-15L6 16z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>Mesero</BigButton>
          <BigButton variant="ink" onClick={() => navigate('/bill')} style={{ flex: 1, minHeight: 52 } as React.CSSProperties}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-2.5-1.6L13 21l-2.5-1.6L8 21l-2-1.6V3z"/><path d="M9 8h6M9 12h6"/></svg>La cuenta</BigButton>
        </div>
      </main>

      <footer style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, maxWidth: 480, margin: '0 auto', padding: `20px 18px calc(var(--safe-bot) + 9px)`, background: 'linear-gradient(0deg, var(--bg) 75%, transparent)' }}>
        <BigButton onClick={() => navigate('/menu')} style={{ boxShadow: '0 10px 22px color-mix(in srgb, var(--primary) 24%, transparent)' } as React.CSSProperties}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Ordenar otra ronda</BigButton>
      </footer>

      <CallWaiterSheet open={waiterOpen} onClose={() => setWaiterOpen(false)} />
    </div>
  )
}
