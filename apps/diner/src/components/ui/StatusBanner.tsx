import { useNavigate } from 'react-router-dom'
import { useRoundsStore } from '../../store/rounds.store'
import { useSessionStore } from '../../store/session.store'
import { useUiStore } from '../../store/ui.store'
import { peso } from '../../lib/peso'
import { timeOf } from '../../lib/timeOf'

// Espacio que ocupa el banner bajo la barra de estado (tarjeta + aire); TabLayout baja los encabezados esa distancia.
export const STATUS_BANNER_HEIGHT = 84

type Variant = 'kitchen' | 'onTheWay' | 'bill' | 'assistance'

interface BannerData {
  variant: Variant
  title: string
  detail?: string
  progress?: number
}

const COLORS: Record<Variant, { fg: string; bg: string }> = {
  kitchen: { fg: 'var(--status-sent-fg)', bg: 'var(--status-sent-bg)' },
  onTheWay: { fg: 'var(--status-way-fg)', bg: 'var(--status-way-bg)' },
  bill: { fg: 'var(--status-delivered-fg)', bg: 'var(--status-delivered-bg)' },
  assistance: { fg: 'var(--status-preparing-fg)', bg: 'var(--status-preparing-bg)' },
}

const svg = (children: React.ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)

const ICONS: Record<Variant, React.ReactNode> = {
  kitchen: svg(<><path d="M4 15a8 8 0 0 1 16 0"/><path d="M2 15h20"/><path d="M12 7V5"/><path d="M6 19h12"/></>),
  onTheWay: svg(<><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>),
  bill: svg(<><circle cx="12" cy="7" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/><path d="m16 12 2 2 4-4"/></>),
  assistance: svg(<><circle cx="12" cy="7" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/><path d="m16 12 2 2 4-4"/></>),
}

// Qué banner mostrar: la cuenta tiene prioridad, luego asistencia y luego el pedido activo.
export function useStatusBanner(): BannerData | null {
  const myName = useSessionStore((s) => s.myName)
  const tracking = useSessionStore((s) => s.orderTrackingByRound)
  const rounds = useRoundsStore((s) => s.rounds)
  const billRequested = useUiStore((s) => s.billRequested)
  const waiterPending = useUiStore((s) => s.waiterPending)
  const requests = useUiStore((s) => s.serviceRequests)

  const latest = (kind: 'call' | 'bill', activeOnly: boolean) => requests
    .filter((r) => r.kind === kind && r.guestName === myName && (!activeOnly || (r.status !== 'resolved' && r.status !== 'cancelled')))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

  if (billRequested) {
    const tableTotal = rounds.reduce((sum, round) => sum + round.items.reduce((s, item) => s + item.lineTotal, 0), 0)
    const bill = latest('bill', false)
    return {
      variant: 'bill',
      title: 'Tu mesero va en camino con la cuenta',
      detail: `Total de la mesa ${peso(tableTotal)}${bill ? ` · pediste la cuenta ${timeOf(bill.createdAt)}` : ''}`,
    }
  }

  const myCall = latest('call', true)
  if (waiterPending || myCall) {
    return { variant: 'assistance', title: 'Tu mesero va en camino', detail: myCall ? `${myCall.reason} · ${timeOf(myCall.createdAt)}` : undefined }
  }

  // Pedido activo: el último que envié y que aún no se entrega (sin seguimiento = recién enviado).
  const myRounds = rounds.filter((round) => round.who === myName)
  for (let i = myRounds.length - 1; i >= 0; i--) {
    const round = myRounds[i]
    const status = tracking[round.id]?.status
    if (status === 'resolved' || status === 'cancelled' || round.items.length === 0) continue
    const count = round.items.reduce((n, item) => n + item.qty, 0)
    const onTheWay = status === 'on_the_way'
    return {
      variant: onTheWay ? 'onTheWay' : 'kitchen',
      title: onTheWay ? 'Tu pedido va en camino' : status === 'acknowledged' ? 'Tu pedido se está preparando' : 'Tu pedido está en cocina',
      detail: `Pedido #${i + 1} · ${count} ${count === 1 ? 'platillo' : 'platillos'}${onTheWay ? '' : ' · aprox. 15 min'}`,
      progress: onTheWay ? 90 : status === 'acknowledged' ? 66 : 33,
    }
  }
  return null
}

export function StatusBanner({ banner }: { banner: BannerData }) {
  const navigate = useNavigate()
  const { fg, bg } = COLORS[banner.variant]
  return (
    <button
      type="button"
      role="status"
      className="tap"
      aria-label={banner.detail ? `${banner.title} · ${banner.detail}` : banner.title}
      onClick={() => navigate(banner.variant === 'kitchen' || banner.variant === 'onTheWay' ? '/mesa' : banner.variant === 'bill' ? '/bill' : '/asistencia')}
      style={{ position: 'fixed', top: 'calc(var(--safe-top) + 6px)', left: 12, right: 12, zIndex: 54, maxWidth: 456, margin: '0 auto', border: 0, borderRadius: 18, padding: '12px 14px', background: bg, color: fg, textAlign: 'left', fontFamily: 'inherit', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}
    >
      <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 999, background: fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{ICONS[banner.variant]}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontWeight: 700, fontSize: 15 }}>{banner.title}</span>
        {banner.detail && <span style={{ fontSize: 12, opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.detail}</span>}
        {banner.progress !== undefined && (
          <span style={{ display: 'block', height: 4, marginTop: 4, borderRadius: 2, background: `color-mix(in srgb, ${fg} 18%, transparent)`, overflow: 'hidden' }}>
            <span style={{ display: 'block', width: `${banner.progress}%`, height: '100%', borderRadius: 2, background: fg }} />
          </span>
        )}
      </span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, opacity: 0.7 }} aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
    </button>
  )
}
