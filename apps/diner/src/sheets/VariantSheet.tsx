import { useState } from 'react'
import { Sheet } from '../components/ui/Sheet'
import { Stepper } from '../components/ui/Stepper'
import { BigButton } from '../components/ui/BigButton'
import { peso } from '../lib/peso'
import type { Dish } from '../types'

export function VariantSheet({ title, dishes, onClose, onAdd }: { title: string; dishes: Dish[]; onClose: () => void; onAdd: (dish: Dish, qty: number) => Promise<void> }) {
  const [selected, setSelected] = useState<Dish | null>(null)
  const [qty, setQty] = useState(1)
  return <Sheet open={dishes.length > 0} onClose={onClose} label={title}><div style={{ padding: '0 20px 12px' }}>
    <h2 style={{ margin: '0 0 14px', fontFamily: "'Archivo', sans-serif", fontSize: 24, color: 'var(--ink)' }}>{title}</h2>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>{dishes.map((dish) => <button key={dish.id} type="button" aria-pressed={selected?.id === dish.id} onClick={() => setSelected(dish)} style={{ border: `1px solid ${selected?.id === dish.id ? 'var(--primary)' : 'var(--line)'}`, borderRadius: 999, padding: '9px 13px', background: selected?.id === dish.id ? 'var(--primary)' : 'white', color: selected?.id === dish.id ? 'white' : 'var(--ink)', fontFamily: 'inherit', fontWeight: 700 }}>{dish.name} · {peso(dish.price)}</button>)}</div>
    {selected && <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><Stepper value={qty} onChange={setQty} /><BigButton onClick={async () => { await onAdd(selected, qty); onClose() }} style={{ flex: 1 } as React.CSSProperties}>Agregar · {peso(selected.price * qty)}</BigButton></div>}
  </div></Sheet>
}
