import type { Page } from '@playwright/test'
import { PAGES, THEMES, expect, expectAccessible, expectNoOverflow, open, test } from './fixtures.ts'

async function expectAccessibleDialogs(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByText('Times differ from your mosque?').click()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Change location' }).click()
  await expect(page.getByRole('option').first()).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Enter coordinates' }).click()
  await page.getByRole('button', { name: 'Use this location' }).click()
  await expect(page.getByRole('alert')).toHaveCount(2)
  await expectAccessible(page)
}

// The Sun theme has other colours at other hours. THEMES covers the day, at 10:00.
for (const [moment, time] of [['sunset', '2026-12-24T11:03:00Z'], ['dusk', '2026-12-24T11:22:00Z'], ['night', '2026-12-24T16:00:00Z']] as const) {
  for (const hash of PAGES)
    test(`${hash} page, sun at ${moment}: no accessibility faults`, async ({ page }) => {
      await page.clock.setFixedTime(time)
      await open(page, hash, { theme: 'sun' })
      await expectAccessible(page)
    })

  test(`dialogs, sun at ${moment}: no accessibility faults`, async ({ page }) => {
    await page.clock.setFixedTime(time)
    await open(page, 'times', { theme: 'sun' })
    await expectAccessibleDialogs(page)
  })
}

for (const theme of THEMES) {
  for (const hash of PAGES)
    test(`${hash} page, ${theme}: no accessibility faults`, async ({ page }) => {
      await open(page, hash, { theme })
      await expectAccessible(page)
      await expectNoOverflow(page)
    })

  test(`dialogs, ${theme}: no accessibility faults`, async ({ page }) => {
    await open(page, 'times', { theme })
    await expectAccessibleDialogs(page)
  })
}

test('dialogs close with Escape, Close and a click outside, and give focus back', async ({ page }) => {
  await open(page)
  const opener = page.getByRole('button', { name: 'Settings' })
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  for (const close of [
    () => page.keyboard.press('Escape'),
    () => dialog.getByRole('button', { name: 'Close' }).click(),
    () => page.mouse.click(20, 400),
  ]) {
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeVisible()
    await close()
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  }
})

test('a select works with the keyboard, and Escape closes only its list', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  const madhab = page.getByRole('combobox', { name: 'Madhab' })
  await madhab.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: 'Shafi’i' })).toBeFocused()
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('option')).toHaveCount(0)
  await expect(madhab).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: 'Shafi’i' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option', { name: 'Maliki' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(madhab).toHaveText('Maliki')
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
})

test('arrow keys walk through the calendar, into other months too', async ({ page }) => {
  await open(page, 'calendar')
  const day = (date: string) => page.getByRole('button', { name: new RegExp(`Gregorian ${date},`) })
  await day('24 December 2026').focus()
  await page.keyboard.press('ArrowLeft')
  await expect(day('23 December 2026')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(day('30 December 2026')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(day('6 January 2027')).toBeFocused()
})

test('everything on a page can be reached with Tab, and focus is visible', async ({ page }) => {
  await open(page)
  for (const name of ['Change location', 'Settings', 'Prayer times', 'Calendar', 'Qibla', 'Methods', 'Change madhab or method']) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    await expect(focused).toHaveText(name)
    expect(await focused.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none')
  }
})
