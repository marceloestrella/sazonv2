import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { addDishByName, addFirstDish, addSecondDish, cartItem, closeContexts, expectEmptyCart, openCart, seatGuests, table } from './helpers'

type Round = { id: number; who: string; items: { name: string; who: string }[] }
async function fetchRounds(request: APIRequestContext, tableId: string): Promise<Round[]> {
  const response = await request.get(`/api/v1/diner/${encodeURIComponent(tableId)}/orders`)
  expect(response.ok()).toBeTruthy()
  return response.json()
}
async function newRoundsSince(request: APIRequestContext, tableId: string, baseline: Round[]) {
  const seen = new Set(baseline.map((round) => round.id))
  return (await fetchRounds(request, tableId)).filter((round) => !seen.has(round.id))
}
// Server carts live in memory; count only rows belonging to this test's guests.
function rowsOf(page: Page, guestNames: string[]) {
  return page.locator(guestNames.map((name) => `[data-cart-key$="|${name}"]`).join(', '))
}
// Unique per run and per worker: --repeat-each can run copies of a test in parallel on the same table.
const names = (...prefixes: string[]) => {
  const suffix = `${Date.now().toString().slice(-6)}${Math.random().toString(36).slice(2, 5)}`
  return prefixes.map((prefix) => `${prefix}${suffix}`)
}
async function checkCartRows(page: Page, guestNames: string[]) {
  await openCart(page)
  await expect(rowsOf(page, guestNames)).toHaveCount(1)
}

test('cuatro comensales agregan platillos simultáneamente sin filas duplicadas', async ({ browser }) => {
  const guests = await seatGuests(browser, table('9'), names('Ana', 'Beto', 'Caro', 'Dani'))
  try {
    const dishNames = await Promise.all(guests.map(({ page }) => addFirstDish(page)))
    await Promise.all(guests.map(({ page }) => checkCartRows(page, guests.map((guest) => guest.name))))
    for (const guest of guests) for (const [index, dish] of dishNames.entries()) await expect(cartItem(guest.page, dish, guests[index].name)).toHaveCount(guest === guests[index] ? 1 : 0)
  } finally { await closeContexts(...guests.map((guest) => guest.context)) }
})

test('cada comensal ve únicamente sus propias filas aunque el platillo coincida', async ({ browser }) => {
  const guests = await seatGuests(browser, table('10'), names('Ana', 'Beto', 'Caro'))
  try {
    const dish = await addFirstDish(guests[0].page)
    await Promise.all(guests.slice(1).map(({ page }) => addDishByName(page, dish)))
    await Promise.all(guests.map(async ({ page }) => {
      await openCart(page)
      await expect(rowsOf(page, guests.map((guest) => guest.name))).toHaveCount(1)
      for (const guest of guests) await expect(cartItem(page, dish, guest.name)).toHaveCount(guest.page === page ? 1 : 0)
    }))
  } finally { await closeContexts(...guests.map((guest) => guest.context)) }
})

test('tres clics rápidos actualizan la fila propia a cantidad tres', async ({ browser }) => {
  const guests = await seatGuests(browser, table('12'), names('Ana', 'Beto'))
  try {
    const card = guests[0].page.locator('[data-dish-id]:not([data-unavailable])').first()
    const dish = (await card.innerText()).split('\n')[0].trim()
    const button = card.getByRole('button').last()
    await Promise.all([button.click(), button.click(), button.click()])
    const page = guests[0].page
    await openCart(page)
    const row = cartItem(page, dish, guests[0].name)
    await expect(rowsOf(page, guests.map((guest) => guest.name))).toHaveCount(1)
    await expect(row).toHaveCount(1)
    await expect(row.getByRole('button', { name: 'Reducir' }).locator('xpath=following-sibling::*[1]')).toHaveText('3')
    await expectEmptyCart(guests[1].page)
  } finally { await closeContexts(...guests.map((guest) => guest.context)) }
})

