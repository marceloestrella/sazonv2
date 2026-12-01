import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import { clearStores, joinAs, table } from './helpers'

test.beforeEach(async ({ page }) => {
  await clearStores(page)
})

async function orderFirstDish(page: Page) {
  const card = page.locator('[data-dish-id]:not([data-unavailable])').first()
  await card.getByRole('button').first().click()
  const add = page.getByRole('button', { name: /agregar ·/i })
  await add.click()
  await expect(add).toBeHidden()
  await page.getByText('Ver pedido').click()
  await page.getByRole('button', { name: /confirmar pedido/i }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' }).click()
  await expect(page.getByText(/enviando tu pedido/i)).toBeVisible()
  await expect(page.getByText(/enviando tu pedido/i)).toBeHidden({ timeout: 20_000 })
  await page.getByRole('status', { name: /tu pedido está en cocina/i }).click({ timeout: 20_000 })
  await page.waitForURL('**/mesa')
}

async function goToBill(page: Page) {
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Cuenta' }).click()
  await page.waitForURL('**/bill')
}

async function closeContexts(...contexts: BrowserContext[]) {
  await Promise.race([
    Promise.all(contexts.map((context) => context.close().catch(() => {}))),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ])
}

const suffix = () => Date.now().toString().slice(-4)

test('cuenta: sin dividir, sin campana ni salir; toggle de 3 opciones', async ({ page }) => {
  await joinAs(page, `Toggle${suffix()}`)
  await orderFirstDish(page)
  await goToBill(page)

  await expect(page.getByRole('tab')).toHaveText(['Toda la mesa', 'Solo lo mío', 'Elegir'])
  await expect(page.getByText('Dividir la cuenta')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Llamar al mesero' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Salir de la mesa' })).toHaveCount(0)

  // Yo siempre voy marcado y bloqueado.
  const me = page.getByRole('checkbox', { name: /\(tú\)/ })
  await expect(me).toBeChecked()
  await expect(me).toBeDisabled()

  await page.getByRole('tab', { name: 'Solo lo mío' }).click()
  await expect(page.getByTestId('bill-selection')).toHaveText('Tu cuenta: tú')
})

test('cuenta: método y propina en la hoja y "Cambiar cobro" los recuerda', async ({ page }) => {
  await joinAs(page, `Pago${suffix()}`)
  await orderFirstDish(page)
  await goToBill(page)

  await page.getByRole('tab', { name: 'Solo lo mío' }).click()
  const totalText = await page.getByTestId('bill-total').innerText()
  const subtotal = Number(totalText.replace(/[^\d.,]/g, '').replace(/,/g, ''))

  await page.getByRole('button', { name: /pedir mi cuenta/i }).click()
  const sheet = page.getByRole('dialog', { name: 'Pedir cuenta' })
  await expect(sheet).toBeVisible()
  // La hoja ya no elige cuentas: solo método y propina.
  await expect(sheet.getByRole('checkbox')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Tarjeta' }).click()
  await sheet.getByRole('button', { name: '15%' }).click()

  // Misma regla que la app: propina redondeada a centavos, centavos solo si hay.
  const subtotalCents = Math.round(subtotal * 100)
  const expectedTotalCents = subtotalCents + Math.round(subtotalCents * 0.15)
  const formattedTotal = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: expectedTotalCents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(expectedTotalCents / 100)
  await expect(page.getByTestId('pay-request-total')).toHaveText(formattedTotal)
  await sheet.getByRole('button', { name: 'Enviar solicitud' }).click()

  await expect(sheet).toBeHidden()
  await expect(page.getByText(/cuenta solicitada/i).first()).toBeVisible()
  await expect(page.getByRole('status', { name: /tu mesero va en camino con la cuenta/i })).toBeVisible()
  await page.getByRole('button', { name: /cambiar cobro/i }).click()
  await expect(sheet.getByRole('button', { name: 'Tarjeta' })).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.getByRole('button', { name: '15%' })).toHaveAttribute('aria-pressed', 'true')
})

