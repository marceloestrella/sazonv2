import type { Page } from '@playwright/test'

export const TABLE_ID = '12'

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
export async function joinAs(page: Page, name: string, tableId = TABLE_ID) {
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
