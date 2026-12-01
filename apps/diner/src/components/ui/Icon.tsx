import { type LucideIcon } from 'lucide-react'

interface IconProps {
  icon: LucideIcon
  size?: number
  color?: string
  className?: string
}

export function Icon({ icon: LucideComponent, size = 24, color, className }: IconProps) {
  return (
    <LucideComponent
      size={size}
      color={color}
      className={className}
      aria-hidden="true"
    />
  )
}
