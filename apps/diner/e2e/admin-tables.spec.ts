import { expect, test } from '@playwright/test'

const admin = {
  id: 1,
  username: 'admin',
  displayName: 'Administradora',
  role: 'admin',
  zoneId: null,
  permissions: { canCollectCash: true, canManageStaff: true, canCloseTill: true, canTakePayments: true },
  status: 'active',
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.addInitScript((staff) => {
    localStorage.setItem('sazon_admin_auth_v1', JSON.stringify({
      state: {
        token: 'admin-token',
        expiresAt: '2030-01-01T00:00:00.000Z',
        staff,
        activeShift: null,
        loginError: null,
      },
      version: 0,
    }))
  }, admin)
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { staff: admin, activeShift: null } }))
})

test('automatic table closure updates availability and configuration through SignalR', async ({ page }) => {
  let available = false
  let sessionId = 101
  let sendStatus: ((status: string, id: number) => void) | undefined
  const table = () => ({
    tableId: 1, tableNumber: 1, zoneId: 1, tableSessionId: available ? null : sessionId,
    status: available ? 'available' : 'consuming', outstandingCents: 0,
    openedAt: available ? null : '2026-10-02T19:00:00Z',
  })
  await page.route('**/api/admin/tables', (route) => route.fulfill({ json: [table()] }))
  await page.route('**/api/admin/table-catalog', (route) => route.fulfill({ json: {
    tables: [{ id: 1, number: 1, zoneId: 1, zoneName: 'Salón', isActive: true, hasOpenSession: !available }],
    zones: [{ id: 1, name: 'Salón', isActive: true, activeTableCount: 1, activeStaffCount: 0 }],
  } }))
  await page.route('**/api/admin/dashboard', (route) => route.fulfill({ json: {
    activeShift: null, openQueueItems: 0, lateQueueItems: 0, outstandingCents: 0,
    cashPendingCents: 0, cashCollectedCents: 0, metrics: [],
  } }))
  await page.route('**/api/runner/queue', (route) => route.fulfill({ json: [] }))
  await page.route('**/hubs/staff/negotiate**', (route) => route.fulfill({ json: {
    negotiateVersion: 1, connectionId: 'staff-test', connectionToken: 'staff-test',
    availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text', 'Binary'] }],
  } }))
  await page.routeWebSocket('**/hubs/staff**', (socket) => {
    socket.onMessage((message) => {
      if (message.toString().includes('"protocol"')) socket.send('{}\x1e')
    })
    sendStatus = (status, id) => socket.send(JSON.stringify({
      type: 1, target: 'TableStatusChanged',
      arguments: [{ tableId: 1, tableSessionId: id, outstandingCents: 0, status }],
    }) + '\x1e')
  })

  await page.goto('/admin/mesas')
  await expect(page.getByRole('button', { name: 'Abrir detalle de Mesa 1, Consumo' })).toBeVisible()
  await expect.poll(() => typeof sendStatus).toBe('function')
  available = true
  sendStatus!('available', sessionId)
  await expect(page.getByText('Lista para recibir')).toBeVisible()
  await expect(page.getByRole('button', { name: /Abrir detalle de Mesa 1/ })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Configuración' }).click()
  await expect(page.getByRole('region', { name: 'Mesas', exact: true }).getByRole('button', { name: 'Editar', exact: true })).toBeEnabled()
  await expect(page.getByText('Sesión abierta', { exact: true })).toHaveCount(0)

  available = false
  sessionId = 102
  sendStatus!('consuming', sessionId)
  await page.getByRole('tab', { name: 'Operación' }).click()
  await expect(page.getByRole('button', { name: 'Abrir detalle de Mesa 1, Consumo' })).toBeVisible()
})

test('admin tables prioritizes operation, filters by zone and supports session actions', async ({ page }) => {
  let cancelled = false
  let closed = false

  const zones = [
    { id: 2, name: 'Terraza', isActive: true, activeTableCount: 1, activeStaffCount: 1 },
    { id: 1, name: 'Salón', isActive: true, activeTableCount: 2, activeStaffCount: 2 },
  ]
  const operationalTables = () => [
    { tableId: 12, tableNumber: 12, zoneId: 1, tableSessionId: 112, status: 'bill_requested', outstandingCents: 82000, openedAt: '2026-10-02T18:00:00Z' },
    { tableId: 2, tableNumber: 2, zoneId: 1, tableSessionId: closed ? null : 102, status: closed ? 'available' : 'consuming', outstandingCents: closed ? 0 : 38500, openedAt: closed ? null : '2026-10-02T19:00:00Z' },
    { tableId: 7, tableNumber: 7, zoneId: 2, tableSessionId: 107, status: 'called', outstandingCents: 21000, openedAt: '2026-10-02T19:30:00Z' },
    { tableId: 9, tableNumber: 9, zoneId: null, tableSessionId: null, status: 'available', outstandingCents: 0, openedAt: null },
  ]
  const catalog = () => ({
    zones,
    tables: operationalTables().map((table) => ({
      id: table.tableId,
      number: table.tableNumber,
      zoneId: table.zoneId,
      zoneName: zones.find((zone) => zone.id === table.zoneId)?.name ?? null,
      isActive: true,
      hasOpenSession: table.tableSessionId !== null,
    })),
  })
  const session = () => ({
    tableSessionId: 102,
    tableId: 2,
    tableNumber: 2,
    status: closed ? 'settled' : 'consuming',
    outstandingCents: closed ? 0 : cancelled ? 26000 : 38500,
    openedAt: '2026-10-02T19:00:00Z',
    items: [
      { id: 501, roundId: 1, name: 'Tacos de arrachera', qty: 1, lineTotal: 125, who: 'Ana', isCancelled: cancelled, cancellationReason: cancelled ? 'Pedido duplicado' : null, cancelledAt: cancelled ? '2026-10-02T20:00:00Z' : null },
      { id: 502, roundId: 1, name: 'Parrillada', qty: 1, lineTotal: 260, who: 'Luis', isCancelled: false, cancellationReason: null, cancelledAt: null },
    ],
    payments: [],
    actions: [],
  })

  await page.route('**/api/admin/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/admin/tables' && request.method() === 'GET') return route.fulfill({ json: operationalTables() })
    if (path === '/api/admin/table-catalog') return route.fulfill({ json: catalog() })
    if (path === '/api/admin/tables/2/session') return route.fulfill({ json: session() })
    if (path === '/api/admin/tables/2/items/501/cancel') {
      cancelled = true
      return route.fulfill({ json: session() })
    }
    if (path === '/api/admin/tables/2/force-close') {
      closed = true
      return route.fulfill({ json: session() })
    }
    return route.fulfill({ status: 404, json: { error: `Unmocked ${request.method()} ${path}` } })
  })

  await page.goto('/admin/mesas')

  await expect(page.getByRole('tab', { name: 'Operación' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.admin-zone-heading h2')).toHaveText(['Terraza', 'Salón', 'Sin zona'])
  await expect(page.locator('.admin-zone-group').filter({ hasText: 'Salón' }).locator('.admin-tile-number')).toHaveText(['Mesa 2', 'Mesa 12'])

  await page.getByRole('button', { name: /Llamado 1/ }).click()
  await expect(page.getByText('Mesa 7', { exact: true })).toBeVisible()
  await expect(page.getByText('Mesa 2', { exact: true })).toBeHidden()
  await page.getByRole('button', { name: /Todas 4/ }).click()
  await page.getByLabel('Filtrar por zona').selectOption('1')
  await expect(page.getByText('Mesa 2', { exact: true })).toBeVisible()
  await expect(page.getByText('Mesa 7', { exact: true })).toBeHidden()

  await page.getByRole('button', { name: 'Abrir detalle de Mesa 2, Consumo' }).click()
  const drawer = page.getByRole('dialog', { name: 'Mesa 2' })
  await expect(drawer).toBeVisible()
  await expect(drawer.getByText('$385', { exact: true })).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Cancelar' }).first()).toBeDisabled()

  await drawer.getByLabel('Motivo').fill('Pedido duplicado')
  await drawer.getByRole('button', { name: 'Cancelar' }).first().click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar platillo' }).click()
  await expect(drawer.getByText('Cancelado')).toBeVisible()
  await expect(drawer.getByText('Pedido duplicado')).toBeVisible()

  await drawer.getByLabel('Motivo').fill('Mesa abandonada')
  await drawer.getByRole('button', { name: 'Cerrar y liberar mesa' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cerrar mesa' }).click()
  await expect(drawer).toBeHidden()

  await page.getByRole('tab', { name: 'Configuración' }).click()
  await expect(page).toHaveURL(/\/admin\/mesas\?tab=configuracion$/)
  const configuration = page.getByRole('tabpanel', { name: 'Configuración' })
  await expect(configuration.getByRole('heading', { name: 'Mesas', exact: true })).toBeVisible()
  await expect(configuration.getByRole('heading', { name: 'Zonas', exact: true })).toBeVisible()
})
