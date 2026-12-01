import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from './router'
import { Toast } from './components/ui/Toast'
import { ArrivalBanner } from './components/ui/ArrivalBanner'
import { useTableHub } from './hooks/useTableHub'
import { useMenuStore } from './store/menu.store'
import { useSessionStore } from './store/session.store'

function HubMount() {
  useTableHub(true)
  return null
}

function AppInit() {
  const fetchMenu = useMenuStore((s) => s.fetch)
  const loadedFor = useMenuStore((s) => s.loadedFor)
  const tableId = useSessionStore((s) => s.tableId)
  const [error, setError] = useState<string | null>(null)

  // The menu comes with the table: load it once the QR token is known.
  useEffect(() => {
    if (!tableId || loadedFor === tableId) return
    fetchMenu(tableId).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Error al cargar el menú')
    })
  }, [tableId, loadedFor, fetchMenu])

  if (error) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32, textAlign: 'center', background: 'var(--bg)', color: 'var(--ink)' }}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--primary)' }} aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
        <div style={{ fontWeight: 800, fontSize: 18 }}>No se pudo conectar con el servidor</div>
        <div style={{ fontSize: 14, color: 'var(--ink-soft)', maxWidth: 260 }}>{error}</div>
        <button onClick={() => { setError(null); fetchMenu(tableId).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error')) }} style={{ marginTop: 8, padding: '12px 28px', borderRadius: 14, background: 'var(--primary)', color: 'white', border: 'none', fontWeight: 700, fontSize: 16, cursor: 'pointer', fontFamily: 'inherit' }}>
          Reintentar
        </button>
      </div>
    )
  }

  return null
}

export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      <AppInit />
      <HubMount />
      <Toast />
      <ArrivalBanner />
    </>
  )
}
