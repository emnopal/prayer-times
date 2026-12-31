import { readFile } from 'node:fs/promises'
import ar from '../src/locales/ar.json' with { type: 'json' }
import en from '../src/locales/en.json' with { type: 'json' }
import fa from '../src/locales/fa.json' with { type: 'json' }
import id from '../src/locales/id.json' with { type: 'json' }
import ms from '../src/locales/ms.json' with { type: 'json' }
import tr from '../src/locales/tr.json' with { type: 'json' }
import { PAGES, expect, expectAccessible, expectNoOverflow, open, test } from './fixtures.ts'

for (const [language, t] of Object.entries({ id, ms, ar, fa, tr })) {
  test(`${t.language.name} fits a 320px screen and has no accessibility faults`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 })
    // On Friday the names of the prayers are at their longest.
    await page.clock.setFixedTime('2026-12-25T03:00:00Z')
    await open(page, 'times', { language, hour12: true }, t.app.menu)
    await expect(page.locator('html')).toHaveAttribute('dir', t.language.direction)
    for (const hash of PAGES) {
      await page.goto(`/#${hash}`)
      await expect(page.getByRole('link', { name: t.pages[hash], exact: true })).toHaveAttribute('aria-current', 'page')
      await expect(page.getByRole('link', { name: t.pages.methods, exact: true })).toBeInViewport({ ratio: 1 })
      await expectNoOverflow(page)
      await expectAccessible(page)
    }
    for (const name of [t.app.settings, t.app.changeLocation]) {
      await page.getByRole('button', { name, exact: true }).click()
      const dialog = page.getByRole('dialog', { name })
      await expect(dialog).toBeVisible()
      expect(await dialog.evaluate((d) => [d, ...d.querySelectorAll('*')].filter((el) => {
        const { left, right } = el.getBoundingClientRect()
        return !el.closest('.sr-only, option') && right > left && (left < -0.5 || right > innerWidth + 0.5)
      }).map((el) => el.outerHTML.slice(0, 120)))).toEqual([])
      await expectAccessible(page)
      await page.keyboard.press('Escape')
    }
  })
}

test('the arrow keys follow the reading direction in the calendar', async ({ page }) => {
  await open(page, 'calendar', { language: 'ar' }, ar.app.menu)
  const day = page.getByRole('button', { pressed: true, name: /ديسمبر/ })
  await day.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator(':focus')).toHaveAccessibleName(/الميلادي ٢٥ ديسمبر/)
  await page.keyboard.press('ArrowRight')
  await expect(page.locator(':focus')).toHaveAccessibleName(/الميلادي ٢٤ ديسمبر/)
})

test('a Persian timetable is exported with digits that a spreadsheet can read', async ({ page }) => {
  await open(page, 'calendar', { language: 'fa' }, fa.app.menu)
  await page.getByRole('button', { name: fa.calendar.timetable, exact: true }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: fa.calendar.export }).click()])
  const lines = (await readFile(await download.path(), 'utf8')).split('\r\n')
  expect(lines[0]).toContain('روز,میلادی,قمری,شمسی,امساک,صبح')
  expect(lines[24]).toContain('پنجشنبه,24 دسامبر 2026,15 رجب 1448 ه‍.ق,3 دی 1405 ه‍.ش,04:04,04:14')
})

for (const [language, t] of Object.entries({ en, id, ms, ar, fa, tr }))
  test(`${language}: names and 12-hour times stay in their place at every width`, async ({ page }) => {
    await page.clock.setFixedTime('2026-12-25T03:00:00Z')
    await open(page, 'times', { language, hour12: true }, t.app.menu)
    for (const width of [320, 360, 375, 390, 430, 640, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      const spilled = await page.getByRole('listitem').evaluateAll((items) => items.flatMap((li) => {
        const cell = li.getBoundingClientRect()
        // A range measures the words themselves, not the box that they may run out of.
        const boxes = [...li.children].filter((el) => el.getClientRects().length > 0).map((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return range.getBoundingClientRect()
        })
        const outside = boxes.some((b) => b.left < cell.left || b.right > cell.right)
        const [name, other] = boxes
        const touching = boxes.length === 3 && Math.max(name!.left, other!.left) - Math.min(name!.right, other!.right) < 4
        return outside || touching ? [li.textContent] : []
      }))
      expect({ width, spilled }).toEqual({ width, spilled: [] })
    }
  })