test('cuenta: al cubrir a otro comensal, a él le aparece "X pagó tu cuenta"', async ({ browser }) => {
  test.setTimeout(90_000)
  const tableId = table('9')
  const ana = `Ana${suffix()}`
  const beto = `Beto${suffix()}`
  const anaContext = await browser.newContext()
  const betoContext = await browser.newContext()
  const anaPage = await anaContext.newPage()
  const betoPage = await betoContext.newPage()

  try {
    await clearStores(anaPage)
    await clearStores(betoPage)
    await joinAs(anaPage, ana, tableId)
    await orderFirstDish(anaPage)
    await joinAs(betoPage, beto, tableId)
    await orderFirstDish(betoPage)

    await goToBill(anaPage)
    await expect(anaPage.getByRole('region', { name: `Cuenta de ${beto}` })).toBeVisible()
    // "Solo lo mío" oculta las cuentas de los demás.
    await anaPage.getByRole('tab', { name: 'Solo lo mío' }).click()
    await expect(anaPage.getByRole('region', { name: `Cuenta de ${beto}` })).toHaveCount(0)
    await expect(anaPage.getByRole('region', { name: `Cuenta de ${ana}` })).toBeVisible()
    // Desde "Solo lo mío", "Elegir" arranca sin nadie más marcado.
    await anaPage.getByRole('tab', { name: 'Elegir' }).click()
    await anaPage.getByRole('checkbox', { name: `Cubrir cuenta de ${beto}` }).check()
    await expect(anaPage.getByRole('tab', { name: 'Elegir' })).toHaveAttribute('aria-selected', 'true')
    await expect(anaPage.getByTestId('bill-selection')).toHaveText(`Tu cuenta: tú + ${beto}`)
    await anaPage.getByRole('button', { name: /pedir mi cuenta/i }).click()
    await anaPage.getByRole('dialog', { name: 'Pedir cuenta' }).getByRole('button', { name: 'Enviar solicitud' }).click()
    await expect(anaPage.getByText(/cuenta solicitada/i).first()).toBeVisible()

    await goToBill(betoPage)
    await expect(betoPage.getByRole('status').filter({ hasText: `${ana} pagó tu cuenta` })).toBeVisible({ timeout: 10_000 })
    await expect(betoPage.getByRole('button', { name: `${ana} pagó tu cuenta` })).toBeDisabled()
  } finally {
    await closeContexts(anaContext, betoContext)
  }
})

test('cuenta: no se puede marcar a quien ya pidió su cuenta', async ({ browser }) => {
  test.setTimeout(90_000)
  const tableId = table('10')
  const ana = `Ana${suffix()}`
  const beto = `Beto${suffix()}`
  const anaContext = await browser.newContext()
  const betoContext = await browser.newContext()
  const anaPage = await anaContext.newPage()
  const betoPage = await betoContext.newPage()

  try {
    await clearStores(anaPage)
    await clearStores(betoPage)
    await joinAs(anaPage, ana, tableId)
    await orderFirstDish(anaPage)
    await joinAs(betoPage, beto, tableId)
    await orderFirstDish(betoPage)

    await goToBill(betoPage)
    await betoPage.getByRole('tab', { name: 'Solo lo mío' }).click()
    await betoPage.getByRole('button', { name: /pedir mi cuenta/i }).click()
    await betoPage.getByRole('dialog', { name: 'Pedir cuenta' }).getByRole('button', { name: 'Enviar solicitud' }).click()
    await expect(betoPage.getByText(/cuenta solicitada/i).first()).toBeVisible()

    await goToBill(anaPage)
    const betoCard = anaPage.getByRole('region', { name: `Cuenta de ${beto}` })
    await expect(betoCard.getByText('ya pidió su cuenta')).toBeVisible({ timeout: 10_000 })
    await expect(betoCard.getByRole('checkbox')).toBeDisabled()
    await expect(anaPage.getByTestId('bill-selection')).not.toContainText(beto)
  } finally {
    await closeContexts(anaContext, betoContext)
  }
})
