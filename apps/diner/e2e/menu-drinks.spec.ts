import { test, expect, type Page } from '@playwright/test'
import { clearStores, joinAs } from './helpers'

test.beforeEach(async ({ page }) => { await clearStores(page) })

async function openMenu(page: Page) {
  await page.clock.setFixedTime(new Date('2026-11-05T18:00:00'))
  await joinAs(page, 'Bebidas')
  await page.getByRole('tab', { name: 'Bebidas' }).click()
}

const sections = (page: Page) => page.getByRole('group', { name: 'Secciones del menú' })

test('bebidas: filtros, seis populares y una sola etiqueta 18+', async ({ page }) => {
  await openMenu(page)
  await expect(sections(page).getByRole('button')).toHaveText(['Todo', 'Con alcohol', 'Sin alcohol'])
  await expect(page.getByText('Lo más pedido')).toBeVisible()
  await expect(page.locator('#section-lo_mas_pedido button')).toHaveCount(6)
  await expect(page.getByRole('button', { name: 'Bebidas infantiles · 6 sabores' })).toBeVisible()
  await expect(page.getByText(/18\+/)).toHaveCount(1)
  await expect(page.locator('[data-dish-id]').filter({ has: page.getByText(/Kids drink/i) })).toHaveCount(0)
})

test('bebidas: infantiles abre hoja con variantes seleccionables', async ({ page }) => {
  await openMenu(page)
  await page.getByRole('button', { name: /Bebidas infantiles · 6 sabores/ }).click()
  await expect(page.getByRole('dialog', { name: 'Bebidas infantiles' })).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('button', { name: / · \$/ })).toHaveCount(6)
})

test('bebidas: los filtros muestran solo su sección', async ({ page }) => {
  await openMenu(page)
  await sections(page).getByRole('button', { name: 'Con alcohol' }).click()
  await expect(page.locator('#section-con_alcohol')).toBeInViewport()
  await expect(page.locator('#section-sin_alcohol')).toHaveCount(0)
  await expect(page.locator('#section-lo_mas_pedido')).toHaveCount(0)
})
