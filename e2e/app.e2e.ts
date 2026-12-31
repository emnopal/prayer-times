import { readFile } from 'node:fs/promises'
import { expect, expectAccessible, expectNoOverflow, open, test } from './fixtures.ts'

test('first visit picks a city from the device time zone', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jakarta')
  const today = page.getByRole('region', { name: 'Today' })
  await expect(today.getByRole('listitem').locator('time')).toHaveText(['04:14', '05:35', '11:55', '15:21', '18:09', '19:25'])
})

test('tabs, the back button and direct links lead to each page', async ({ page }) => {
  await open(page)
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const name of ['Calendar', 'Qibla', 'Methods']) {
    await nav.getByRole('link', { name }).click()
    await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await expect(page).toHaveTitle(`${name}, Jakarta`)
  }
  await page.goBack()
  await expect(page).toHaveTitle('Qibla, Jakarta')
  await nav.getByRole('link', { name: 'Prayer times' }).click()
  await page.getByRole('link', { name: 'Change madhab or method' }).click()
  await expect(page).toHaveTitle('Methods, Jakarta')
})

test('the clock moves on: next prayer, Hijri date and day', async ({ page }) => {
  await open(page)
  const today = page.getByRole('region', { name: 'Today' })
  await expect(today).toContainText('Dhuhr in')
  await expect(today).toContainText('15 Rajab 1448 AH')
  await page.clock.setFixedTime('2026-12-24T11:08:00Z')
  await expect(today).toContainText('Maghrib in')
  await page.clock.setFixedTime('2026-12-24T11:10:00Z')
  await expect(today).toContainText('Isha in')
  await expect(today).toContainText('16 Rajab 1448 AH since Maghrib')
  await page.clock.setFixedTime('2026-12-24T17:00:01Z')
  await expect(today).toContainText('25 December 2026')
  await expect(today).toContainText('16 Rajab 1448 AH')
  await expect(today).not.toContainText('since Maghrib')
})

test('location and settings survive a reload', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Change location' }).click()
  // The search field is ready to type in.
  await page.keyboard.type('makkah')
  await expect(page.getByRole('option', { name: /^Makkah/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Makkah')

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'AMOLED' }).click()
  await page.getByRole('combobox', { name: 'Madhab' }).selectOption('hanbali')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Makkah')
  await expect(page.getByRole('region', { name: 'Today' })).toContainText('Hanbali')
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
})

test('the Device theme follows the device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await open(page)
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
})

test('the Sun theme changes colour as the sun moves, and survives a reload', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Sun', exact: true }).click()
  await page.keyboard.press('Escape')
  const colour = () => page.locator('html').evaluate((el) => getComputedStyle(el).backgroundColor)
  const day = await colour()
  await page.clock.setFixedTime('2026-12-24T11:03:00Z')
  await expect.poll(colour).not.toBe(day)
  const sunset = await colour()
  await page.clock.setFixedTime('2026-12-24T16:00:00Z')
  await expect.poll(colour).not.toBe(sunset)
  const night = await colour()
  expect(night).not.toBe(day)
  await page.reload()
  await expect.poll(colour).toBe(night)
})

test('works without a connection once it has loaded', async ({ page, context }) => {
  await open(page)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Change location' }).click()
  await page.getByRole('combobox', { name: /^City/ }).fill('london')
  await page.getByRole('option', { name: /^London.*United Kingdom/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('London')
  for (const name of ['Calendar', 'Qibla', 'Methods']) {
    await page.getByRole('link', { name, exact: true }).click()
    await expect(page.getByRole('region', { name, exact: true })).toBeVisible()
  }
})

for (const [width, height] of [[1280, 800], [390, 844]] as const)
  test(`only the methods table scrolls at ${width}px, under a fixed header and beside fixed names`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page, 'methods')
    const table = page.getByRole('region', { name: 'Times by method' })
    const header = table.getByRole('columnheader', { name: 'Method', exact: true })
    const last = table.getByRole('row').last()
    const name = last.getByRole('rowheader')
    await expect(header).toBeVisible()
    if (width > 1000) expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)

    const box = (await table.boundingBox())!
    const pageBefore = await page.evaluate(() => scrollY)
    await table.evaluate((el) => el.scrollTo(el.scrollWidth, el.scrollHeight))
    expect(await table.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    expect(await page.evaluate(() => scrollY)).toBe(pageBefore)
    for (const fixed of [header, name]) expect((await fixed.boundingBox())!.x).toBeCloseTo(box.x, 0)
    expect((await header.boundingBox())!.y).toBeCloseTo(box.y, 0)
    await expect(last.getByRole('button')).toBeVisible()
    // Tabbing back must not leave a button hidden under the header.
    const uses = table.getByRole('button', { name: /^Use / })
    await uses.last().focus()
    for (let i = await uses.count(); i > 1; i--) {
      await page.keyboard.press('Shift+Tab')
      const top = (await page.locator(':focus').boundingBox())!.y
      const head = (await header.boundingBox())!
      expect(top).toBeGreaterThanOrEqual(head.y + head.height - 1)
    }
  })

