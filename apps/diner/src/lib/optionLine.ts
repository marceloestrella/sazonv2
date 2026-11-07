import type { CartItem } from '../types'

export function optionLine(item: CartItem): string {
  return [...item.options, ...item.removals.map((removal) => `sin ${removal.toLowerCase()}`)].join(' · ')
}
