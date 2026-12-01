import type { ToneKey } from '../types'

const TONES: Record<ToneKey, [string, string, string, string]> = {
  rojo:   ['#1E1446', '#6D4AFF', '#FF6B35', '#F0EBFF'],
  ambar:  ['#2A1B6B', '#6D4AFF', '#FF9A5C', '#FFF0E8'],
  verde:  ['#20164F', '#5140B8', '#8B78FF', '#E8E2FF'],
  crema:  ['#2A1B6B', '#6D4AFF', '#F0EBFF', '#FAFAFD'],
  chile:  ['#3A1741', '#B94348', '#FF6B35', '#FFE5D9'],
  mole:   ['#1E1446', '#35216A', '#6D4AFF', '#E7DFFF'],
  fresco: ['#251B5A', '#5140B8', '#A99AFF', '#F0EBFF'],
  morado: ['#1E1446', '#2A1B6B', '#8B78FF', '#E7DFFF'],
  dorado: ['#3A2040', '#9B3D40', '#FF8A4C', '#FFF0E8'],
  cacao:  ['#21173E', '#49326D', '#9A72A8', '#F0E8F2'],
}

export function toneBg(tone: ToneKey, seed = 0): string {
  const c = TONES[tone] ?? TONES.crema
  const a = (seed * 37) % 30
  const b = (seed * 53) % 25
  return [
    `radial-gradient(120% 90% at ${22 + a}% ${18 + b}%, ${c[3]} 0%, transparent 45%)`,
    `radial-gradient(90% 80% at ${78 - b}% ${30 + a}%, ${c[2]} 0%, transparent 50%)`,
    `radial-gradient(140% 120% at ${60 + a}% ${88 - b}%, ${c[0]} 0%, transparent 60%)`,
    `linear-gradient(150deg, ${c[1]} 0%, ${c[2]} 55%, ${c[0]} 100%)`,
  ].join(', ')
}
