import type { ToneKey } from '../types'

const TONES: Record<ToneKey, [string, string, string, string]> = {
  rojo:   ['#123225', '#00583F', '#0A794E', '#8DFDCF'],
  ambar:  ['#125D3E', '#0A794E', '#8DFDCF', '#FEF9E3'],
  verde:  ['#123225', '#00583F', '#125D3E', '#8DFDCF'],
  crema:  ['#125D3E', '#0A794E', '#EEF8F7', '#FEF9E3'],
  chile:  ['#123225', '#00583F', '#0A794E', '#8DFDCF'],
  mole:   ['#123225', '#125D3E', '#00583F', '#EEF8F7'],
  fresco: ['#00583F', '#0A794E', '#8DFDCF', '#EEF8F7'],
  morado: ['#123225', '#125D3E', '#8DFDCF', '#FEF9E3'],
  dorado: ['#125D3E', '#0A794E', '#8DFDCF', '#FEF9E3'],
  cacao:  ['#123225', '#00583F', '#125D3E', '#EEF8F7'],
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
