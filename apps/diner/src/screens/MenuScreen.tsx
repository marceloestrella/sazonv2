import { actionErrorMessage } from '../lib/realtime'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSessionStore } from '../store/session.store'
import { useCartStore } from '../store/cart.store'
import { useUiStore } from '../store/ui.store'
import { FoodImg } from '../components/ui/FoodImg'
import { BrandLogo } from '../components/ui/BrandLogo'
import { Tag } from '../components/ui/Tag'
import { MiniPill, SectionLabel } from '../components/ui/SectionLabel'
import { PlusIcon } from '../components/ui/PlusIcon'
import { DishSheet } from '../sheets/DishSheet'
import { useMenuStore } from '../store/menu.store'
import { tagKind } from '../lib/tagKind'
import { peso } from '../lib/peso'
import { hubIncrementCartItem } from '../lib/hub'
import { sig } from '../lib/sig'
import { MY_COLOR } from '../data/menu.data'
import type { Dish } from '../types'
import { DRINK_FILTERS, DRINK_SECTIONS, FOOD_FILTERS, FOOD_SECTIONS, buildSuggestions, groupVariants, isAvailable, pickPopularDrinks, toMinutes } from '../lib/menuSections'
import { SegmentButtons } from '../components/ui/SegmentButtons'
import { VariantSheet } from '../sheets/VariantSheet'


// ── SearchOverlay ─────────────────────────────────────────────
function SearchOverlay({ onClose, onOpenDish }: { onClose: () => void; onOpenDish: (d: Dish) => void }) {
  const dishes = useMenuStore((s) => s.dishes)
  const [q, setQ] = useState('')
  const results = q.trim() ? dishes.filter((d) => (d.name + ' ' + d.desc).toLowerCase().includes(q.toLowerCase())) : []

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 90, background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ paddingTop: 'calc(var(--safe-top) + 8px)', padding: 'calc(var(--safe-top) + 8px) 18px 12px', display: 'flex', gap: 10, alignItems: 'center' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 9, height: 46, borderRadius: 14, background: 'white', border: '1px solid var(--line)', padding: '0 14px', color: 'var(--ink-soft)' }}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && onClose()}
            placeholder="Buscar platillo o bebida…"
            style={{ flex: 1, border: 'none', outline: 'none', background: 'none', fontSize: 16, fontFamily: 'inherit', color: 'var(--ink)' }}
          />
        </div>
        <button className="tap" onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, fontSize: 16, cursor: 'pointer', fontFamily: 'inherit', padding: '8px 0' }}>Cerrar</button>
      </div>
      <div className="hide-scroll" style={{ flex: 1, overflowY: 'auto', padding: '0 18px' }}>
        {q.trim() === '' && <div style={{ color: 'var(--ink-soft)', fontSize: 14, textAlign: 'center', paddingTop: 40 }}>Escribe para buscar en el menú</div>}
        {q.trim() !== '' && results.length === 0 && <div style={{ color: 'var(--ink-soft)', fontSize: 14, textAlign: 'center', paddingTop: 40 }}>Sin resultados para "{q}"</div>}
        {results.map((d) => (
          <button key={d.id} className="tap" onClick={() => onOpenDish(d)} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'center', padding: '12px 0', background: 'none', border: 'none', borderBottom: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>
            <div style={{ width: 56, height: 56, flexShrink: 0 }}><FoodImg id={d.id} tone={d.tone} src={d.image} radius={12} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 15.5, color: 'var(--ink)' }}>{d.name}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{peso(d.price)}</div>
            </div>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--ink-soft)', flexShrink: 0 }} aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Horarios y filtros ────────────────────────────────────────
function scheduleLabel(dish: Dish): string | null {
  const from = toMinutes(dish.schedule?.from)
  const to = toMinutes(dish.schedule?.to)
  if (from === null || to === null) return null
  return `${Math.floor(from / 60)} a ${Math.floor(to / 60)} h`
}

const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }

const groupIcon = {
  comida: <><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18"/><path d="M17 3c-2 0-3 3-3 7h3v11"/></>,
  bebida: <><path d="M7 3h10l-1 11a4 4 0 0 1-8 0z"/><path d="M12 18v3M9 21h6"/></>,
}

function Chevron() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--ink-soft)', flexShrink: 0 }} aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
}

