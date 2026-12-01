interface StepperProps {
  value: number
  min?: number
  max?: number
  size?: 'sm' | 'md'
  onChange: (value: number) => void
}

export function Stepper({ value, min = 1, max = 99, size = 'md', onChange }: StepperProps) {
  const dim = size === 'sm' ? 30 : 38
  const iconSize = size === 'sm' ? 16 : 18
  // sm: esquinas suaves como en la hoja "Tu pedido"; md: píldora.
  const outerRadius = size === 'sm' ? 12 : 999
  const btnRadius = size === 'sm' ? 10 : 999
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 2,
      background: 'var(--bg)', borderRadius: outerRadius, padding: size === 'sm' ? 2 : 3,
      border: '1px solid var(--line)',
    }}>
      <button
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="Reducir"
        style={{
          width: dim, height: dim, borderRadius: btnRadius, border: 'none', cursor: value <= min ? 'default' : 'pointer',
          background: 'white', color: value <= min ? 'var(--line)' : 'var(--ink)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 1px 2px rgba(0,0,0,0.06)', transition: 'transform 120ms',
        }}
        className="tap"
      >
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M5 12h14"/>
        </svg>
      </button>
      <span style={{
        minWidth: size === 'sm' ? 22 : 30, textAlign: 'center',
        fontWeight: 700, fontSize: size === 'sm' ? 14 : 17,
        fontVariantNumeric: 'tabular-nums',
      }}>
        {value}
      </span>
      <button
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="Aumentar"
        style={{
          width: dim, height: dim, borderRadius: btnRadius, border: 'none', cursor: value >= max ? 'default' : 'pointer',
          background: 'var(--primary)', color: 'white',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 1px 2px rgba(0,0,0,0.12)', transition: 'transform 120ms',
        }}
        className="tap"
      >
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14"/>
        </svg>
      </button>
    </div>
  )
}