for (const [width, height] of [[1280, 800], [390, 844]] as const)
  test(`only the timetable scrolls at ${width}px, under a fixed header and beside fixed days`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page, 'calendar')
    await page.getByRole('button', { name: 'Timetable' }).click()
    const table = page.getByRole('region', { name: 'Monthly timetable' })
    const header = table.getByRole('columnheader', { name: 'Day', exact: true })
    await expect(header).toBeVisible()
    await expectAccessible(page)
    await expectNoOverflow(page)
    if (width > 1000) expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)

    const box = (await table.boundingBox())!
    await table.evaluate((el) => el.scrollTo(el.scrollWidth, el.scrollHeight))
    expect(await table.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    for (const fixed of [header, table.getByRole('rowheader').last()]) expect((await fixed.boundingBox())!.x).toBeCloseTo(box.x, 0)
    expect((await header.boundingBox())!.y).toBeCloseTo(box.y, 0)
  })

test('the timetable is exported for the month, calendar and clock on the screen', async ({ page }) => {
  await open(page, 'calendar', { hour12: true })
  await page.getByRole('button', { name: 'Timetable' }).click()
  const exported = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()])
    return { name: download.suggestedFilename(), lines: (await readFile(await download.path(), 'utf8')).split('\r\n') }
  }
  const december = await exported()
  expect(december.name).toBe('Prayer-times-Jakarta-December-2026.csv')
  // The mark at the start tells Excel that this is UTF-8.
  expect(december.lines[0]).toBe('\uFEFFDay,Gregorian,Hijri,Persian,Imsak,Fajr,Sunrise,Dhuhr,Asr,Maghrib,Isha,Daylight,Moon')
  // A header, 31 days and the end of the last line.
  expect(december.lines).toHaveLength(33)
  expect(december.lines[24]).toMatch(/^Thursday,24 December 2026,15 Rajab 1448 AH,3 Dey 1405 SH,4:04 AM,4:14 AM,5:35 AM,11:55 AM,3:21 PM,6:09 PM,7:25 PM,12 h 30 min,/)
  expect(december.lines[25]).toMatch(/^Jummah,25 December 2026,/)

  await page.getByRole('button', { name: 'Persian' }).click()
  await page.getByRole('button', { name: 'Next month' }).click()
  const bahman = await exported()
  expect(bahman.name).toBe('Prayer-times-Jakarta-Bahman-1405.csv')
  expect(bahman.lines[1]).toContain(',1 Bahman 1405 SH,')
})

test('settings changed in one tab show in the other', async ({ page, context }) => {
  await open(page)
  const other = await context.newPage()
  await other.goto('/#times')
  await other.getByRole('button', { name: 'Settings' }).click()
  await other.getByRole('button', { name: '6:30 PM' }).click()
  await expect(page.getByRole('region', { name: 'Today' }).getByRole('listitem').nth(4)).toContainText('6:09 PM')
})

test('your own coordinates give your own times', async ({ page }) => {
  await open(page, 'qibla')
  await page.getByRole('button', { name: 'Change location' }).click()
  await page.getByRole('button', { name: 'Enter coordinates' }).click()
  await page.getByLabel('Latitude').fill('-33.8688')
  await page.getByLabel('Longitude').fill('151.2093')
  await page.getByLabel('Name (optional)').fill('Home')
  await page.getByRole('button', { name: 'Use this location' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Home')
  await expect(page.getByRole('region', { name: 'Qibla' })).toContainText('277.5°')
})

test.describe('when the city list does not load', () => {
  test.use({ allowErrors: true })
  test('it says so, and Reload tries again', async ({ page }) => {
    await page.route('**/cities-*.js', (route) => route.abort())
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'The city list didn’t load' })).toBeVisible()
    await page.unroute('**/cities-*.js')
    await page.getByRole('button', { name: 'Reload' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jakarta')
  })
})

test.describe('when the other spellings do not load', () => {
  test.use({ allowErrors: true })
  test('the times and the search by name still work', async ({ page }) => {
    await page.route('**/spellings-*.js', (route) => route.abort())
    await open(page)
    await page.getByRole('button', { name: 'Change location' }).click()
    const search = page.getByRole('combobox', { name: /^City/ })
    await search.fill('djakarta')
    await expect(page.getByText('The search failed')).toBeVisible()
    await search.fill('makkah')
    await page.getByRole('option', { name: /^Makkah/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Makkah')
  })
})

test('the browser gives the current location, and a reload keeps it', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 51.5074, longitude: -0.1278 })
  await open(page)
  await page.getByRole('button', { name: 'Change location' }).click()
  await page.getByRole('button', { name: 'Use my current location' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My location')
  await expect(page.getByRole('region', { name: 'Today' })).toContainText('United Kingdom')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My location')
})

test('a short list of options has no empty space under the last one', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  const select = page.getByRole('combobox', { name: 'Hijri calendar' })
  await select.click()
  const last = select.getByRole('option').last()
  await expect(last).toBeVisible()
  // The list is a pseudo-element without a box to ask for, but its height is a computed style.
  const list = await select.evaluate((el) => parseFloat(getComputedStyle(el, '::picker(select)').height))
  const options = await select.getByRole('option').evaluateAll((all) => all.at(-1)!.getBoundingClientRect().bottom - all[0]!.getBoundingClientRect().top)
  expect(options).toBeGreaterThan(40)
  expect(list - options).toBeLessThan(24)
})
