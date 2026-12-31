import { PAGES, expect, expectNoOverflow, open, test } from './fixtures.ts'

for (const width of [320, 360, 390])
  test(`fits a ${width}px screen, with buttons big enough for a finger`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    const expectBigTargets = async () => {
      const small = await page.locator('button:visible, div:has(> [role=switch]):visible, nav a:visible, select:visible, input:not([role=switch]):visible, summary:visible').evaluateAll((all) =>
        all.map((el) => ({ el, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 43.5 || box.height < 43.5)
          .map(({ el, box }) => `${el.textContent || el.getAttribute('aria-label')} ${box.width.toFixed(1)}x${box.height.toFixed(1)}`))
      expect(small).toEqual([])
    }
    await open(page)
    for (const hash of PAGES) {
      await page.goto(`/#${hash}`)
      await expect(page.locator(`a[href="#${hash}"][aria-current=page]`)).toBeVisible()
      await expect(page.locator('main section').first()).toBeVisible()
      await expectNoOverflow(page)
      await expectBigTargets()
    }
    for (const name of ['Settings', 'Change location']) {
      await page.getByRole('button', { name }).tap()
      await expect(page.getByRole('dialog', { name })).toBeVisible()
      await expectNoOverflow(page)
      await expectBigTargets()
      await page.getByRole('button', { name: 'Close' }).tap()
    }
  })

test('fits a 320px screen on Friday, when Dhuhr is called Jummah', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-25T03:00:00Z')
  await page.setViewportSize({ width: 320, height: 740 })
  await open(page)
  await expect(page.getByRole('region', { name: 'Today' })).toContainText('Jummah in')
  await expectNoOverflow(page)
  await page.getByRole('button', { name: 'Settings' }).tap()
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog.getByText('Isha', { exact: true }).last()).toBeInViewport({ ratio: 1 })
  await expect(dialog.getByText('Jummah')).toBeInViewport({ ratio: 1 })
})

test('the six times are on the first screen of a short phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await open(page)
  await expect(page.getByRole('region', { name: 'Today' }).getByRole('listitem').last()).toBeInViewport({ ratio: 1 })
})

test('an open select stays on the screen, down to its last option', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await open(page)
  await page.getByRole('button', { name: 'Settings' }).tap()
  for (const name of ['Calculation method', 'Seasons']) {
    const select = page.getByRole('combobox', { name })
    await select.click()
    await page.keyboard.press('End')
    await expect(select.getByRole('option').last()).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
  }
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
})

test('a city can be picked by touch', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Change location' }).tap()
  await page.getByRole('combobox', { name: /^City/ }).fill('cairo')
  await page.getByRole('option', { name: /^Cairo/ }).first().tap()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cairo')
})
