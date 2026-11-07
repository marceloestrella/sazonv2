import { useEffect, useRef, useState, type ReactNode } from 'react'
import styles from './Sheet.module.css'

interface SheetProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  label?: string
}

export function Sheet({ open, onClose, children, label = 'Panel' }: SheetProps) {
  const [closing, setClosing] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (open) {
      previousFocus.current = document.activeElement as HTMLElement
      sheetRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open])

  function handleClose() {
    setClosing(true)
    setTimeout(() => {
      setClosing(false)
      onClose()
      previousFocus.current?.focus()
    }, 240)
  }

  if (!open && !closing) return null

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => e.target === e.currentTarget && handleClose()}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div
        ref={sheetRef}
        className={`${styles.sheet} ${closing ? styles.closing : ''}`}
        tabIndex={-1}
      >
        <div className={styles.handle} aria-hidden="true" />
        {children}
      </div>
    </div>
  )
}