// ── DishCard ──────────────────────────────────────────────────
function DishCard({ dish, qtyInCart, available, onOpen, onQuickAdd }: {
  dish: Dish; qtyInCart: number; available: boolean; onOpen: (d: Dish) => void; onQuickAdd: (d: Dish) => void
}) {
  const hours = scheduleLabel(dish)
  return (
    <div data-dish-id={dish.id} style={{ display: 'flex', gap: 14, padding: '12px 0', borderBottom: '1px solid var(--line)', opacity: available ? 1 : 0.5 }} data-unavailable={available ? undefined : 'true'}>
      <button className="tap" onClick={() => onOpen(dish)} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--ink)' }}>{dish.name}</span>
          {(dish.tags ?? []).filter((t) => t !== '18+' && !/^\d{1,2} a \d{1,2} h$/.test(t)).slice(0, 1).map((t) => <Tag key={t} variant={tagKind(t)}>{t}</Tag>)}
          {hours && <MiniPill>{hours}</MiniPill>}
        </span>
        <span style={{ fontSize: 13, lineHeight: 1.35, color: 'var(--ink-soft)', ...clamp2 }}>{dish.desc}</span>
        <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink)', marginTop: 2 }}>{peso(dish.price)}</span>
      </button>
      <div style={{ position: 'relative', width: 84, height: 84, flexShrink: 0 }}>
        <FoodImg id={dish.id} tone={dish.tone} src={dish.image} radius={16} showHint />
        <button
          onClick={() => onQuickAdd(dish)}
          disabled={!available}
          className="tap"
          aria-label={`Agregar ${dish.name}`}
          style={{ position: 'absolute', right: -4, bottom: -4, width: 32, height: 32, padding: 0, borderRadius: 999, background: 'white', color: 'var(--primary)', border: '2px solid var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: 14 }}
        >
          {qtyInCart > 0 ? <span>{qtyInCart}</span> : <PlusIcon size={18} />}
        </button>
      </div>
    </div>
  )
}

// ── DrinkRow: bebida sin foto ─────────────────────────────────
function DrinkRow({ dish, qtyInCart, available, onOpen, onQuickAdd }: {
  dish: Dish; qtyInCart: number; available: boolean; onOpen: (d: Dish) => void; onQuickAdd: (d: Dish) => void
}) {
  return (
    <div data-dish-id={dish.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line)', opacity: available ? 1 : 0.5 }} data-unavailable={available ? undefined : 'true'}>
      <button className="tap" onClick={() => onOpen(dish)} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
        <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>{dish.name}</span>
        <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink-soft)' }}>{peso(dish.price)}</span>
      </button>
      <button
        onClick={() => onQuickAdd(dish)}
        disabled={!available}
        className="tap"
        aria-label={`Agregar ${dish.name}`}
        style={{ width: 36, height: 36, flexShrink: 0, padding: 0, borderRadius: 999, border: 'none', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: 14 }}
      >
        {qtyInCart > 0 ? <span>{qtyInCart}</span> : <PlusIcon size={18} />}
      </button>
    </div>
  )
}

// Renglón que agrupa variantes (Bebidas infantiles, Litros preparados) y abre su hoja.
function VariantRow({ title, count, unit, dishes, onOpen }: { title: string; count: number; unit: string; dishes: Dish[]; onOpen: () => void }) {
  const prices = dishes.map((d) => d.price)
  const min = Math.min(...prices)
  const price = prices.every((p) => p === min) ? peso(min) : `desde ${peso(min)}`
  return (
    <button type="button" className="tap" onClick={onOpen} aria-label={`${title} · ${count} ${unit}`}
      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', border: 0, borderBottom: '1px solid var(--line)', background: 'transparent', fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>{title}<MiniPill>{count} {unit}</MiniPill></span>
      <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink-soft)' }}>{price}</span>
      <Chevron />
    </button>
  )
}

