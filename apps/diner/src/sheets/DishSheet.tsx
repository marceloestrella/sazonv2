import { Sheet } from '../components/ui/Sheet'
import { Stepper } from '../components/ui/Stepper'
import { BigButton } from '../components/ui/BigButton'
import { Group, KitchenNotes, OptionRow, RemovableChips } from '../components/ui/DishOptions'
import { SHOW_KITCHEN_NOTES, useDishForm } from '../lib/useDishForm'
import { peso } from '../lib/peso'
import { FoodImg } from '../components/ui/FoodImg'
import type { Dish } from '../types'

interface Props {
  dish: Dish | null
  onClose: () => void
}

function DishSheetContent({ dish, onClose }: { dish: Dish; onClose: () => void }) {
  const f = useDishForm(dish, onClose)
  const body = (
    <div style={{ padding: '0 18px 8px' }}>
      <div style={{ display: 'flex', gap: 14, margin: '6px 0 16px' }}>
        <div style={{ width: 110, height: 110, flexShrink: 0 }}><FoodImg id={dish.id} tone={dish.tone} src={dish.image} radius={18} /></div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.3, color: 'var(--ink)', margin: 0 }}>{dish.name}</h2>
          {dish.desc && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.35, color: 'var(--ink-soft)' }}>{dish.desc}</p>}
          <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>{peso(dish.price)}</div>
        </div>
      </div>

      {(dish.mods ?? []).map((m) => (
        <Group key={m.id} title={m.label} required={m.required} optional={!m.required}>
          {m.options.map((o, i) => m.type === 'radio'
            ? <OptionRow key={i} kind="radio" selected={f.radios[m.id] === i} label={o.label} price={o.price} onClick={() => f.setRadios((p) => ({ ...p, [m.id]: i }))} />
            : <OptionRow key={i} kind="check" selected={(f.checks[m.id] ?? new Set()).has(i)} label={o.label} price={o.price} onClick={() => f.toggleCheck(m.id, i)} />)}
        </Group>
      ))}

      <RemovableChips items={dish.remove ?? []} removed={f.removed} onToggle={f.toggleRemove} />

      {SHOW_KITCHEN_NOTES && <KitchenNotes value={f.notes} onChange={f.setNotes} />}
    </div>
  )

  const footer = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <Stepper value={f.qty} onChange={f.setQty} />
      <BigButton disabled={f.missing} onClick={f.submit} style={{ flex: 1 } as React.CSSProperties}>
        {f.missing ? 'Elige las opciones' : <>Agregar · {peso(f.total)}</>}
      </BigButton>
    </div>
  )

  return (
    <Sheet open onClose={onClose} label="Agregar platillo" footer={footer}>
      {body}
    </Sheet>
  )
}

export function DishSheet({ dish, onClose }: Props) {
  // El formulario vive dentro del Sheet para que el pie (cantidad + Agregar) use el mismo estado.
  return dish ? <DishSheetContent key={dish.id} dish={dish} onClose={onClose} /> : null
}
