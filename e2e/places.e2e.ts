import { expect, expectNoOverflow, open, test } from './fixtures.ts'

const place = (name: string) => ({ useCustomPlace: true, customPlace: { name, lat: -6.2, lon: 106.8, elevation: 5, zone: 'Asia/Jakarta' } })
/** Short, many words, one long word, a long region, and the longest that the form accepts. */
const PLACES = {
  Jakarta: {},
  'Setor Complementar de Indústria e Abastecimento': { cityId: 12432990 },
  Narasimhanaickenpalayam: { cityId: 11203608 },
  'Sangre Grande': { cityId: 3573732 },
  ['W'.repeat(60)]: place('W'.repeat(60)),
}

for (const width of [320, 390, 768, 1024, 1280])
  test(`the buttons and the menu stay in place at ${width}px, whatever the name of the city`, async ({ browser, baseURL }) => {
    const seen = await Promise.all(Object.entries(PLACES).map(async ([name, settings]) => {
      // A phone lets a page that is too wide zoom out, which would hide the fault.
      const page = await browser.newPage({ baseURL, viewport: { width, height: 740 }, timezoneId: 'Asia/Jakarta' })
      await page.clock.setFixedTime('2026-12-24T03:00:00Z')
      await open(page, 'times', settings)
      const heading = page.getByRole('heading', { level: 1 })
      for (const hash of ['methods', 'calendar', 'qibla', 'times']) {
        await page.goto(`/#${hash}`)
        await expect(page.locator(`a[href="#${hash}"][aria-current=page]`)).toBeVisible()
        await expect(heading).toContainText(name)
        // All of the name can be read: it is not cut at the side or after some lines.
        expect(await heading.evaluate((h) => h.scrollWidth <= h.clientWidth && getComputedStyle(h).overflow === 'visible')).toBe(true)
        await expectNoOverflow(page)
      }
      const change = page.getByRole('button', { name: 'Change location' })
      const settingsButton = page.getByRole('button', { name: 'Settings' })
      const [a, b] = [(await change.boundingBox())!, (await settingsButton.boundingBox())!]
      const menu = (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!
      for (const button of [change, settingsButton]) {
        await button.click()
        const dialog = page.getByRole('dialog')
        // Nothing in a window scrolls to the side. A field or a select may cut long text.
        expect(await dialog.evaluate((d) => [...d.querySelectorAll('*')]
          .filter((el) => el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX))
          .map((el) => el.className))).toEqual([])
        await page.getByRole('button', { name: 'Close' }).click()
      }
      await page.close()
      return JSON.stringify([a, b, menu])
    }))
    expect(new Set(seen).size).toBe(1)
  })

test('the search field stays in view while the arrow keys go down the list, and back', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Change location' }).click()
  const search = page.getByRole('combobox', { name: /^City/ })
  const chosen = page.getByRole('option', { selected: true })
  for (const key of ['ArrowDown', 'ArrowUp'])
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press(key)
      await expect(search).toBeInViewport({ ratio: 1 })
      const [field, option] = [(await search.boundingBox())!, (await chosen.boundingBox())!]
      expect(option.y).toBeGreaterThan(field.y + field.height)
      await expect(chosen).toBeInViewport({ ratio: 1 })
    }
  // The page behind the window stays where it was.
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('the window keeps its height while a search has fewer results', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Change location' }).click()
  const box = page.getByRole('dialog').locator('> div')
  const before = await box.boundingBox()
  await page.getByRole('combobox', { name: /^City/ }).fill('makkah')
  await expect(page.getByRole('option', { name: /^Makkah/ })).toBeVisible()
  expect(await box.boundingBox()).toEqual(before)
})

test('coordinates that are missing get the focus after the button that is always in view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 })
  await open(page)
  await page.getByRole('button', { name: 'Change location' }).click()
  await page.getByRole('button', { name: 'Enter coordinates' }).click()
  const submit = page.getByRole('button', { name: 'Use this location' })
  await expect(submit).toBeInViewport({ ratio: 1 })
  await submit.click()
  await expect(page.getByLabel('Latitude')).toBeFocused()
  await expect(page.getByLabel('Latitude')).toBeInViewport({ ratio: 1 })
})
