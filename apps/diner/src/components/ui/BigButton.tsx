import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './BigButton.module.css'

type Variant = 'primary' | 'ink' | 'ghost'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  children: ReactNode
}

export function BigButton({ variant = 'primary', children, className, ...rest }: Props) {
  return (
    <button
      className={`${styles.btn} ${styles[variant]} ${className ?? ''}`}
      {...rest}
    >
      {children}
    </button>
  )
}
