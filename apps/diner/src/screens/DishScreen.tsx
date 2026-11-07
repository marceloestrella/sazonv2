import { useNavigate, useParams } from 'react-router-dom'
import { useSessionStore } from '../store/session.store'
import { useCartStore } from '../store/cart.store'
import { FoodImg } from '../components/ui/FoodImg'
import { Tag } from '../components/ui/Tag'
import { Stepper } from '../components/ui/Stepper'
import { BigButton } from '../components/ui/BigButton'
import { useMenuStore } from '../store/menu.store'
import { tagKind } from '../lib/tagKind'
import { peso } from '../lib/peso'

import { Group, OptionRow } from '../components/ui/DishOptions'
import { useDishForm } from '../lib/useDishForm'

export default function DishScreen() {
  const { dishId } = useParams<{ dishId: string }>()
  const navigate = useNavigate()
  const activeDish = useSessionStore((s) => s.activeDish)
  const cart = useCartStore((s) => s.cart)
  const dishes = useMenuStore((s) => s.dishes)

  const dish = activeDish ?? dishes.find((d) => d.id === dishId)
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0)
  const { radios, setRadios, checks, removed, notes, setNotes, qty, setQty, missing, total, toggleCheck, toggleRemove, submit } = useDishForm(dish, () => navigate(-1))

  if (!dish) {
    navigate('/menu', { replace: true })
    return null
  }

  return (
    <div style={{ minHeight: '100dvh', position: 'relative', background: 'var(--bg)', overflow: 'hidden' }}>
      <div className="hide-scroll" style={{ height: '100dvh', overflowY: 'auto', paddingBottom: 110 }}>
        {/* hero */}
        <div style={{ position: 'relative', height: 320 }}>
          <FoodImg id={dish.id} tone={dish.tone} src={dish.image} showHint />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(20,10,6,0.25) 0%, transparent 30%, rgba(250,246,240,0) 78%, var(--bg) 100%)' }} />
          <button
            className="tap"
            onClick={() => navigate(-1)}
            aria-label="Volver"
            style={{ position: 'absolute', top: 'calc(var(--safe-top) + 6px)', left: 16, width: 42, height: 42, borderRadius: 999, border: 'none', cursor: 'pointer', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(6px)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
          </button>
          {cartCount > 0 && (
            <button
              className="tap"
              onClick={() => navigate('/cart')}
              style={{ position: 'absolute', top: 'calc(var(--safe-top) + 6px)', right: 16, minHeight: 42, padding: '0 13px', borderRadius: 999, border: 'none', cursor: 'pointer', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(6px)', color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 7, boxShadow: '0 2px 8px rgba(0,0,0,0.15)', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 800 }}
            >
              <span style={{ minWidth: 20, height: 20, borderRadius: 999, background: 'var(--primary)', color: 'white', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{cartCount}</span>
              Ver pedido
            </button>
          )}
        </div>

        {/* info */}
        <div style={{ padding: '4px 20px 0', marginTop: -8, position: 'relative' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {(dish.tags ?? []).map((t) => <Tag key={t} variant={tagKind(t)}>{t}</Tag>)}
          </div>
          <h1 style={{ fontFamily: "'Archivo', sans-serif", fontSize: 32, lineHeight: 1.05, color: 'var(--ink)', margin: '0 0 8px', fontWeight: 800 }}>{dish.name}</h1>
          <div style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--ink-soft)', marginBottom: 6 }}>{dish.desc}</div>
          <div style={{ fontWeight: 800, fontSize: 22, color: 'var(--ink)' }}>{peso(dish.price)}</div>
        </div>

        {/* modificadores */}
        <div style={{ padding: '20px 20px 0' }}>
          {(dish.mods ?? []).map((m) => (
            <Group key={m.id} title={m.label} required={m.required} optional={!m.required}>
              {m.type === 'radio' && m.options.map((o, i) => (
                <OptionRow key={i} kind="radio" selected={radios[m.id] === i} label={o.label} price={o.price} onClick={() => setRadios((p) => ({ ...p, [m.id]: i }))} />
              ))}
              {m.type === 'check' && m.options.map((o, i) => (
                <OptionRow key={i} kind="check" selected={(checks[m.id] ?? new Set()).has(i)} label={o.label} price={o.price} onClick={() => toggleCheck(m.id, i)} />
              ))}
            </Group>
          ))}

          {/* removables */}
          {(dish.remove ?? []).length > 0 && (
            <Group title="¿Quitar algo?" optional>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
                {(dish.remove ?? []).map((name) => {
                  const on = removed.includes(name)
                  return (
                    <button key={name} className="tap" onClick={() => toggleRemove(name)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 999, cursor: 'pointer', border: `1.5px solid ${on ? 'var(--primary)' : 'var(--line)'}`, background: on ? 'color-mix(in srgb, var(--primary) 10%, white)' : 'white', color: on ? 'var(--primary)' : 'var(--ink)', fontWeight: 600, fontSize: 14, fontFamily: 'inherit' }}>
                      {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>}
                      Sin {name.toLowerCase()}
                    </button>
                  )
                })}
              </div>
            </Group>
          )}

          {/* notas */}
          <Group title="Notas para la cocina" optional>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. bien dorado, salsa aparte, alergias…"
              rows={2}
              style={{ width: '100%', boxSizing: 'border-box', resize: 'none', borderRadius: 14, border: '1px solid var(--line)', padding: '12px 14px', fontSize: 14.5, fontFamily: 'inherit', color: 'var(--ink)', outline: 'none', background: 'white' }}
            />
          </Group>
        </div>
      </div>

      {/* barra agregar */}
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, maxWidth: 480, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 12, padding: `12px 18px calc(var(--safe-bot) + 8px)`, background: 'linear-gradient(0deg, var(--bg) 78%, transparent)' }}>
        <Stepper value={qty} onChange={setQty} />
        <BigButton disabled={missing} onClick={submit} style={{ flex: 1 } as React.CSSProperties}>
          {missing ? 'Elige las opciones' : <>Agregar · {peso(total)}</>}
        </BigButton>
      </div>
    </div>
  )
}
