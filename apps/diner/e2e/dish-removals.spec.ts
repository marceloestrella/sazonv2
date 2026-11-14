import { test, expect } from '@playwright/test'
import { clearStores, joinAs, openCart } from './helpers'

test.beforeEach(async ({ page }) => {
  await clearStores(page)
})

test('hoja del platillo: quitar ingredientes llega al pedido como "sin …"', async ({ page }) => {
  // El menú real aún no trae ingredientes para quitar; los agregamos a todos los platillos.
  await page.route('**/api/menu', async (route) => {
    const res = await route.fetch()
    const menu = await res.json()
    menu.dishes = menu.dishes.map((d: Record<string, unknown>) => ({ ...d, remove: ['Cebolla', 'Cilantro'] }))
    await route.fulfill({ response: res, json: menu })
  })
  await page.clock.setFixedTime(new Date('2026-11-05T18:00:00'))
  await joinAs(page, `Quita${Date.now() % 100000}`)

  const card = page.locator('[data-dish-id]:not([data-unavailable])').first()
  await card.getByRole('button').first().click()

  const sheet = page.getByRole('dialog', { name: 'Agregar platillo' })
  await expect(sheet.getByRole('heading', { name: '¿Quitar algo?' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Sin cebolla' }).click()
  await sheet.getByRole('button', { name: /agregar ·/i }).click()
  await expect(sheet).toBeHidden()

  await openCart(page)
  await expect(page.getByRole('dialog', { name: 'Tu pedido' }).getByText(/sin cebolla/)).toBeVisible()
})
