import { useLocation, useNavigate } from 'react-router-dom'
import styles from './TabBar.module.css'

const svg = (children: React.ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)

const tabs = [
  { path: '/menu', label: 'Inicio', icon: svg(<><path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/></>) },
  { path: '/mesa', label: 'Mesa', icon: svg(<><circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="3.5" r="1.3"/><circle cx="12" cy="20.5" r="1.3"/><circle cx="3.5" cy="12" r="1.3"/><circle cx="20.5" cy="12" r="1.3"/></>) },
  { path: '/bill', label: 'Cuenta', icon: svg(<><path d="M6 3h12v18l-2.5-1.6L13 21l-2.5-1.6L8 21l-2-1.6V3z"/><path d="M9 8h6M9 12h6"/></>) },
  { path: '/asistencia', label: 'Asistencia', icon: svg(<><path d="M6 17V9a6 6 0 0 1 12 0v8"/><path d="M4 17h4v-5H4zM16 17h4v-5h-4z"/><path d="M12 21h4a2 2 0 0 0 2-2v-2"/></>) },
]

export default function TabBar() {
  const navigate = useNavigate()
  const location = useLocation()
  return <nav className={styles.bar} aria-label="Navegación principal">
    {tabs.map((tab) => <button key={tab.path} type="button" className={location.pathname === tab.path ? styles.active : ''} onClick={() => navigate(tab.path)}>
      <span className={styles.icon}>{tab.icon}</span><span>{tab.label}</span>
    </button>)}
  </nav>
}
