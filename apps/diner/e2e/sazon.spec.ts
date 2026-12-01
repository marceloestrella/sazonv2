import { test, expect } from '@playwright/test'
import { addFirstDish, addSecondDish, cartItem, clearStores, closeContexts, goToTab, expectEmptyCart, joinAs, openCart, sendOrder, waitForGuestSession, table } from './helpers'

test.beforeEach(async ({ page }) => {
  await clearStores(page)
})

test('dish sheet closes with a long handle drag and stays open with a short one', async ({ page }) => {
  await joinAs(page, 'Ana')
  const card = page.locator('[data-dish-id]:not([data-unavailable])').first()
  await card.getByRole('button').first().click()
  const dialog = page.getByRole('dialog', { name: 'Agregar platillo' })
  await expect(dialog).toBeVisible()
  const handle = dialog.locator('[class*="grab"]')
  // Espera a que termine la animación de entrada para medir la pestañita en su lugar final.
  const settle = () => dialog.locator('[class*="sheet"]').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  await settle()
  const box = await handle.boundingBox()
  if (!box) throw new Error('Sheet grab area has no bounds')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 200, { steps: 8 })
  await page.mouse.up()
  await expect(dialog).toBeHidden()

  await card.getByRole('button').first().click()
  await expect(dialog).toBeVisible()
  await settle()
  const shortBox = await handle.boundingBox()
  if (!shortBox) throw new Error('Sheet grab area has no bounds')
  const shortX = shortBox.x + shortBox.width / 2
  const shortY = shortBox.y + shortBox.height / 2
  await page.mouse.move(shortX, shortY)
  await page.mouse.down()
  await page.mouse.move(shortX, shortY + 30, { steps: 3 })
  await page.mouse.up()
  await expect(dialog).toBeVisible()
})

async function openDishSheet(page: import('@playwright/test').Page) {
  await joinAs(page, 'Ana')
  await page.locator('[data-dish-id]:not([data-unavailable])').first().getByRole('button').first().click()
  const dialog = page.getByRole('dialog', { name: 'Agregar platillo' })
  await expect(dialog).toBeVisible()
  await dialog.locator('[class*="sheet"]').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  return dialog
}

test('dish sheet closes with a mouse drag from the body', async ({ page }) => {
  const dialog = await openDishSheet(page)
  const box = await dialog.getByRole('heading').first().boundingBox()
  if (!box) throw new Error('Dish heading has no bounds')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 200, { steps: 8 })
  await page.mouse.up()
  await expect(dialog).toBeHidden()
})

test('dish sheet does not close from a body drag when the body is scrolled', async ({ page }) => {
  const dialog = await openDishSheet(page)
  const body = dialog.locator('[class*="body"]').first()
  // Fuerza que el cuerpo tenga scroll con un espaciador alto.
  const scrollTop = await body.evaluate((el) => {
    const spacer = document.createElement('div')
    spacer.style.height = '2000px'
    el.appendChild(spacer)
    el.scrollTop = 40
    return el.scrollTop
  })
  expect(scrollTop).toBeGreaterThan(0)
  const box = await body.boundingBox()
  if (!box) throw new Error('Sheet body has no bounds')
  const x = box.x + box.width / 2
  const y = box.y + 80
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 200, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  await expect(dialog).toBeVisible()
  // El sheet no se movió: el gesto se dejó al contenido.
  expect(await dialog.locator('[class*="sheet"]').evaluate((el) => el.style.transform)).toBe('')
})

