import type { ReactNode } from 'react'

// Etiqueta de sección en mayúsculas pequeñas; `right` va alineado a la derecha.
export function SectionLabel({ children, right, style }: { children: ReactNode; right?: ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, ...style }}>
      <h2 style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--ink-soft)' }}>{children}</h2>
      {right}
    </div>
  )
}

// Píldora pequeña junto a nombres o títulos ("tú", "18+", "6 sabores", horarios).
export function MiniPill({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-soft)', background: 'var(--line)', padding: '2px 7px', borderRadius: 8, whiteSpace: 'nowrap', ...style }}>{children}</span>
}
