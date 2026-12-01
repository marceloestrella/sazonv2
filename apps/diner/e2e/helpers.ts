import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

export const TABLE_ID = '12'
export const table = (n: string) => `mesa-e2e-${n}`

/** Clear persisted Zustand stores so each test starts fresh */
export async function clearStores(page: Page) {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.removeItem('sazon_session_v1')
    localStorage.removeItem('sazon_cart_v1')
    localStorage.removeItem('sazon_rounds_v1')
  })
}

/**
 * Complete the QR → Welcome flow and land on /menu.
 *
 * Since guests are no longer removed from a table by the client (only the
 * runner does, at payment), tests reusing a short name at a table already
 * seated by an earlier test hit the "is this you?" confirmation. Each call
 * here represents a fresh, distinct diner, so it dismisses that prompt as
 * "no, somos personas distintas" when it appears.
 */
export async function joinAs(page: Page, name: string, tableId = table(TABLE_ID)) {
  // TableRedirect sets tableId and redirects to /welcome (no session)
  await page.goto(`/t/${tableId}`)
  await page.waitForURL('**/welcome')

  await page.getByPlaceholder('Tu nombre').fill(name)
  await page.getByText('Entrar a la mesa').click()

  const distinctPerson = page.getByText('No, somos personas distintas')
  if (await distinctPerson.isVisible({ timeout: 3000 }).catch(() => false)) {
    await distinctPerson.click()
  }

  await page.waitForURL('**/menu')
}

export async function waitForGuestSession(page: Page) {
  await page.waitForFunction(() => {
    const raw = window.localStorage.getItem('sazon_session_v1')
    if (!raw) return false
    try { return Boolean(JSON.parse(raw).state?.guestId) } catch { return false }
  })
}

export async function addDish(page: Page, index: number): Promise<string> {
  const card = page.locator('[data-dish-id]:not([data-unavailable])').nth(index)
  const name = (await card.innerText()).split('\n')[0].trim()
  await card.getByRole('button').first().click()
  const add = page.getByRole('button', { name: /agregar ·/i })
  await add.click()
  await expect(add).toBeHidden()
  return name
}
export const addFirstDish = (page: Page) => addDish(page, 0)
export const addSecondDish = (page: Page) => addDish(page, 1)

export async function addDishByName(page: Page, dishName: string) {
  const card = page.locator('[data-dish-id]:not([data-unavailable])').filter({ hasText: dishName }).first()
  await card.getByRole('button').first().click()
  const add = page.getByRole('button', { name: /agregar ·/i })
  await add.click()
  await expect(add).toBeHidden()
  return dishName
}

export async function openCart(page: Page) {
  await expect(page.getByText('Ver pedido')).toBeVisible({ timeout: 5000 })
  await page.getByText('Ver pedido').click()
  await expect(page.getByRole('dialog', { name: 'Tu pedido' })).toBeVisible()
}
// An empty cart shows no "Ver pedido" button on the menu.
export async function expectEmptyCart(page: Page) {
  await expect(page.getByRole('tab', { name: 'Comida' })).toBeVisible()
  await expect(page.getByText('Ver pedido')).toBeHidden()
}

export function cartItem(page: Page, dishName: string, guestName: string) {
  // The row no longer shows the diner's name; the cart key ends with `|<who>`.
  return page.locator(`[data-cart-key$="|${guestName}"]`).filter({ hasText: dishName })
}
export async function sendOrder(page: Page) {
  await page.getByRole('button', { name: /confirmar pedido/i }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' }).click()
  await expect(page.getByText(/enviando tu pedido/i)).toBeVisible()
  await expect(page.getByText(/enviando tu pedido/i)).toBeHidden({ timeout: 20_000 })
  await page.getByRole('status', { name: /tu pedido está en cocina/i }).click({ timeout: 20_000 })
  await page.waitForURL('**/mesa')
}
export async function goToTab(page: Page, name: 'Inicio' | 'Mesa' | 'Cuenta' | 'Asistencia') {
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name }).click()
}
export async function closeContexts(...contexts: BrowserContext[]) {
  await Promise.race([Promise.all(contexts.map((context) => context.close().catch(() => {}))), new Promise((resolve) => setTimeout(resolve, 2000))])
}

export async function seatGuests(browser: Browser, tableId: string, names: string[]) {
  const guests: { context: BrowserContext; page: Page; name: string }[] = []
  for (const name of names) {
    const context = await browser.newContext()
    const page = await context.newPage()
    guests.push({ context, page, name })
    await clearStores(page)
    await joinAs(page, name, tableId)
    await expect(page.getByRole('tab', { name: 'Comida' })).toBeVisible()
    await waitForGuestSession(page)
  }
  return guests
}
