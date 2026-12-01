import { test, expect, type Page } from '@playwright/test'
import { clearStores, joinAs } from './helpers'

test.beforeEach(async ({ page }) => {
  await clearStores(page)
})

async function addFirstDish(page: Page): Promise<string> {
  const card = page.locator('[data-dish-id]:not([data-unavailable])').first()
  const name = (await card.innerText()).split('\n')[0].trim()
  await card.getByRole('button').first().click()
  const add = page.getByRole('button', { name: /agregar ·/i })
  await add.click()
  await expect(add).toBeHidden()
  return name
}

const orderSheet = (page: Page) => page.getByRole('dialog', { name: 'Tu pedido' })

test('ver pedido abre la hoja sobre el menú y "Agregar algo más" la cierra', async ({ page }) => {
  await joinAs(page, `Hoja${Date.now().toString().slice(-4)}`)
  const dish = await addFirstDish(page)

  await page.getByText('Ver pedido').click()
  await expect(orderSheet(page)).toBeVisible()
  await expect(page).toHaveURL(/\/menu/)
  await expect(orderSheet(page).getByText(dish).first()).toBeVisible()
  await expect(orderSheet(page).getByText('Subtotal')).toBeVisible()

  await orderSheet(page).getByRole('button', { name: 'Agregar algo más' }).click()
  await expect(orderSheet(page)).toBeHidden()
})

test('cancelar el envío devuelve el pedido a la hoja sin mandarlo a cocina', async ({ page }) => {
  await joinAs(page, `Cancela${Date.now().toString().slice(-4)}`)
  const dish = await addFirstDish(page)

  await page.getByText('Ver pedido').click()
  await orderSheet(page).getByRole('button', { name: /confirmar pedido/i }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' }).click()
  await expect(orderSheet(page)).toBeHidden()

  const sending = page.getByRole('status').filter({ hasText: /enviando tu pedido a cocina/i })
  await expect(sending).toBeVisible()
  await sending.getByRole('button', { name: 'Cancelar' }).click()

  await expect(sending).toBeHidden()
  await expect(orderSheet(page)).toBeVisible()
  await expect(orderSheet(page).getByText(dish).first()).toBeVisible()
  await expect(page.getByRole('status', { name: /tu pedido está en cocina/i })).toHaveCount(0)
})

test('seguir ordenando cierra la confirmación y conserva el pedido en la hoja', async ({ page }) => {
  await joinAs(page, `Edita${Date.now().toString().slice(-4)}`)
  const dish = await addFirstDish(page)

  await page.getByText('Ver pedido').click()
  await orderSheet(page).getByRole('button', { name: /confirmar pedido/i }).click()
  const confirmation = page.getByRole('alertdialog')
  await expect(confirmation).toBeVisible()
  await confirmation.getByRole('button', { name: 'Seguir ordenando' }).click()

  await expect(confirmation).toBeHidden()
  await expect(orderSheet(page)).toBeVisible()
  await expect(orderSheet(page).getByText(dish).first()).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: /enviando tu pedido a cocina/i })).toHaveCount(0)
})

test('Escape cierra la hoja y no conserva la confirmación al volver a abrirla', async ({ page }) => {
  await joinAs(page, `Escape${Date.now().toString().slice(-4)}`)
  await addFirstDish(page)

  await page.getByText('Ver pedido').click()
  await orderSheet(page).getByRole('button', { name: /confirmar pedido/i }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Escape')

  await expect(orderSheet(page)).toBeHidden()
  await page.getByText('Ver pedido').click()
  await expect(orderSheet(page)).toBeVisible()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
})

test('al terminar la cuenta regresiva aparece el banner de estado y abre Mesa', async ({ page }) => {
  await joinAs(page, `Envia${Date.now().toString().slice(-4)}`)
  const dish = await addFirstDish(page)

  await page.getByText('Ver pedido').click()
  await orderSheet(page).getByRole('button', { name: /confirmar pedido/i }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' }).click()

  const status = page.getByRole('status', { name: /tu pedido está en cocina/i })
  await expect(status).toBeVisible({ timeout: 15_000 })
  await expect(status).toContainText(/Pedido #\d+ · \d+ platillos? · aprox\. 15 min/)

  // Visible en otras pestañas mientras el pedido siga activo.
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Cuenta' }).click()
  await expect(status).toBeVisible()

  await status.click()
  await page.waitForURL('**/mesa')
  await expect(page.getByText(dish).first()).toBeVisible()
})

test('"Enviar ahora" manda el pedido sin esperar la cuenta regresiva', async ({ page }) => {
  await joinAs(page, `Ahora${Date.now().toString().slice(-4)}`)
  await addFirstDish(page)

  await page.getByText('Ver pedido').click()
  await orderSheet(page).getByRole('button', { name: /confirmar pedido/i }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' }).click()

  await page.getByRole('button', { name: 'Enviar ahora' }).click()
  await expect(page.getByRole('status', { name: /tu pedido está en cocina/i })).toBeVisible({ timeout: 4_000 })
})
