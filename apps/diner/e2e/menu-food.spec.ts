import { test, expect, type Page } from '@playwright/test'
import { clearStores, joinAs } from './helpers'

test.beforeEach(async ({ page }) => {
  await clearStores(page)
})

async function openMenuAt(page: Page, time: string) {
  await page.clock.setFixedTime(new Date(`2026-11-05T${time}:00`))
  await joinAs(page, 'Menu')
  await expect(page.getByRole('tab', { name: 'Comida' })).toBeVisible()
}

const sections = (page: Page) => page.getByRole('group', { name: 'Secciones del menú' })

test('comida: 5 botones fijos y sin aviso de desayuno fuera de horario', async ({ page }) => {
  await openMenuAt(page, '18:00')

  await expect(sections(page).getByRole('button')).toHaveText(['Todo', 'Entradas', 'Fuertes', 'Postres', 'Niños'])
  await expect(page.getByText(/Son las \d{2}:\d{2}/)).toHaveCount(0)
  await expect(page.getByText('Recomendados de la casa')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Desayuno' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Sugerencias' })).toBeVisible()

  // Las sugerencias no repiten platillos.
  const suggestions = page.locator('#section-sugerencias').getByRole('button', { name: /^Agregar / })
  const names = await suggestions.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  expect(new Set(names).size).toBe(names.length)
})

test('comida: desayuno aparece en su horario, con su botón', async ({ page }) => {
  await openMenuAt(page, '09:00')
  await expect(page.getByRole('heading', { name: 'Desayuno' })).toBeVisible()
  await expect(sections(page).getByRole('button')).toHaveText(['Todo', 'Desayuno', 'Entradas', 'Fuertes', 'Postres', 'Niños'])

  await sections(page).getByRole('button', { name: 'Desayuno' }).click()
  await expect(page.locator('#section-desayuno')).toBeVisible()
  await expect(page.locator('#section-entradas')).toHaveCount(0)
})

test('comida: un botón filtra a su sección', async ({ page }) => {
  await openMenuAt(page, '18:00')

  await sections(page).getByRole('button', { name: 'Postres' }).click()
  await expect(page.locator('#section-postres')).toBeInViewport()
  await expect(sections(page).getByRole('button', { name: 'Postres' })).toHaveAttribute('aria-pressed', 'true')
  // Solo queda la sección elegida; sugerencias solo en "Todo".
  await expect(page.locator('#section-entradas')).toHaveCount(0)
  await expect(page.locator('#section-sugerencias')).toHaveCount(0)

  await sections(page).getByRole('button', { name: 'Todo' }).click()
  await expect(page.locator('#section-entradas')).toHaveCount(1)
  await expect(page.locator('#section-sugerencias')).toHaveCount(1)
})

test('comida: Comida/Bebidas sigue visible al hacer scroll', async ({ page }) => {
  await openMenuAt(page, '18:00')
  await page.locator('.menu-scroll').evaluate((el) => el.scrollTo({ top: 2000 }))
  await expect(page.getByRole('tab', { name: 'Comida' })).toBeInViewport()
  await expect(page.getByRole('tab', { name: 'Bebidas' })).toBeInViewport()
})