function SuggestionCard({ dish, onOpen, onAdd }: { dish: Dish; onOpen: (d: Dish) => void; onAdd: (d: Dish) => void }) {
  return <div style={{ width: 150, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6, scrollSnapAlign: 'start' }}>
    <div style={{ position: 'relative', width: 150, height: 150 }}>
      <button className="tap" onClick={() => onOpen(dish)} aria-label={dish.name} style={{ width: 150, height: 150, padding: 0, border: 0, borderRadius: 16, overflow: 'hidden', background: 'white', cursor: 'pointer' }}><FoodImg id={dish.id} tone={dish.tone} src={dish.image} radius={16} /></button>
      <button className="tap" aria-label={`Agregar ${dish.name}`} onClick={() => onAdd(dish)} style={{ position: 'absolute', right: 8, bottom: 8, width: 32, height: 32, padding: 0, border: 0, borderRadius: 999, background: 'white', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><PlusIcon size={18} /></button>
    </div>
    <button onClick={() => onOpen(dish)} style={{ padding: 0, textAlign: 'left', background: 'none', border: 0, fontFamily: 'inherit', color: 'var(--ink)', fontWeight: 700, fontSize: 14, lineHeight: 1.2, cursor: 'pointer', ...clamp2 }}>{dish.name}</button>
    <div style={{ color: 'var(--ink-soft)', fontSize: 13, fontWeight: 600 }}>{peso(dish.price)}</div>
  </div>
}

function PopularCard({ dish, onAdd }: { dish: Dish; onAdd: (d: Dish) => void }) {
  return (
    <button type="button" className="tap" onClick={() => onAdd(dish)} aria-label={`Agregar ${dish.name}`}
      style={{ height: 92, border: '1px solid var(--line)', borderRadius: 16, background: 'white', padding: 10, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', textAlign: 'left', color: 'var(--ink)', fontFamily: 'inherit', cursor: 'pointer' }}>
      <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.15, ...clamp2 }}>{dish.name}</span>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)' }}>{peso(dish.price)}</span>
        <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 13, background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><PlusIcon size={16} /></span>
      </span>
    </button>
  )
}

// ── MenuScreen ────────────────────────────────────────────────
export default function MenuScreen() {
  const myName = useSessionStore((s) => s.myName)
  const tableId = useSessionStore((s) => s.tableId) || '12'
  const tableNumber = useSessionStore((s) => s.tableNumber) || tableId
  const setActiveDish = useSessionStore((s) => s.setActiveDish)
  const cart = useCartStore((s) => s.cart)
  const openOrderSheet = useUiStore((s) => s.openOrderSheet)
  const showToast = useUiStore((s) => s.showToast)
  const pendingSend = useCartStore((s) => s.pendingSend)
  const dishes = useMenuStore((s) => s.dishes)
  const featured = useMenuStore((s) => s.featured)
  const popularDrinks = useMenuStore((s) => s.popularDrinks)

  const [group, setGroup] = useState<'comida' | 'bebida'>('comida')
  const [filter, setFilter] = useState('todo')
  const [search, setSearch] = useState(false)
  const [sheetDish, setSheetDish] = useState<Dish | null>(null)
  const [variantDishes, setVariantDishes] = useState<Dish[]>([])
  const [variantTitle, setVariantTitle] = useState('')

  // El encabezado fijo (logo + Comida/Bebidas) cambia de alto con el banner de estado; lo medimos.
  const headerRef = useRef<HTMLDivElement>(null)
  const [headerH, setHeaderH] = useState(150)
  useLayoutEffect(() => {
    const el = headerRef.current
    if (!el) return
    const update = () => setHeaderH(el.offsetHeight)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el, { box: 'border-box' })
    return () => ro.disconnect()
  }, [])

  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()

  const cartCount = cart.reduce((a, c) => a + c.qty, 0)
  const cartTotal = cart.reduce((a, c) => a + c.lineTotal, 0)
  const qtyById: Record<string, number> = {}
  cart.forEach((c) => { qtyById[c.dishId] = (qtyById[c.dishId] || 0) + c.qty })

  const groupDishes = useMemo(() => dishes.filter((d) => (d.group ?? 'comida') === group), [dishes, group])
  const suggestions = useMemo(() => buildSuggestions(groupDishes, featured, nowMin), [groupDishes, featured, nowMin])

  const foodSectionDishes = (section: typeof FOOD_SECTIONS[number]) =>
    groupDishes.filter((dish) => (section.categories as readonly string[]).includes(dish.cat) && isAvailable(dish, nowMin))
  const hasBreakfast = group === 'comida' && foodSectionDishes(FOOD_SECTIONS[0]).length > 0
  const chips = group === 'comida' ? FOOD_FILTERS.filter((f) => f.id !== 'desayuno' || hasBreakfast) : DRINK_FILTERS
  const activeFilter = chips.some((c) => c.id === filter) ? filter : 'todo'
  const shows = (id: string) => activeFilter === 'todo' || activeFilter === id

  function scrollTop() { document.querySelector('.menu-scroll')?.scrollTo({ top: 0 }) }
  function switchGroup(next: 'comida' | 'bebida') { setGroup(next); setFilter('todo'); scrollTop() }
  function selectFilter(id: string) { setFilter(id); scrollTop() }

  function openDish(dish: Dish) {
    if (!isAvailable(dish, nowMin)) { showToast(`${dish.name} no está disponible a esta hora`); return }
    setActiveDish(dish)
    setSheetDish(dish)
  }

  async function quickAdd(dish: Dish, quantity = 1) {
    if (!isAvailable(dish, nowMin)) { showToast(`${dish.name} no está disponible a esta hora`); return }
    const hasMods = (dish.mods ?? []).some((m) => m.required)
    if (hasMods) { openDish(dish); return }
    const payload = {
      dishId: dish.id, name: dish.name, tone: dish.tone,
      qty: quantity, unitPrice: dish.price, lineTotal: dish.price * quantity,
      options: [], removals: [], notes: '',
      who: myName, whoColor: MY_COLOR, isMe: true, modifierIds: [],
    }
    const key = sig(payload)
    try {
      await hubIncrementCartItem(tableId, { ...payload, key }, payload.qty)
      showToast(`${dish.name} agregado`)
    } catch (err) {
      console.warn('[Mesa] acción falló —', err)
      showToast(actionErrorMessage(err, 'No se pudo guardar el platillo. Revisa tu conexión.'))
    }
  }

  const sectionStyle: React.CSSProperties = { paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }

  return (
    <div style={{ minHeight: '100dvh', position: 'relative', background: 'var(--bg)', overflow: 'hidden' }}>
      <div ref={headerRef} style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 30, maxWidth: 480, margin: '0 auto', paddingTop: 'var(--safe-top)', background: 'color-mix(in srgb, var(--bg) 88%, transparent)', backdropFilter: 'blur(12px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 18px 12px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
            <div style={{ background: 'var(--brand-dark)', padding: '7px 9px', borderRadius: 8 }}><BrandLogo height={26} /></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--ink-soft)', fontSize: 13 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
              Mesa {tableNumber} · {myName}
            </div>
          </div>
          <button className="tap" onClick={() => setSearch(true)} style={{ width: 44, height: 44, borderRadius: 999, border: '1px solid var(--line)', background: 'white', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} aria-label="Buscar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          </button>
        </div>
        <div style={{ padding: '0 18px 12px' }}>
          <div role="tablist" aria-label="Menú" style={{ display: 'flex', gap: 6, padding: 4, borderRadius: 14, background: 'oklch(0 0 0 / 0.05)' }}>
            {([['comida', 'Comida'], ['bebida', 'Bebidas']] as const).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={group === id} type="button" className="tap" onClick={() => switchGroup(id)}
                style={{ flex: 1, height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, border: 'none', borderRadius: 11, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: 15, background: group === id ? 'white' : 'transparent', color: 'var(--ink)' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{groupIcon[id]}</svg>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="hide-scroll menu-scroll" style={{ height: '100dvh', overflowY: 'auto' }}>
        {/* Espaciador bajo el encabezado fijo (sin padding, para que el sticky mida igual en todos los navegadores). */}
        <div aria-hidden="true" style={{ height: headerH }} />
        <div style={{ position: 'sticky', top: headerH, zIndex: 25, background: 'var(--bg)' }}>
          <SegmentButtons items={chips} active={activeFilter} onSelect={selectFilter} />
        </div>

        <div style={{ padding: '0 18px', paddingBottom: 170 }}>
          {group === 'comida' && activeFilter === 'todo' && suggestions.length > 0 && <section id="section-sugerencias" style={sectionStyle}>
            <SectionLabel>Sugerencias</SectionLabel>
            <div className="hide-scroll" style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory' }}>{suggestions.map((dish) => <SuggestionCard key={dish.id} dish={dish} onOpen={openDish} onAdd={quickAdd} />)}</div>
          </section>}
          {group === 'comida' && FOOD_SECTIONS.filter((section) => shows(section.id)).map((section) => {
            const list = foodSectionDishes(section)
            if (!list.length) return null
            return <section key={section.id} id={`section-${section.id}`} style={{ paddingTop: 16 }}>
              <SectionLabel style={{ marginBottom: 2 }}>{section.label}</SectionLabel>
              {list.map((dish) => <DishCard key={dish.id} dish={dish} qtyInCart={qtyById[dish.id] || 0} available onOpen={openDish} onQuickAdd={quickAdd} />)}
            </section>
          })}
          {group === 'bebida' && (() => {
            const { kidsDrinks, liters } = groupVariants(groupDishes)
            const popular = pickPopularDrinks(groupDishes, popularDrinks)
            const variants = new Set([...kidsDrinks, ...liters].map(d => d.id))
            return <>
              {activeFilter === 'todo' && popular.length > 0 && <section id="section-lo_mas_pedido" style={sectionStyle}>
                <SectionLabel right={<span style={{ fontSize: 11, color: 'var(--ink-soft)' }}>un toque y listo</span>}>Lo más pedido</SectionLabel>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                  {popular.map(d => <PopularCard key={d.id} dish={d} onAdd={quickAdd} />)}
                </div>
              </section>}
              {DRINK_SECTIONS.filter((section) => shows(section.id)).map(section => {
                const list = groupDishes.filter(d => (section.categories as readonly string[]).includes(d.cat) && !variants.has(d.id))
                if (!list.length && !(section.id === 'sin_alcohol' && kidsDrinks.length) && !(section.id === 'con_alcohol' && liters.length)) return null
                return <section key={section.id} id={`section-${section.id}`} style={{ paddingTop: 16 }}>
                  <SectionLabel style={{ marginBottom: 2 }} right={section.id === 'con_alcohol' ? <MiniPill style={{ fontWeight: 700, padding: '3px 8px' }}>18+</MiniPill> : undefined}>{section.label}</SectionLabel>
                  {section.id === 'sin_alcohol' && kidsDrinks.length > 0 && <VariantRow title="Bebidas infantiles" count={kidsDrinks.length} unit="sabores" dishes={kidsDrinks} onOpen={() => { setVariantTitle('Bebidas infantiles'); setVariantDishes(kidsDrinks) }} />}
                  {section.id === 'con_alcohol' && liters.length > 0 && <VariantRow title="Litros preparados" count={liters.length} unit="opciones" dishes={liters} onOpen={() => { setVariantTitle('Litros preparados'); setVariantDishes(liters) }} />}
                  {list.map(d => <DrinkRow key={d.id} dish={d} qtyInCart={qtyById[d.id] || 0} available={isAvailable(d, nowMin)} onOpen={openDish} onQuickAdd={quickAdd} />)}
                </section>
              })}
            </>
          })()}
        </div>
      </div>

      {cartCount > 0 && !pendingSend && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(var(--safe-bot) + 62px)', zIndex: 35, maxWidth: 480, margin: '0 auto', padding: '8px 18px' }}>
          <button className="tap" onClick={openOrderSheet} style={{ width: '100%', height: 56, borderRadius: 18, border: 'none', cursor: 'pointer', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', gap: 12, padding: '0 18px', fontFamily: 'inherit', boxShadow: '0 10px 26px rgba(0,0,0,0.18)' }}>
            <span style={{ width: 30, height: 30, borderRadius: 999, background: 'rgba(255,255,255,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 15 }}>{cartCount}</span>
            <span style={{ fontWeight: 700, fontSize: 16.5, flex: 1, textAlign: 'left' }}>Ver pedido</span>
            <span style={{ fontWeight: 800, fontSize: 16.5 }}>{peso(cartTotal)}</span>
          </button>
        </div>
      )}

      <DishSheet dish={sheetDish} onClose={() => setSheetDish(null)} />
      <VariantSheet key={variantTitle} title={variantTitle} dishes={variantDishes} onClose={() => setVariantDishes([])} onAdd={quickAdd} />

      {search && (
        <SearchOverlay
          onClose={() => setSearch(false)}
          onOpenDish={(d) => { setSearch(false); openDish(d) }}
        />
      )}
    </div>
  )
}
