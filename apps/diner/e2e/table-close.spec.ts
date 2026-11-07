import { test, expect } from '@playwright/test'

for (const scenario of ['table closed', 'restored expired session']) {
  test(`${scenario}: clears diner identity and returns to scan`, async ({ page }) => {
    let closed = scenario === 'restored expired session'
    let joins = 0
    await page.addInitScript(() => {
      if (localStorage.getItem('sazon_session_v1')) return
      localStorage.setItem('sazon_session_v1', JSON.stringify({
        state: { tableId: '12', tableNumber: '12', myName: 'Ana', guestId: 123 }, version: 0,
      }))
    })
    await page.route('**/api/menu', (route) => route.fulfill({ json: {
      dishes: [], categories: [{ id: 'tacos', label: 'Tacos' }], featured: [],
    } }))
    await page.route('**/api/tables/12/session', (route) => route.fulfill({ json: {
      tableId: 12, guests: closed ? [] : [{ id: 123, name: 'Ana', color: '#aaa' }],
    } }))
    await page.route('**/api/tables/12/orders', (route) => route.fulfill({ json: [] }))
    await page.route('**/api/tables/12/order-tracking', (route) => route.fulfill({ json: [] }))
    await page.route('**/api/tables/12/join', (route) => {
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
