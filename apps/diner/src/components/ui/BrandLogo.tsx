interface Props {
  height?: number
  variant?: 'white' | 'color'
}

export function BrandLogo({ height = 36, variant = 'white' }: Props) {
  const logo = variant === 'color' ? 'sazon-wordmark.svg' : 'sazon-wordmark-white.svg'
  return <img src={`${import.meta.env.BASE_URL}brand/${logo}`} height={height} alt="Sazón" style={{ display: 'block', width: 'auto', objectFit: 'contain' }} />
}
