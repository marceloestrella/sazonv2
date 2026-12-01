import type { Dish } from '../types'

// Secciones de la lista de Comida, en orden. Desayuno solo aparece en su horario.
export const FOOD_SECTIONS = [
  { id: 'desayuno', label: 'Desayuno', categories: ['desayuno'] },
  { id: 'entradas', label: 'Entradas', categories: ['entradas'] },
  { id: 'fuertes', label: 'Fuertes', categories: ['parrilla', 'frito', 'asador', 'ensaladas', 'pizza_pasta'] },
  { id: 'postres', label: 'Postres', categories: ['postres'] },
  { id: 'ninos', label: 'Niños', categories: ['kids'] },
] as const

// Botones de Comida. Desayuno solo se muestra cuando hay platillos de desayuno a esa hora.
export const FOOD_FILTERS = [
  { id: 'todo', label: 'Todo' },
  { id: 'desayuno', label: 'Desayuno' },
  { id: 'entradas', label: 'Entradas' },
  { id: 'fuertes', label: 'Fuertes' },
  { id: 'postres', label: 'Postres' },
  { id: 'ninos', label: 'Niños' },
]

export const DRINK_SECTIONS = [
  { id: 'sin_alcohol', label: 'Sin alcohol', categories: ['bebidas', 'cafe', 'kids_drinks'] },
  { id: 'con_alcohol', label: 'Con alcohol', categories: ['litros', 'cerveza', 'coctel', 'digestivo', 'destilados', 'vino'] },
] as const
export const DRINK_FILTERS = [
  { id: 'todo', label: 'Todo' },
  { id: 'con_alcohol', label: 'Con alcohol' },
  { id: 'sin_alcohol', label: 'Sin alcohol' },
]
// Bebidas que se muestran como un solo renglón y se eligen en una hoja con chips.
export function groupVariants(dishes: Dish[]) {
  return {
    kidsDrinks: dishes.filter((d) => d.cat === 'kids_drinks'),
    liters: dishes.filter((d) => d.cat === 'litros'),
  }
}

// "Lo más pedido": en el orden del servidor, nunca bebidas infantiles.
export function pickPopularDrinks(dishes: Dish[], ids: string[], count = 6): Dish[] {
  return ids
    .map((id) => dishes.find((d) => d.id === id))
    .filter((d): d is Dish => Boolean(d) && d!.cat !== 'kids_drinks')
    .slice(0, count)
}

export function toMinutes(t?: string): number | null {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  return Number.isFinite(h) ? h * 60 + (m || 0) : null
}

export function isAvailable(dish: Dish, nowMin: number): boolean {
  const from = toMinutes(dish.schedule?.from)
  const to = toMinutes(dish.schedule?.to)
  if (from === null && to === null) return true
  return (from === null || nowMin >= from) && (to === null || nowMin < to)
}

export function buildSuggestions(dishes: Dish[], featured: string[], nowMin: number): Dish[] {
  const ids = new Set(featured)
  const list = dishes.filter((dish) => ids.has(dish.id) || (dish.tags ?? []).some((tag) => /^(recomendado|popular)$/i.test(tag)))
  return list.filter((dish, index) => list.findIndex((item) => item.id === dish.id) === index && isAvailable(dish, nowMin))
}
