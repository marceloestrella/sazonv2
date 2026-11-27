import { test, expect } from '@playwright/test'
import { table } from './helpers'

for (const scenario of ['table closed', 'restored expired session']) {
  test(`${scenario}: clears diner identity and returns to scan`, async ({ page }) => {
    let closed = scenario === 'restored expired session'
    let joins = 0
    await page.addInitScript(() => {
      if (localStorage.getItem('sazon_session_v1')) return
      localStorage.setItem('sazon_session_v1', JSON.stringify({
        state: { tableId: 'mesa-e2e-12', tableNumber: '12', myName: 'Ana', guestId: 123 }, version: 0,
      }))
    })
    const token = table('12')
    await page.route(`**/api/v1/diner/${token}/menu`, (route) => route.fulfill({ json: {
      dishes: [], categories: [{ id: 'tacos', label: 'Tacos' }], featured: [],
    } }))
    await page.route(`**/api/v1/diner/${token}/session`, (route) => route.fulfill({ json: {
      tableId: token, guests: closed ? [] : [{ id: 123, name: 'Ana', color: '#aaa' }], paidGuestNames: [], wholeTablePaid: false,
    } }))
    await page.route(`**/api/v1/diner/${token}/orders`, (route) => route.fulfill({ json: [] }))
    await page.route(`**/api/v1/diner/${token}/order-tracking`, (route) => route.fulfill({ json: [] }))
    await page.route(`**/api/v1/diner/${token}/join`, (route) => {
      joins++
      return closed ? route.fulfill({ status: 410 }) : route.fulfill({ json: { guestId: 123, created: false } })
    })
    await page.goto('/menu')
    if (!closed) {
      await expect(page.getByRole('tab', { name: 'Comida' })).toBeVisible()
      closed = true
    }
    await expect(page).toHaveURL(/\/scan$/)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('sazon_session_v1')!).state))
      .toMatchObject({ tableId: '', myName: '', guestId: null })
    const joinsAfterClosing = joins
    await page.reload()
    await expect(page).toHaveURL(/\/scan$/)
    expect(joins).toBe(joinsAfterClosing)
  })
}
