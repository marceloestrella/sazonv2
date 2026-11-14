import { useUiStore } from '../../store/ui.store'
import styles from './Toast.module.css'

export function Toast() {
  const toast = useUiStore((s) => s.toast)
  const arrival = useUiStore((s) => s.arrival)

  if (!toast) return null

  return (
    <div
      key={toast.id}
      className={`${styles.toast}${arrival ? ` ${styles.belowArrival}` : ''}`}
      role="status"
      aria-live="polite"
    >
      {toast.message}
    </div>
  )
}
