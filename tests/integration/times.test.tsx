import { KEY, MORNING, TROMSO, choose, renderApp, saved, shownTimes } from './app.tsx'
import { act, screen, waitFor, within } from '@testing-library/react'
import { afterAll, describe, expect, setSystemTime, spyOn, test } from 'bun:test'
import en from '../../src/locales/en.json'

afterAll(() => { setSystemTime() })

describe('prayer times page', () => {
  test('shows the six times, the countdown and all dates for the chosen city', async () => {
    await renderApp()
    await screen.findByRole('timer')
    expect(shownTimes()).toEqual(['04:14', '05:35', '11:55', '15:21', '18:09', '19:25'])
    expect(screen.getByRole('timer').textContent).toMatch(/^1:5\d:\d\d$/)
    const page = screen.getByRole('region', { name: 'Today' }).textContent
    expect(page).toContain('Dhuhr in')
    expect(page).toContain('24 December 2026')
    expect(page).toContain('15 Rajab 1448 AH')
    expect(page).toContain('3 Dey 1405 SH')
    expect(page).toContain(String(Date.parse(MORNING) / 1000))
    expect(page).toContain('295° north-west')
    expect(document.title).toBe('Prayer times, Jakarta')
  })

  test('on Friday the day and the Dhuhr prayer are called Jummah', async () => {
    const user = await renderApp({ now: '2026-12-25T03:00:00Z' })
    await screen.findByRole('timer')
    const page = screen.getByRole('region', { name: 'Today' })
    const names = within(page).getAllByRole('listitem').map((li) => li.querySelector('span')!.textContent)
    expect(names).toEqual(['Fajr', 'Sunrise', 'Jummah', 'Asr', 'Maghrib', 'Isha'])
    expect(page.textContent).toContain('Jummah in')
    expect(page.textContent).toContain('الجمعة')
    expect(page.textContent).not.toMatch(/Dhuhr|Friday/)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Settings' }))
    expect(dialog.getByText('Jummah')).toBeTruthy()
  })

  test('the day before Jummah keeps Dhuhr', async () => {
    await renderApp()
    await screen.findByRole('timer')
    expect(screen.getByRole('region', { name: 'Today' }).textContent).not.toContain('Jummah')
  })

  test('after Maghrib the Hijri date moves on, unless that is turned off', async () => {
    const evening = '2026-12-24T13:40:00Z'
    await renderApp({ now: evening })
    expect(await screen.findByText('since Maghrib')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Today' }).textContent).toContain('16 Rajab 1448 AH')

    await renderApp({ now: evening, settings: { hijriAtMaghrib: false } })
    await screen.findByRole('timer')
    expect(screen.queryByText('since Maghrib')).toBeNull()
    expect(screen.getByRole('region', { name: 'Today' }).textContent).toContain('15 Rajab 1448 AH')
  })

  test('after Isha it counts down to tomorrow’s Fajr', async () => {
    await renderApp({ now: '2026-12-24T14:00:00Z' })
    await screen.findByRole('timer')
    const page = screen.getByRole('region', { name: 'Today' }).textContent
    expect(page).toContain('Fajr in')
    expect(page).toContain('at 04:15 tomorrow')
  })

  test('says so when the sun does not set and the times are estimates', async () => {
    await renderApp({ settings: { cityId: TROMSO }, now: '2026-06-21T10:00:00Z' })
    expect(await screen.findByText(/estimated from latitude 48\.5°/)).toBeTruthy()
    expect(screen.getByText('The sun doesn’t set today.')).toBeTruthy()
  })
})

describe('settings', () => {
  const open = async (user: Awaited<ReturnType<typeof renderApp>>) => {
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    return within(await screen.findByRole('dialog', { name: 'Settings' }))
  }

  test('madhab, method and minutes change the times, and are saved', async () => {
    const user = await renderApp()
    await screen.findByRole('timer')
    const dialog = await open(user)

    await choose(user, dialog.getByRole('combobox', { name: 'Madhab' }), 'Hanafi')
    await waitFor(() => expect(shownTimes()[3]! > '16:00').toBe(true))
    expect(shownTimes()[2]).toBe('11:55')

    await choose(user, dialog.getByRole('combobox', { name: 'Calculation method' }), en.methodNames.isna)
    // ISNA's 15° puts Fajr later and Isha earlier than Kemenag's 20° and 18°.
    await waitFor(() => expect(shownTimes()[0]! > '04:30').toBe(true))
    expect(shownTimes()[5]! < '19:20').toBe(true)

    await choose(user, dialog.getByRole('combobox', { name: 'Calculation method' }), 'Automatic: Kemenag, Indonesia')
    await waitFor(() => expect(shownTimes()[0]).toBe('04:14'))
    await user.click(dialog.getByText('Times differ from your mosque?'))
    const fajr = dialog.getByRole('textbox', { name: 'Fajr' })
    await user.clear(fajr)
    await user.type(fajr, '-4{Enter}')
    await waitFor(() => expect(shownTimes()[0]).toBe('04:10'))
    expect(saved()).toMatchObject({ madhab: 'hanafi', method: 'auto', adjust: { fajr: -4 } })
  })

  test('your own angles are kept within limits', async () => {
    const user = await renderApp({ settings: { method: 'custom' } })
    const dialog = await open(user)
    const fajr = dialog.getAllByRole('textbox', { name: 'Fajr' })[0]!
    await user.clear(fajr)
    await user.type(fajr, '99{Enter}')
    expect(saved().customAngles.fajr).toBe(25)
    await user.clear(fajr)
    await user.type(fajr, 'abc{Enter}')
    expect((fajr as HTMLInputElement).value).toBe('25')
    await user.clear(fajr)
    await user.type(fajr, '17,5{Enter}')
    expect(saved().customAngles.fajr).toBe(17.5)
  })

  test('theme, clock and Hijri options reach the page', async () => {
    const user = await renderApp()
    const dialog = await open(user)
    for (const [label, value] of [['Sun', 'sun'], ['Light', 'light'], ['Dark', 'dark'], ['AMOLED', 'amoled'], ['Device', undefined]] as const) {
      await user.click(dialog.getByRole('button', { name: label }))
      expect(document.documentElement.dataset.theme).toBe(value as string)
    }
    await user.click(dialog.getByRole('button', { name: '6:30 PM' }))
    await waitFor(() => expect(shownTimes()[4]).toBe('6:09 PM'))
    await choose(user, dialog.getByRole('combobox', { name: 'Shift the Hijri date' }), en.settings.oneLater)
    await waitFor(() => expect(screen.getByRole('region', { name: 'Today', hidden: true }).textContent).toContain('16 Rajab 1448 AH'))
  })

  test('a switch saves at once, and its label works too', async () => {
    const user = await renderApp()
    const dialog = await open(user)
    const maghrib = dialog.getByRole('switch', { name: en.settings.hijriAtMaghrib })
    expect(maghrib.getAttribute('aria-checked')).toBe('true')
    await user.click(maghrib)
    expect(saved().hijriAtMaghrib).toBe(false)
    await user.click(dialog.getByText(en.settings.hijriAtMaghrib))
    expect(saved().hijriAtMaghrib).toBe(true)
  })

  test('the Sun theme takes the sky colour of the chosen city, and other themes do not', async () => {
    const sky = () => document.documentElement.style.getPropertyValue('--sky').match(/\d+/g)?.map(Number)
    // The same moment is mid-morning in Jakarta and the middle of the polar night in Tromsø.
    await renderApp({ settings: { theme: 'sun' } })
    const [, , jakartaBlue] = sky()!
    await renderApp({ settings: { theme: 'sun', cityId: TROMSO } })
    const [, , tromsoBlue] = sky()!
    expect(jakartaBlue).toBeGreaterThan(150)
    expect(tromsoBlue).toBeLessThan(90)

    await renderApp({ settings: { theme: 'dark' } })
    expect(sky()).toBeUndefined()
  })

  test('reset brings back the defaults but keeps the location and language', async () => {
    const user = await renderApp({ settings: { madhab: 'jafari', hour12: true, theme: 'dark', hijriOffset: 2, language: 'id' } })
    await user.click(screen.getByRole('button', { name: 'Pengaturan' }))
    await user.click(screen.getByRole('button', { name: 'Atur ulang semua pengaturan' }))
    expect(saved()).toMatchObject({ language: 'id', madhab: 'shafii', hour12: false, theme: 'system', hijriOffset: 0 })
    expect(screen.getByRole('heading', { level: 1, hidden: true }).textContent).toBe('Jakarta')
  })

  test('a change in another tab shows here without being saved again', async () => {
    await renderApp()
    await screen.findByRole('timer')
    const text = JSON.stringify({ ...saved(), hour12: true })
    localStorage.setItem(KEY, text)
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY })) })
    await waitFor(() => expect(shownTimes()[4]).toBe('6:09 PM'))
    expect(localStorage.getItem(KEY)).toBe(text)
  })

  test('damaged or outdated saved settings do not break the app', async () => {
    const errors = spyOn(console, 'error').mockImplementation(() => {})
    try {
      for (const settings of [
        { method: 'gone' }, { madhab: 'gone' }, { highLatitude: 'gone' }, { hijriVariant: 'gone' }, { seasons: 'gone' },
        { customAngles: null }, { adjust: null }, { hijriOffset: 'x' },
        { useCustomPlace: true, customPlace: { name: 'Old', lat: 1, lon: 1, elevation: 1, zone: 'Not/AZone' } },
      ]) {
        await renderApp({ settings: settings as never })
        await screen.findByRole('timer')
        expect(shownTimes().every((t) => /^\d\d:\d\d$/.test(t!))).toBe(true)
      }
    } finally {
      errors.mockRestore()
    }
  }, 20_000)
})
