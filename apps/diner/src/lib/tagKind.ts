export function tagKind(tag: string): 'veg' | 'hot' | 'star' | 'age' | 'default' {
  if (tag === 'Vegetariano') return 'veg'
  if (tag === 'Picante') return 'hot'
  if (tag === 'Popular' || tag === 'Especialidad') return 'star'
  if (tag === '18+') return 'age'
  return 'default'
}
