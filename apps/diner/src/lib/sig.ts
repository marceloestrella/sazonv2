import type { CartItem } from '../types'

export function sig(item: Pick<CartItem, 'dishId' | 'options' | 'removals' | 'notes' | 'who'>): string {
  return [
    item.dishId,
    item.options.join(','),
    item.removals.join(','),
    item.notes,
    item.who,
  ].join('|')
}
