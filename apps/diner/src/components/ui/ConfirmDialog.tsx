import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { BigButton } from './BigButton'
import styles from './ConfirmDialog.module.css'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement as HTMLElement
    dialogRef.current?.querySelector('button')?.focus()
    return () => previousFocus.current?.focus()
  }, [open])

  if (!open) return null

  // Portal a body: dentro del Sheet (con transform) el position: fixed se descoloca.
  return createPortal(
    <div
      className={styles.backdrop}
      onClick={event => { if (event.target === event.currentTarget) onCancel() }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={description ? 'confirm-dialog-description' : undefined}
        onKeyDownCapture={event => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            event.nativeEvent.stopImmediatePropagation()
            onCancel()
          }
        }}
      >
        <h2 id="confirm-dialog-title" className={styles.title}>{title}</h2>
        {description && <p id="confirm-dialog-description" className={styles.description}>{description}</p>}
        <div className={styles.actions}>
          <BigButton variant="ghost" onClick={onCancel}>{cancelLabel}</BigButton>
          <BigButton variant="primary" onClick={onConfirm}>{confirmLabel}</BigButton>
        </div>
      </div>
    </div>,
    document.body,
  )
}
