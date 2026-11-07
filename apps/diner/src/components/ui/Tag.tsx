import type { ReactNode } from 'react'
import styles from './Tag.module.css'

type TagVariant = 'veg' | 'hot' | 'star' | 'age' | 'default'

interface TagProps {
  variant?: TagVariant
  children: ReactNode
}

const ICONS: Record<TagVariant, string> = {
  veg: '🌿',
  hot: '🌶',
  star: '⭐',
  age: '',
  default: '',
}

export function Tag({ variant = 'default', children }: TagProps) {
  const icon = ICONS[variant]
  return (
    <span className={`${styles.tag} ${styles[variant]}`}>
      {icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </span>
  )
}
