interface Segment { id: string; label: string }
export function SegmentButtons({ items, active, onSelect }: { items: Segment[]; active: string; onSelect: (id: string) => void }) {
  return <div role="group" aria-label="Secciones del menú" style={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, gap: 4, padding: '8px 12px' }}>
    {items.map((item) => <button key={item.id} type="button" className="tap" aria-pressed={active === item.id} onClick={() => onSelect(item.id)} style={{ border: 0, borderRadius: 10, padding: '9px 3px', background: active === item.id ? 'var(--ink)' : 'white', color: active === item.id ? 'white' : 'var(--ink)', fontFamily: 'inherit', fontWeight: 700, fontSize: 12 }}>{item.label}</button>)}
  </div>
}
