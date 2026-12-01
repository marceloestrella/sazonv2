import type { RoundStatus } from '../../lib/roundStatus'

const icons: Record<RoundStatus['icon'], React.ReactNode> = {
  send: <path d="m5 12 14-7-4 14-3-6-7-1z" />,
  steam: <><path d="M8 14h8l-1 5H9l-1-5z"/><path d="M10 11c-2-2 2-3 0-5m4 5c-2-2 2-3 0-5"/></>,
  arrow: <><path d="M4 12h15"/><path d="m13 6 6 6-6 6"/></>,
  check: <path d="m5 12 4 4L19 6" />,
  cancel: <><path d="m6 6 12 12"/><path d="M18 6 6 18"/></>,
}

export function StatusChip({ status }: { status: RoundStatus }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 700, padding: '5px 9px', borderRadius: 10, color: status.fg, background: status.bg }}>
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[status.icon]}</svg>{status.label}
  </span>
}
