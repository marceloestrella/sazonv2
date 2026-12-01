import { lazy, Suspense, useEffect, useState } from 'react'
import { createBrowserRouter, Navigate, Outlet, useLocation, useParams } from 'react-router-dom'
import { useCartStore } from './store/cart.store'
import { useRoundsStore } from './store/rounds.store'
import { useSessionStore } from './store/session.store'
import { resolveTable } from './lib/api'
import { OrderSheet } from './sheets/OrderSheet'
import { SendingBanner } from './components/ui/SendingBanner'
import { STATUS_BANNER_HEIGHT, StatusBanner, useStatusBanner } from './components/ui/StatusBanner'

const ScanScreen    = lazy(() => import('./screens/ScanScreen'))
const WelcomeScreen = lazy(() => import('./screens/WelcomeScreen'))
const MenuScreen    = lazy(() => import('./screens/MenuScreen'))
const DishScreen    = lazy(() => import('./screens/DishScreen'))
const BillScreen    = lazy(() => import('./screens/BillScreen'))
const AssistanceScreen = lazy(() => import('./screens/AssistanceScreen'))
const TabBar = lazy(() => import('./components/layout/TabBar'))
const MesaScreen = lazy(() => import('./screens/MesaScreen'))

function TabLayout() {
  const banner = useStatusBanner()
  const { pathname } = useLocation()
  // Cada pestaña abre desde arriba (el scroll de la ventana no se arrastra entre pestañas).
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  // Con banner arriba, las pantallas reciben un --safe-top mayor y sus encabezados bajan.
  const shifted = banner ? ({ display: 'contents', '--safe-top': `calc(env(safe-area-inset-top, 54px) + ${STATUS_BANNER_HEIGHT}px)` } as React.CSSProperties) : { display: 'contents' }
  return <>
    <div style={shifted}><Outlet /></div>
    {banner && <StatusBanner banner={banner} />}
    <SendingBanner />
    <OrderSheet />
    <TabBar />
  </>
}

function RequireSession({ children }: { children: React.ReactNode }) {
  const myName = useSessionStore((s) => s.myName)
  if (!myName) return <Navigate to="/scan" replace />
  return <>{children}</>
}

function TableRedirect() {
  // The QR code points at /t/<qrToken>.
  const { tableId: qrToken = '' } = useParams()
  const setTableId = useSessionStore((s) => s.setTableId)
  const resetSession = useSessionStore((s) => s.reset)
  const clearCart = useCartStore((s) => s.clearCart)
  const clearRounds = useRoundsStore((s) => s.clearRounds)
  const currentTableId = useSessionStore((s) => s.tableId)
  const myName = useSessionStore((s) => s.myName)
  const [target, setTarget] = useState<string | null>(null)

  useEffect(() => {
    if (!qrToken) {
      setTarget('/scan')
      return
    }

    let active = true
    resolveTable(qrToken)
      .then((table) => {
        if (!active) return
        const switchingTables = Boolean(currentTableId && currentTableId !== table.id)
        if (switchingTables) {
          // Only the runner removes a guest from a table (at payment) — switching
          // tables here just resets this device's local session.
          resetSession()
          clearCart()
          clearRounds()
        }
        setTableId(table.id, table.number)
        setTarget(myName && !switchingTables ? '/menu' : '/welcome')
      })
      .catch(() => {
        if (active) setTarget('/scan?invalid=1')
      })

    return () => { active = false }
  }, [clearCart, clearRounds, currentTableId, myName, resetSession, setTableId, qrToken])

  if (!target) return <div style={{ minHeight: '100dvh', background: 'var(--bg)' }} />
  return <Navigate to={target} replace />
}

function RootRedirect() {
  return <Navigate to="/scan" replace />
}

function RouteWrapper() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: 'var(--bg)' }} />}>
      <Outlet />
    </Suspense>
  )
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RouteWrapper />,
    children: [
      { index: true, element: <RootRedirect /> },
      { path: 'scan', element: <ScanScreen /> },
      { path: 't/:tableId', element: <TableRedirect /> },
      { path: 'welcome', element: <WelcomeScreen /> },
      { element: <RequireSession><TabLayout /></RequireSession>, children: [
        { path: 'menu', element: <MenuScreen /> },
        { path: 'mesa', element: <MesaScreen /> },
        { path: 'tracking', element: <Navigate to="/mesa" replace /> },
        { path: 'bill', element: <BillScreen /> },
        { path: 'asistencia', element: <AssistanceScreen /> },
      ] },
      {
        path: 'dish/:dishId',
        element: <RequireSession><DishScreen /></RequireSession>,
      },
      {
        path: 'cart',
        element: <Navigate to="/menu" replace />,
      },
    ],
  },
], {
  // Served under /mesa/ on the restaurant's web origin (see vite.config.ts).
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
})
