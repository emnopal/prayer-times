import { TROMSO, renderApp, saved, shownTimes } from './app.tsx'
import { act, screen, waitFor, within } from '@testing-library/preact'
import { afterAll, describe, expect, setSystemTime, test } from 'bun:test'
import { METHOD_IDS } from '../../src/lib/methods.ts'

afterAll(() => { setSystemTime() })

describe('calendar', () => {
  const details = () => screen.getByRole('complementary').textContent
  const days = () => screen.getAllByRole('button').filter((b) => b.id.startsWith('day-'))

  test('shows the month with today marked, in all three calendars', async () => {
    const user = await renderApp({ page: 'calendar' })
    expect(days()).toHaveLength(31)
    const today = screen.getByRole('button', { name: /^Thursday Gregorian 24 December 2026, Hijri 15 Rajab 1448 AH, Persian 3 Dey 1405 SH/ })
    expect(today.getAttribute('aria-current')).toBe('date')
    await waitFor(() => expect(details()).toContain('18:09'))

    await user.click(screen.getByRole('button', { name: 'Persian' }))
    expect(days()).toHaveLength(30)
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Month' }).selectedOptions[0]!.textContent).toBe('Dey')
    await user.click(screen.getByRole('button', { name: 'Hijri' }))
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Year' }).value).toBe('1448')
  })

  test('previous, next, month, year and Today move the date', async () => {
    const user = await renderApp({ page: 'calendar' })
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(details()).toContain('24 January 2027')
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Month' }), 'February')
    const year = screen.getByRole('textbox', { name: 'Year' })
    await user.clear(year)
    await user.type(year, '2024{Enter}')
    expect(days()).toHaveLength(29)
    await user.clear(year)
    await user.type(year, 'soon{Enter}')
    expect((year as HTMLInputElement).value).toBe('2024')
    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(details()).toContain('Thursday, today')
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull()
  })

  test('choosing a day shows its event and times', async () => {
    const user = await renderApp({ page: 'calendar', now: '2025-03-30T05:00:00Z' })
    await user.click(screen.getByRole('button', { name: /Gregorian 1 March 2025/ }))
    expect(details()).toContain('Ramadan begins')
    expect(details()).toContain('1 Ramadan 1446 AH')
  })

  test('Jummah is the name of each Friday and of its Dhuhr prayer', async () => {
    const user = await renderApp({ page: 'calendar' })
    await waitFor(() => expect(details()).toContain('Dhuhr'))
    await user.click(screen.getByRole('button', { name: /^Jummah Gregorian 25 December 2026/ }))
    // The day's heading and the prayer.
    await waitFor(() => expect(within(screen.getByRole('complementary')).getAllByText('Jummah')).toHaveLength(2))
    expect(details()).not.toContain('Dhuhr')

    await user.click(screen.getByRole('button', { name: 'Timetable' }))
    const table = within(await screen.findByRole('table'))
    expect(table.getAllByRole('rowheader', { name: 'Jum' })).toHaveLength(4)
    // One column has every day of the month, so it keeps the everyday name.
    expect(table.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Day', 'Gregorian', 'Hijri', 'Persian', 'Imsak', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Daylight', 'Moon',
    ])
  })

  test('the timetable has a row for each day, and flags estimates', async () => {
    const user = await renderApp({ page: 'calendar', settings: { cityId: TROMSO } })
    await user.click(screen.getByRole('button', { name: 'Timetable' }))
    const table = within(await screen.findByRole('table'))
    expect(table.getAllByRole('row')).toHaveLength(32)
    expect(screen.getByText(/On some of these days/)).toBeTruthy()
  })
})

describe('qibla', () => {
  test('gives the bearing, the distance and when the sun helps', async () => {
    await renderApp({ page: 'qibla' })
    const page = screen.getByRole('region', { name: 'Qibla' }).textContent
    expect(page).toContain('295.2°')
    expect(page).toContain('7,920 km')
    expect(page).toContain('Your shadow points to the qibla')
  })

  test('at the Kaaba itself there is no direction to give', async () => {
    const customPlace = { name: 'Kaaba', lat: 21.4225, lon: 39.8262, elevation: 300, zone: 'Asia/Riyadh' }
    await renderApp({ page: 'qibla', settings: { useCustomPlace: true, customPlace } })
    expect(screen.getByText(/You are at the Kaaba/)).toBeTruthy()
  })
})

describe('methods', () => {
  test('lists every method, and choosing one changes the whole app', async () => {
    const user = await renderApp({ page: 'methods' })
    const table = within(await screen.findByRole('table'))
    expect(table.getAllByRole('button', { name: /^Use / })).toHaveLength(METHOD_IDS.length - 1)
    await user.click(table.getByRole('button', { name: 'Use Muslim World League' }))
    expect(saved().method).toBe('mwl')
    expect(table.getByRole('row', { name: /^Muslim World League/ }).getAttribute('aria-current')).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Hanafi' }))
    act(() => { location.hash = 'times' })
    await screen.findByRole('timer')
    expect(shownTimes()[3]! > '16:00').toBe(true)
    expect(screen.getByText('Muslim World League')).toBeTruthy()
  })

  test('on Friday the table says Jummah', async () => {
    await renderApp({ page: 'methods', now: '2026-12-25T03:00:00Z' })
    const table = within(await screen.findByRole('table'))
    expect(table.getByRole('columnheader', { name: 'Jummah' })).toBeTruthy()
    expect(table.queryByRole('columnheader', { name: 'Dhuhr' })).toBeNull()
  })

  test('the usual method is named above the table, not in it', async () => {
    const user = await renderApp({ page: 'methods' })
    const table = await screen.findByRole('table')
    const page = screen.getByRole('region', { name: 'Methods' })
    expect(page.textContent).toContain('Picked automatically for this country and madhab: Kemenag, Indonesia')
    expect(table.textContent).not.toContain('Picked automatically')
    await user.click(within(table).getByRole('button', { name: 'Use Muslim World League' }))
    expect(page.textContent).toContain('The usual method for this country and madhab: Kemenag, Indonesia')
  })

  test('choosing the usual method goes back to automatic', async () => {
    const user = await renderApp({ page: 'methods', settings: { method: 'isna' } })
    await user.click(await screen.findByRole('button', { name: 'Use Kemenag, Indonesia' }))
    expect(saved().method).toBe('auto')
  })
})

test('an unknown address shows the prayer times', async () => {
  await renderApp({ page: 'nowhere' as never })
  expect(await screen.findByRole('timer')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Prayer times' }).getAttribute('aria-current')).toBe('page')
})