// ── 1. Happy path ─────────────────────────────────────────────────────────────
test('happy path: scan → join → menu → dish → cart → mesa', async ({ page }) => {
  await joinAs(page, 'Ana')

  // Menu loads — category tab visible
  await expect(page.getByRole('tab', { name: 'Comida' })).toBeVisible()

  // Tap first dish card to open detail and add it
  const dishName = await addFirstDish(page)

  // Toast confirms addition
  await expect(page.getByText(/agregado/i).first()).toBeVisible()

  // Cart bar appears — "Ver pedido" button
  await expect(page.getByText('Ver pedido')).toBeVisible()
  await openCart(page)

  // The order summary opens as a sheet over the menu
  await expect(page).toHaveURL(/\/menu/)

  // Send to kitchen
  await sendOrder(page)

  // Mesa shows the order, grouped under the diner, with its status
  await expect(page.getByText(dishName).first()).toBeVisible()
  await expect(page.getByText('Enviado a cocina').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Invitar a la mesa' })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name: 'Mesa' }).locator('i')).toHaveCount(0)
  await expect(page.getByLabel('Comensales').getByText(/Beto/).first()).toBeVisible()
})

// ── 2. Multi-round ─────────────────────────────────────────────────────────────
test('multi-round: can order a second round from mesa', async ({ page }) => {
  await joinAs(page, 'Beto')

  // First round
  const first = await addFirstDish(page)
  await openCart(page)
  await sendOrder(page)
  await expect(page.getByText(first).first()).toBeVisible()

  // Back to Inicio via the tab bar
  await goToTab(page, 'Inicio')
  await page.waitForURL('**/menu')

  // Second dish
  const second = await addSecondDish(page)
  await openCart(page)
  await sendOrder(page)

  // Both orders listed in Mesa
  await expect(page.getByText(first).first()).toBeVisible()
  await expect(page.getByText(second).first()).toBeVisible()
})

// ── 3. Mesero flow ────────────────────────────────────────────────────────────
test('mesero flow: call waiter from asistencia', async ({ page }) => {
  await joinAs(page, 'Caro')

  await goToTab(page, 'Asistencia')
  await page.waitForURL('**/asistencia')
  await page.getByRole('button', { name: 'Llamar al mesero', exact: true }).click()

  // Toast confirms
  await expect(page.getByText('Tu mesero va en camino').first()).toBeVisible()

  // The request is listed for the whole table, still pending
  await expect(page.getByText('Solicitudes de la mesa')).toBeVisible()
  await expect(page.getByText('Pendiente').first()).toBeVisible()
})

test('asistencia: wifi shows the configured password without calling the waiter', async ({ page }) => {
  await page.route('**/api/v1/diner/*/wifi', (route) => route.fulfill({ json: { ssid: 'Sazon-Invitados', password: 'tacos2026' } }))
  await joinAs(page, 'Wendy')

  await goToTab(page, 'Asistencia')
  await page.waitForURL('**/asistencia')
  await page.getByRole('button', { name: 'Wi‑Fi', exact: true }).click()

  const sheet = page.getByRole('dialog', { name: 'Wi‑Fi' })
  await expect(sheet.getByText('Sazon-Invitados')).toBeVisible()
  await expect(sheet.getByText('tacos2026')).toBeVisible()
  await expect(page.getByText('Tu mesero va en camino')).toHaveCount(0)
})

test('asistencia: wifi abierta muestra la red sin contraseña', async ({ page }) => {
  await page.route('**/api/v1/diner/*/wifi', (route) => route.fulfill({ json: { ssid: 'Sazon-Libre', password: '' } }))
  await joinAs(page, 'Olga')

  await goToTab(page, 'Asistencia')
  await page.waitForURL('**/asistencia')
  await page.getByRole('button', { name: 'Wi‑Fi', exact: true }).click()

  const sheet = page.getByRole('dialog', { name: 'Wi‑Fi' })
  await expect(sheet.getByText('Sazon-Libre')).toBeVisible()
  await expect(sheet.getByText('Red abierta, sin contraseña.')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Copiar contraseña' })).toHaveCount(0)
})

// ── 4. Bill flow ──────────────────────────────────────────────────────────────
test('bill flow: mesa → cuenta → pedir mi cuenta', async ({ page }) => {
  await joinAs(page, `Diana${Date.now().toString().slice(-4)}`)

  // Build and send a round
  await addFirstDish(page)
  await openCart(page)
  await sendOrder(page)

  await goToTab(page, 'Cuenta')
  await page.waitForURL('**/bill')
  await expect(page.getByRole('heading', { name: 'Cuenta', exact: true })).toBeVisible()

  // Scope toggle
  await page.getByRole('tab', { name: 'Solo lo mío' }).click()
  await page.getByRole('tab', { name: 'Toda la mesa' }).click()

  await page.getByRole('button', { name: /pedir mi cuenta/i }).click()
  await expect(page.getByRole('dialog', { name: 'Pedir cuenta' })).toBeVisible()
  await page.getByRole('button', { name: 'Enviar solicitud' }).click()
  await expect(page.getByRole('button', { name: /cambiar cobro/i })).toBeVisible()
  await expect(page.getByText(/tu mesero va en camino con la cuenta/i).first()).toBeVisible()
})

// ── 5. Session persistence ────────────────────────────────────────────────────
test('session persists on page reload', async ({ page }) => {
  await joinAs(page, 'Elena')
  await expect(page).toHaveURL(/\/menu/)

  await page.reload()
  // RequireSession allows through because myName is in localStorage
  await expect(page).toHaveURL(/\/menu/)
  await expect(page.getByRole('tab', { name: 'Comida' })).toBeVisible()
})

test('returning guest after a slow reconnect is recognized, not duplicated', async ({ page }) => {
  test.setTimeout(30_000)
  const tableId = table('20')
  const guestName = `Gaby${Date.now().toString().slice(-4)}`
  await joinAs(page, guestName, tableId)
  await expect(page).toHaveURL(/\/menu/)
  await waitForGuestSession(page)

  const menuUrl = page.url()
  const guestIdBefore = await page.evaluate(
    () => JSON.parse(localStorage.getItem('sazon_session_v1')!).state.guestId,
  )

  // Navigate away to truly tear down the SignalR connection (unlike a same-page
  // reload, this leaves no JS context to keep it alive) and stay away past the
  // server's 5s disconnect grace period.
  await page.goto('about:blank')
  await page.waitForTimeout(6000)
  await page.goto(menuUrl)

  await expect(page).toHaveURL(/\/menu/)
  await waitForGuestSession(page)

  const guestIdAfter = await page.evaluate(
    () => JSON.parse(localStorage.getItem('sazon_session_v1')!).state.guestId,
  )
  expect(guestIdAfter).toBe(guestIdBefore)

  const session = await page.request.get(`/api/v1/diner/${encodeURIComponent(tableId)}/session`).then((r) => r.json())
  const gabyEntries = session.guests.filter((g: { name: string }) => g.name === guestName)
  expect(gabyEntries).toHaveLength(1)
  expect(gabyEntries[0].id).toBe(guestIdBefore)
})

test('home always starts at scan even with an active session', async ({ page }) => {
  await joinAs(page, 'Elena')
  await expect(page).toHaveURL(/\/menu/)

  await page.goto('/')

  await expect(page).toHaveURL(/\/scan/)
  await expect(page.getByText('Escanear mesa')).toBeVisible()
})

test('protected routes redirect to scan without a session', async ({ page }) => {
  for (const route of ['/menu', '/cart', '/mesa', '/bill', '/asistencia']) {
    await clearStores(page)
    await page.goto(route)
    await expect(page).toHaveURL(/\/scan/)
    await expect(page.getByText('Escanear mesa')).toBeVisible()
  }
})

test('scanning a different table asks to join again', async ({ page }) => {
  await joinAs(page, 'Elena')
  await expect(page).toHaveURL(/\/menu/)

  await page.goto(`/t/${table('13')}`)

  await expect(page).toHaveURL(/\/welcome/)
  await expect(page.getByText(/Mesa 13 · escaneada/)).toBeVisible()
  await expect(page.getByPlaceholder('Tu nombre')).toBeVisible()
})

test('switching tables clears cart and previous rounds', async ({ page }) => {
  await joinAs(page, 'Elena', table('13'))
  await expect(page).toHaveURL(/\/menu/)

  const sentDish = await addFirstDish(page)
  await openCart(page)
  await sendOrder(page)
  await expect(page.getByText(sentDish).first()).toBeVisible()

  await goToTab(page, 'Inicio')
  await page.waitForURL('**/menu')
  await addSecondDish(page)
  await expect(page.getByText('Ver pedido')).toBeVisible()

  await page.goto(`/t/${table('14')}`)

  await expect(page).toHaveURL(/\/welcome/)
  await expect(page.getByText(/Mesa 14 · escaneada/)).toBeVisible()
  await page.getByPlaceholder('Tu nombre').fill(`Renata${Date.now().toString().slice(-4)}`)
  await page.getByText('Entrar a la mesa').click()
  await page.waitForURL('**/menu')

  await page.goto('/cart')
  await expect(page).toHaveURL(/\/menu/)
  await expect(page.getByText('Ver pedido')).toHaveCount(0)
  await page.goto('/mesa')
  await expect(page.getByText(sentDish)).not.toBeVisible()
})

// ── 6. Cart deduplication ─────────────────────────────────────────────────────
test('adding same dish twice shows qty 2, not two rows', async ({ page }) => {
  await joinAs(page, 'Felipe')

  // Add first dish twice via detail screen
  for (let i = 0; i < 2; i++) {
    await addFirstDish(page)
  }

  await openCart(page)

  // Only one cart row — sig() deduplicated it
  const cartRows = page.locator('[data-cart-key]')
  await expect(cartRows).toHaveCount(1)
  await cartRows.first().getByRole('button', { name: 'Reducir' }).click()
  await cartRows.first().getByRole('button', { name: 'Reducir' }).click()
  await expect(cartRows).toHaveCount(0)
})

// ── 7. Presence ───────────────────────────────────────────────────────────────
test('presence: existing guest sees a new guest join', async ({ browser }) => {
  const firstContext = await browser.newContext()
  const secondContext = await browser.newContext()
  const first = await firstContext.newPage()
  const second = await secondContext.newPage()

  try {
    await clearStores(first)
    await clearStores(second)

    await joinAs(first, 'Ana')
    await expect(first.getByRole('tab', { name: 'Comida' })).toBeVisible()
    await waitForGuestSession(first)

    await joinAs(second, 'Beto')
    await waitForGuestSession(second)

    await expect(first.getByText('Beto')).toBeVisible({ timeout: 5000 })
  } finally {
    await firstContext.close()
    await secondContext.close()
  }
})

test('cada comensal solo ve y envía sus propios artículos', async ({ browser }) => {
  test.setTimeout(60_000)
  const tableId = table('15')
  const anaName = `Ana${Date.now().toString().slice(-4)}`
  const betoName = `Beto${Date.now().toString().slice(-4)}`
  const firstContext = await browser.newContext()
  const secondContext = await browser.newContext()
  const first = await firstContext.newPage()
  const second = await secondContext.newPage()

  try {
    await clearStores(first)
    await clearStores(second)

    await joinAs(first, anaName, tableId)
    await expect(first.getByRole('tab', { name: 'Comida' })).toBeVisible()
    await waitForGuestSession(first)

    await joinAs(second, betoName, tableId)
    await expect(second.getByRole('tab', { name: 'Comida' })).toBeVisible()
    await waitForGuestSession(second)

    // Ana's pending item never reaches Beto's cart.
    const anaDish = await addFirstDish(first)
    await expectEmptyCart(second)

    const betoDish = await addSecondDish(second)
    await openCart(second)
    await expect(cartItem(second, betoDish, betoName)).toHaveCount(1)
    await expect(cartItem(second, anaDish, anaName)).toHaveCount(0)

    // Ana sends only her item; Beto's cart stays as it was.
    await openCart(first)
    await expect(cartItem(first, betoDish, betoName)).toHaveCount(0)
    await sendOrder(first)
    await expect(cartItem(second, betoDish, betoName)).toHaveCount(1)
  } finally {
    await closeContexts(firstContext, secondContext)
  }
})

test('Mesa muestra mis pedidos por defecto y filtra por comensal', async ({ browser }) => {
  test.setTimeout(60_000)
  const tableId = table('19')
  const anaName = `Ana${Date.now().toString().slice(-4)}`
  const betoName = `Beto${Date.now().toString().slice(-4)}`
  const firstContext = await browser.newContext()
  const secondContext = await browser.newContext()
  const first = await firstContext.newPage()
  const second = await secondContext.newPage()

  try {
    await clearStores(first)
    await clearStores(second)

    await joinAs(first, anaName, tableId)
    await expect(first.getByRole('tab', { name: 'Comida' })).toBeVisible()
    await waitForGuestSession(first)

    await joinAs(second, betoName, tableId)
    await expect(second.getByRole('tab', { name: 'Comida' })).toBeVisible()
    await waitForGuestSession(second)

    const dishName = await addFirstDish(first)
    await openCart(first)
    await sendOrder(first)

    await second.goto('/mesa')
    await second.waitForURL('**/mesa')
    await expect(second.getByLabel('Comensales').getByRole('button', { name: betoName })).toHaveAttribute('aria-pressed', 'true')
    await expect(second.locator(`section[aria-label="Pedidos de ${anaName}"]`)).toHaveCount(0)
    await second.getByLabel('Comensales').getByRole('button', { name: anaName }).click()

    await expect(second.locator(`section[aria-label="Pedidos de ${anaName}"]`)).toBeVisible({ timeout: 5000 })
    await expect(second.getByText(dishName).first()).toBeVisible({ timeout: 5000 })
  } finally {
    await closeContexts(firstContext, secondContext)
  }
})
