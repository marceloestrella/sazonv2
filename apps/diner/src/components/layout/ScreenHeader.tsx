import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import styles from './ScreenHeader.module.css'

interface ScreenHeaderProps {
  title?: string
  back?: boolean | string
  right?: ReactNode
  blurred?: boolean
}

export function ScreenHeader({ title, back, right, blurred }: ScreenHeaderProps) {
  const navigate = useNavigate()

  function handleBack() {
    if (typeof back === 'string') navigate(back)
    else navigate(-1)
  }

  return (
    <header className={`${styles.header} ${blurred ? styles.blurred : ''}`}>
      {back !== undefined && (
        <button className={styles.backBtn} onClick={handleBack} aria-label="Volver">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
      )}
      {title && <h1 className={styles.title}>{title}</h1>}
      {right && <div className={styles.right}>{right}</div>}
    </header>
  )
}
