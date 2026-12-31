import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setSystemTime } from 'bun:test'
import { App } from '../../src/App.tsx'
import { createQueryClient } from '../../src/queries.ts'
import type { Settings } from '../../src/settings.ts'

export const KEY = 'prayer-times:settings'
/** GeoNames ids. */
export const JAKARTA = 1642911
export const TROMSO = 3133895
/** Thursday 24 December 2026, 10:00 in Jakarta. */
export const MORNING = '2026-12-24T03:00:00Z'

interface Options {
  settings?: Partial<Settings>
  page?: 'times' | 'calendar' | 'qibla' | 'methods'
  now?: string
}

/** The whole app, as main.tsx starts it, with the real city list and a fixed clock. */
export async function renderApp({ settings, page = 'times', now = MORNING }: Options = {}) {
  cleanup()
  setSystemTime(new Date(now))
  localStorage.setItem(KEY, JSON.stringify({ cityId: JAKARTA, ...settings }))
  location.hash = page
  const user = userEvent.setup()
  render(<QueryClientProvider client={createQueryClient()}><App /></QueryClientProvider>)
  await screen.findByRole('navigation', undefined, { timeout: 4000 })
  return user
}

/** Opens a select and picks the option with this name. */
export async function choose(user: ReturnType<typeof userEvent.setup>, box: HTMLElement, option: string) {
  await user.click(box)
  await user.click(await screen.findByRole('option', { name: option }))
}

export const saved = () => JSON.parse(localStorage.getItem(KEY)!) as Settings

/** The six times on the Prayer times page, in order. An open dialog hides the page from screen readers, but not from view. */
export const shownTimes = () =>
  within(screen.getByRole('region', { name: 'Today', hidden: true })).getAllByRole('listitem', { hidden: true }).map((li) => li.querySelector('time')!.textContent)
