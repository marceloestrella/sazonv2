export type ToneKey =
  | 'rojo' | 'ambar' | 'verde' | 'crema' | 'chile'
  | 'mole' | 'fresco' | 'morado' | 'dorado' | 'cacao'

export interface ModifierOption {
  id?: string
  label: string
  price: number
}

export interface ModifierGroup {
  id: string
  label: string
  type: 'radio' | 'check'
  required?: boolean
  options: ModifierOption[]
}

export interface Dish {
  id: string
  name: string
  desc: string
  price: number
  cat: string
  tone: ToneKey
  tags?: string[]
  mods?: ModifierGroup[]
  remove?: string[]
  image?: string
  group?: 'comida' | 'bebida'
  subcat?: string
  schedule?: { from?: string; to?: string }
  adults?: boolean
}

export interface CartItem {
  key: string
  dishId: string
  name: string
  tone: ToneKey
  qty: number
  unitPrice: number
  lineTotal: number
  options: string[]
  removals: string[]
  notes: string
  who: string
  whoColor: string
  isMe: boolean
  // The menu modifiers behind `options`; the server prices from these.
  modifierIds?: string[]
}

export interface Round {
  id: string
  items: CartItem[]
  time: string
  who: string
}

export interface Guest {
  id: number
  name: string
  color: string
  isMe: boolean
}

export interface TableSession {
  tableId: string
  guests: Guest[]
  myName: string
}
