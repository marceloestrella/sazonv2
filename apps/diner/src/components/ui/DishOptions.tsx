import { peso } from '../../lib/peso'

export function Group({ title, required, optional, children }: { title: string; required?: boolean; optional?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: 'var(--ink)' }}>{title}</h3>
        {required && <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--primary)', background: 'color-mix(in srgb, var(--primary) 12%, white)', padding: '2px 8px', borderRadius: 999 }}>Requerido</span>}
        {optional && <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-soft)' }}>Opcional</span>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
    </div>
  )
}

export function RemovableChips({ items, removed, onToggle }: { items: string[]; removed: string[]; onToggle: (name: string) => void }) {
  if (items.length === 0) return null

  return (
    <Group title="¿Quitar algo?" optional>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
        {items.map((name) => {
          const on = removed.includes(name)
          return (
            <button key={name} type="button" aria-pressed={on} className="tap" onClick={() => onToggle(name)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 999, cursor: 'pointer', border: `1.5px solid ${on ? 'var(--primary)' : 'var(--line)'}`, background: on ? 'color-mix(in srgb, var(--primary) 10%, white)' : 'white', color: on ? 'var(--primary)' : 'var(--ink)', fontWeight: 600, fontSize: 14, fontFamily: 'inherit' }}>
              {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>}
              Sin {name.toLowerCase()}
            </button>
          )
        })}
      </div>
    </Group>
  )
}

export function KitchenNotes({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Group title="Notas para la cocina" optional>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Ej. bien dorado, salsa aparte, alergias…"
        rows={2}
        style={{ width: '100%', boxSizing: 'border-box', resize: 'none', borderRadius: 14, border: '1px solid var(--line)', padding: '12px 14px', fontSize: 14.5, fontFamily: 'inherit', color: 'var(--ink)', outline: 'none', background: 'white' }}
      />
    </Group>
  )
}

export function OptionRow({ kind, selected, label, price, onClick }: {
  kind: 'radio' | 'check'; selected: boolean; label: string; price: number; onClick: () => void
}) {
  return (
    <button className="tap" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '13px 15px', cursor: 'pointer', borderRadius: 14, border: `1.5px solid ${selected ? 'var(--primary)' : 'var(--line)'}`, background: selected ? 'color-mix(in srgb, var(--primary) 7%, white)' : 'white', textAlign: 'left', fontFamily: 'inherit' }}>
      <span style={{ width: 22, height: 22, flexShrink: 0, borderRadius: kind === 'radio' ? 999 : 7, border: `2px solid ${selected ? 'var(--primary)' : 'var(--line)'}`, background: selected ? 'var(--primary)' : 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
        {selected && kind === 'radio' && <span style={{ width: 8, height: 8, borderRadius: 999, background: 'white' }} />}
        {selected && kind === 'check' && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>
        )}
      </span>
      <span style={{ flex: 1, fontWeight: 600, fontSize: 15.5, color: 'var(--ink)' }}>{label}</span>
      {price > 0 && <span style={{ fontWeight: 700, fontSize: 14.5, color: 'var(--ink-soft)' }}>+{peso(price)}</span>}
    </button>
  )
}
