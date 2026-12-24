import { PAGES, THEMES, expect, expectAccessible, expectNoOverflow, open, test } from './fixtures.ts'

for (const theme of THEMES) {
  for (const hash of PAGES)
    test(`${hash} page, ${theme}: no accessibility faults`, async ({ page }) => {
      await open(page, hash, { theme })
      await expectAccessible(page)
      await expectNoOverflow(page)
    })

  test(`dialogs, ${theme}: no accessibility faults`, async ({ page }) => {
    await open(page, 'times', { theme })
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
