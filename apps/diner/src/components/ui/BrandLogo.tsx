interface Props {
  height?: number
}

export function BrandLogo({ height = 36 }: Props) {
  return <img src="/brand/teezone-logo-white.png" height={height} alt="Tee Zone" style={{ display: 'block', width: 'auto', objectFit: 'contain' }} />
}
