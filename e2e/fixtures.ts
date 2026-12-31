import { AxeBuilder } from '@axe-core/playwright'
import { test as base, expect, type Page } from '@playwright/test'

export { expect }

/** Thursday 24 December 2026, 10:00 in Jakarta. */
export const MORNING = '2026-12-24T03:00:00Z'
export const PAGES = ['times', 'calendar', 'qibla', 'methods'] as const
export const THEMES = ['sun', 'light', 'dark', 'amoled'] as const

/**
 * Every test gets a fixed clock, and fails if the page logs an error or asks for anything
 * besides its own static files. That is the app's main promise: no API, its own or anyone else's.
 */
export const test = base.extend<{ allowErrors: boolean; guard: void }>({
  allowErrors: [false, { option: true }],
  guard: [async ({ page, baseURL, allowErrors }, use) => {
    const requests: string[] = []
    const errors: string[] = []
    page.on('request', (r) => {
      const url = new URL(r.url())
      const ownFile = url.origin === baseURL && !['fetch', 'xhr', 'websocket', 'eventsource'].includes(r.resourceType())
      if (!ownFile && !['data:', 'blob:'].includes(url.protocol)) requests.push(`${r.resourceType()} ${r.url()}`)
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      // Chrome asks for the tab icon again whenever the address changes, even offline.
      if (m.type() === 'error' && !m.location().url.endsWith('/icon.svg')) errors.push(`${m.text()} ${m.location().url}`)
    })
    await page.clock.setFixedTime(MORNING)
    await use()
    expect(requests, 'requests for anything but the app’s own files').toEqual([])
    if (!allowErrors) expect(errors, 'errors in the console').toEqual([])
  }, { auto: true }],
})

/** `menu` is the name of the navigation, which depends on the language. */
export async function open(page: Page, hash: string = 'times', settings?: object, menu = 'Main') {
  if (settings)
    await page.addInitScript((s) => {
      // Only the first time, so a reload keeps what the test changed.
      if (!localStorage.getItem('prayer-times:settings')) localStorage.setItem('prayer-times:settings', s)
    }, JSON.stringify(settings))
  await page.goto(`/#${hash}`)
  await expect(page.getByRole('navigation', { name: menu })).toBeVisible()
}

export async function expectAccessible(page: Page) {
  // Axe can't judge text on a gradient, so give it one colour: the lightest in the sky, where white text is hardest to read.
  await page.addStyleTag({ content: '.bg-sky-now { background: var(--color-base-200) !important; }' })
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const faults = violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`))
    // A calendar day shows "15 Raj" but is named "15 Rajab 1448 AH", which reads better aloud.
    .filter((f) => !f.startsWith('label-content-name-mismatch: #day-'))
  expect(faults).toEqual([])
}

export async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
}
