import { expect, test } from '@playwright/test'

test('cash collection without an active shift shows an operational state without requesting pending cash', async ({ page }) => {
  let pendingCashRequests = 0

  await page.addInitScript(() => {
    localStorage.setItem('sazon_admin_auth_v1', JSON.stringify({
      state: {
        token: 'admin-token',
        expiresAt: '2030-01-01T00:00:00.000Z',
        staff: {
          id: 1,
          username: 'admin',
          displayName: 'Administradora',
          role: 'admin',
          zoneId: null,
          permissions: { canCollectCash: true, canManageStaff: true, canCloseTill: true, canTakePayments: true },
          status: 'active',
        },
        activeShift: null,
        loginError: null,
      },
      version: 0,
    }))
  })

  await page.route('**/api/auth/me', (route) => route.fulfill({ json: {
    staff: {
      id: 1,
      username: 'admin',
      displayName: 'Administradora',
      role: 'admin',
      zoneId: null,
      permissions: { canCollectCash: true, canManageStaff: true, canCloseTill: true, canTakePayments: true },
      status: 'active',
    },
    activeShift: null,
  } }))
  await page.route('**/api/staff', (route) => route.fulfill({ json: [{
    id: 4,
    username: 'runner',
    displayName: 'Runner',
    role: 'runner',
    zoneId: null,
    permissions: { canCollectCash: false, canManageStaff: false, canCloseTill: false, canTakePayments: true },
    status: 'active',
  }] }))
  await page.route('**/api/admin/runners/*/pending-cash', (route) => {
    pendingCashRequests++
    return route.fulfill({ status: 404 })
  })

  await page.goto('/admin/recoleccion')

  await expect(page.getByText('No hay un turno activo; no se puede registrar una recolección.')).toBeVisible()
  await expect(page.getByRole('combobox')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Recolectar' })).toBeDisabled()
  expect(pendingCashRequests).toBe(0)
})
