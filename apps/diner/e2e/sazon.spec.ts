import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import { clearStores, joinAs } from './helpers'

test.beforeEach(async ({ page }) => {
  await clearStores(page)
})

// Helper: add the n-th AVAILABLE dish from the quick sheet (handles required-mod
// dishes). Availability depends on the time of day, so tests never hardcode a dish.
async function addDish(page: Page, index: number): Promise<string> {
  const card = page.locator('[data-dish-id]:not([data-unavailable])').nth(index)
  const name = (await card.innerText()).split('\n')[0].trim()
  await card.getByRole('button').first().click()
  // BigButton text is "Agregar · $X" — the "·" distinguishes it from menu quick-add buttons
  const add = page.getByRole('button', { name: /agregar ·/i })
  await add.click()
  await expect(add).toBeHidden()
  return name
}

const addFirstDish = (page: Page) => addDish(page, 0)
const addSecondDish = (page: Page) => addDish(page, 1)

// Confirm the order: 8 s cancellation window, then the status banner takes us to Mesa.
async function sendOrder(page: Page) {
  await page.getByRole('button', { name: /confirmar pedido/i }).click()
  await expect(page.getByText(/enviando tu pedido/i)).toBeVisible()
  await expect(page.getByText(/enviando tu pedido/i)).toBeHidden({ timeout: 20_000 })
  await page.getByRole('status', { name: /tu pedido está en cocina/i }).click({ timeout: 20_000 })
  await page.waitForURL('**/mesa')
}

async function goToTab(page: Page, name: 'Inicio' | 'Mesa' | 'Cuenta' | 'Asistencia') {
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name }).click()
}

async function closeContexts(...contexts: BrowserContext[]) {
  await Promise.race([
    Promise.all(contexts.map((context) => context.close().catch(() => {}))),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ])
}

async function openCart(page: Page) {
  await expect(page.getByText('Ver pedido')).toBeVisible({ timeout: 5000 })
  await page.getByText('Ver pedido').click()
  await expect(page.getByRole('dialog', { name: 'Tu pedido' })).toBeVisible()
}

function cartItem(page: Page, dishName: string, guestName: string) {
  return page
    .locator('[data-cart-key]')
    .filter({ hasText: dishName })
    .filter({ hasText: guestName })
}

async function waitForGuestSession(page: Page) {
  await page.waitForFunction(() => {
    const raw = window.localStorage.getItem('sazon_session_v1')
    if (!raw) return false
    try {
      return Boolean(JSON.parse(raw).state?.guestId)
    } catch {
      return false
    }
  })
}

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
  const tableId = '20'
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

  const session = await page.request.get(`/api/tables/${tableId}/session`).then((r) => r.json())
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

  await page.goto('/t/13')

  await expect(page).toHaveURL(/\/welcome/)
  await expect(page.getByText(/Mesa 13 · escaneada/)).toBeVisible()
  await expect(page.getByPlaceholder('Tu nombre')).toBeVisible()
})

test('switching tables clears cart and previous rounds', async ({ page }) => {
  await joinAs(page, 'Elena', '13')
  await expect(page).toHaveURL(/\/menu/)

  const sentDish = await addFirstDish(page)
  await openCart(page)
  await sendOrder(page)
  await expect(page.getByText(sentDish).first()).toBeVisible()

  await goToTab(page, 'Inicio')
  await page.waitForURL('**/menu')
  await addSecondDish(page)
  await expect(page.getByText('Ver pedido')).toBeVisible()

  await page.goto('/t/14')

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

test('shared cart: other guests see items added by someone at the table', async ({ browser }) => {
  test.setTimeout(60_000)
  const tableId = '15'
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

    await openCart(second)

    const sharedItem = cartItem(second, dishName, anaName)
    await expect(sharedItem).toBeVisible()

    await sharedItem.getByRole('button', { name: 'Reducir' }).click()
    await expect(sharedItem).not.toBeVisible()
  } finally {
    await closeContexts(firstContext, secondContext)
  }
})

test('shared cart: late-joining guests receive the existing cart snapshot', async ({ browser }) => {
  test.setTimeout(60_000)
  const tableId = '16'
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

    const dishName = await addFirstDish(first)

    await joinAs(second, betoName, tableId)
    await expect(second.getByRole('tab', { name: 'Comida' })).toBeVisible()
    await waitForGuestSession(second)

    await openCart(second)
    const sharedItem = cartItem(second, dishName, anaName)
    await expect(sharedItem).toBeVisible()

    await sharedItem.getByRole('button', { name: 'Reducir' }).click()
    await expect(sharedItem).not.toBeVisible()
  } finally {
    await closeContexts(firstContext, secondContext)
  }
})

test('shared cart: removing an item clears it for other guests', async ({ browser }) => {
  test.setTimeout(60_000)
  const tableId = '17'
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

    await openCart(second)
    const sharedItem = cartItem(second, dishName, anaName)
    await expect(sharedItem).toBeVisible()

    await sharedItem.getByRole('button', { name: 'Reducir' }).click()

    await expect(sharedItem).not.toBeVisible()
    await expect(first.getByText('Ver pedido')).not.toBeVisible({ timeout: 5000 })
  } finally {
    await closeContexts(firstContext, secondContext)
  }
})

test('shared cart: sending an order clears the cart for all guests', async ({ browser }) => {
  test.setTimeout(60_000)
  const tableId = '18'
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

    await openCart(second)
    await expect(cartItem(second, dishName, anaName)).toBeVisible()

    await openCart(first)
    await sendOrder(first)
    await expect(first.getByText(dishName).first()).toBeVisible()

    await expect(second.getByText('Aún no agregas nada')).toBeVisible({ timeout: 5000 })
    await second.goto('/mesa')
    await expect(second.getByText(anaName).first()).toBeVisible({ timeout: 5000 })
    await expect(second.getByText(dishName).first()).toBeVisible({ timeout: 5000 })
  } finally {
    await closeContexts(firstContext, secondContext)
  }
})

test('shared rounds: other guests see an order sent to the kitchen', async ({ browser }) => {
  test.setTimeout(60_000)
  const tableId = '19'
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

    await expect(second.getByText(anaName).first()).toBeVisible({ timeout: 5000 })
    await expect(second.getByText(dishName).first()).toBeVisible({ timeout: 5000 })
  } finally {
    await closeContexts(firstContext, secondContext)
  }
})
