export type TrackingStatus = 'open' | 'acknowledged' | 'on_the_way' | 'resolved' | 'cancelled' | undefined

export interface RoundStatus {
  label: string
  fg: string
  bg: string
  icon: 'send' | 'steam' | 'arrow' | 'check' | 'cancel'
}

export function roundStatus(status: TrackingStatus): RoundStatus {
  if (status === 'resolved') return { label: 'Entregado', fg: 'var(--status-delivered-fg)', bg: 'var(--status-delivered-bg)', icon: 'check' }
  if (status === 'cancelled') return { label: 'Cancelado', fg: 'var(--status-danger-fg, #b42318)', bg: 'var(--status-danger-bg, #fef3f2)', icon: 'cancel' }
  if (status === 'acknowledged') return { label: 'En preparación', fg: 'var(--status-preparing-fg)', bg: 'var(--status-preparing-bg)', icon: 'steam' }
  if (status === 'on_the_way') return { label: 'En camino', fg: 'var(--status-way-fg)', bg: 'var(--status-way-bg)', icon: 'arrow' }
  return { label: 'Enviado a cocina', fg: 'var(--status-sent-fg)', bg: 'var(--status-sent-bg)', icon: 'send' }
}