test('confirmaciones casi simultáneas producen rondas privadas independientes', async ({ browser, request }) => {
  const guests = await seatGuests(browser, table('13'), names('Ana', 'Beto'))
  try {
    const baseline = await fetchRounds(request, table('13'))
    const anaDish = await addFirstDish(guests[0].page)
    const betoDish = await addSecondDish(guests[1].page)
    await Promise.all(guests.map(({ page }) => openCart(page)))
    await Promise.all(guests.map(async ({ page }) => {
      await page.getByRole('button', { name: /confirmar pedido/i }).click()
      await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' }).click()
    }))
    await guests[0].page.waitForTimeout(12_000)
    const rounds = await newRoundsSince(request, table('13'), baseline)
    expect(rounds).toHaveLength(2)
    expect(rounds.every((round) => round.items.every((item) => item.who === round.who))).toBeTruthy()
    for (const [dish, guest] of [[anaDish, guests[0].name], [betoDish, guests[1].name]]) expect(rounds.find((round) => round.who === guest)?.items.some((item) => item.name === dish)).toBeTruthy()
    for (const { page } of guests) await expect(rowsOf(page, guests.map((guest) => guest.name))).toHaveCount(0)
    // Each diner's own view is private, but Mesa can show what everyone sent.
    for (const { page } of guests) {
      await page.goto('/mesa')
      await page.getByLabel('Comensales').getByRole('button', { name: 'Todos' }).click()
      for (const [dish, guest] of [[anaDish, guests[0].name], [betoDish, guests[1].name]]) {
        await expect(page.locator(`section[aria-label="Pedidos de ${guest}"]`).getByText(dish)).toBeVisible()
      }
    }
  } finally { await closeContexts(...guests.map((guest) => guest.context)) }
})

test('un agregado durante el envío queda en el carrito y no entra en la ronda', async ({ browser, request }) => {
  const guests = await seatGuests(browser, table('14'), names('Ana', 'Beto'))
  try {
    const baseline = await fetchRounds(request, table('14'))
    const anaDish = await addFirstDish(guests[0].page)
    await openCart(guests[0].page)
    await guests[0].page.getByRole('button', { name: /confirmar pedido/i }).click()
    await guests[0].page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' }).click()
    const betoDish = await addSecondDish(guests[1].page)
    await guests[0].page.waitForTimeout(12_000)
    const rounds = await newRoundsSince(request, table('14'), baseline)
    expect(rounds).toHaveLength(1)
    expect(rounds[0].items.filter((item) => item.name === anaDish && item.who === guests[0].name)).toHaveLength(1)
    expect(rounds[0].items.some((item) => item.who === guests[1].name)).toBeFalsy()
    await expectEmptyCart(guests[0].page)
    await openCart(guests[1].page)
    await expect(cartItem(guests[1].page, betoDish, guests[1].name)).toHaveCount(1)
    await expect(rowsOf(guests[1].page, guests.map((guest) => guest.name))).toHaveCount(1)
  } finally { await closeContexts(...guests.map((guest) => guest.context)) }
})

test('una doble confirmación rápida crea una sola ronda', async ({ browser, request }) => {
  const [guest] = await seatGuests(browser, table('15'), names('Eva'))
  try {
    const baseline = await fetchRounds(request, table('15'))
    await addFirstDish(guest.page)
    await openCart(guest.page)
    await guest.page.getByRole('button', { name: /confirmar pedido/i }).click()
    const confirm = guest.page.getByRole('alertdialog').getByRole('button', { name: 'Sí, enviar' })
    await confirm.click()
    await confirm.click({ timeout: 1000 }).catch(() => {})
    await guest.page.waitForTimeout(12_000)
    expect(await newRoundsSince(request, table('15'), baseline)).toHaveLength(1)
    await expect(rowsOf(guest.page, [guest.name])).toHaveCount(0)
  } finally { await closeContexts(guest.context) }
})

test('comensal tardío y recarga conservan la lista y carrito sin duplicados', async ({ browser }) => {
  const firstPair = await seatGuests(browser, table('19'), names('Ana', 'Beto'))
  let late: Awaited<ReturnType<typeof seatGuests>> = []
  try {
    const dish = await addFirstDish(firstPair[0].page)
    await openCart(firstPair[0].page)
    await expect(rowsOf(firstPair[0].page, firstPair.map((guest) => guest.name))).toHaveCount(1)
    late = await seatGuests(browser, table('19'), names('Caro'))
    await firstPair[1].page.reload()
    await expect(firstPair[1].page.getByRole('tab', { name: 'Comida' })).toBeVisible()
    for (const { page } of [...firstPair, ...late]) {
      await page.goto('/mesa')
      for (const guest of [...firstPair, ...late]) await expect(page.locator('[aria-label="Comensales"]').getByText(guest.name)).toHaveCount(1)
      await page.goto('/menu')
      if (page !== firstPair[0].page) { await expectEmptyCart(page); continue }
      await openCart(page)
      await expect(cartItem(page, dish, firstPair[0].name)).toHaveCount(1)
    }
  } finally { await closeContexts(...firstPair.concat(late).map((guest) => guest.context)) }
})
