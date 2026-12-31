import { renderApp, saved } from './app.tsx'
import { act, screen, waitFor, within } from '@testing-library/preact'
import { afterAll, afterEach, describe, expect, setSystemTime, test } from 'bun:test'

afterAll(() => { setSystemTime() })

async function openLocation() {
  const user = await renderApp()
  await user.click(screen.getByRole('button', { name: 'Change location' }))
  return { user, dialog: within(await screen.findByRole('dialog', { name: 'Change location' })) }
}
const place = () => screen.getByRole('heading', { level: 1 }).textContent

describe('find a city', () => {
  test('starts with your own country, and a click picks a city', async () => {
    const { user, dialog } = await openLocation()
    expect(await dialog.findByRole('heading', { name: 'Cities in Indonesia' })).toBeTruthy()
    await user.type(dialog.getByRole('combobox'), 'istanbul')
    await user.click(await dialog.findByRole('option', { name: /^Istanbul/ }))
    expect(place()).toBe('Istanbul')
    expect(screen.queryByRole('dialog')).toBeNull()
    // The usual method follows the country.
    expect(await screen.findByText('Diyanet, Türkiye')).toBeTruthy()
  })

  test('the first list has only cities of your country, not cities with its name in theirs', async () => {
    // Chennai. A search for "India" finds Indianapolis first.
    const user = await renderApp({ settings: { cityId: 1264527 } })
    await user.click(screen.getByRole('button', { name: 'Change location' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Change location' }))
    await dialog.findByRole('heading', { name: 'Cities in India' })
    const options = dialog.getAllByRole('option').map((o) => o.textContent!)
    expect(options).toHaveLength(40)
    expect(options.filter((o) => !/India(Now showing)?$/.test(o))).toEqual([])
  })

  test('arrow keys and Enter pick a city', async () => {
    const { user, dialog } = await openLocation()
    await user.type(dialog.getByRole('combobox'), 'paris')
    await dialog.findByRole('option', { name: /^Paris/, selected: true })
    await user.keyboard('{ArrowDown}')
    const second = dialog.getByRole('option', { selected: true })
    expect(dialog.getAllByRole('option').indexOf(second)).toBe(1)
    await user.keyboard('{ArrowUp}{Enter}')
    expect(place()).toBe('Paris')
  })

  test('no match says so and offers coordinates', async () => {
    const { user, dialog } = await openLocation()
    await user.type(dialog.getByRole('combobox'), 'zzzzqqq')
    expect(await dialog.findByText(/No city matches “zzzzqqq”/)).toBeTruthy()
    await user.click(dialog.getAllByRole('button', { name: 'Enter coordinates' }).at(-1)!)
    expect(dialog.getByRole('textbox', { name: 'Latitude' })).toBeTruthy()
  })
})

describe('enter coordinates', () => {
  async function openForm() {
    const { user, dialog } = await openLocation()
    await user.click(dialog.getByRole('button', { name: 'Enter coordinates' }))
    const field = (name: string | RegExp) => dialog.getByRole<HTMLInputElement>('textbox', { name })
    const submit = () => user.click(dialog.getByRole('button', { name: 'Use this location' }))
    return { user, dialog, field, submit }
  }

  test('wrong and missing numbers are explained, and nothing is saved', async () => {
    const { user, dialog, field, submit } = await openForm()
    await submit()
    expect(dialog.getAllByRole('alert')).toHaveLength(2)
    await user.type(field('Latitude'), '91')
    await user.type(field('Longitude'), '-181')
    await user.type(field(/^Elevation/), 'high')
    expect(dialog.getAllByRole('alert')).toHaveLength(3)
    await submit()
    expect(field('Latitude').getAttribute('aria-invalid')).toBe('true')
    expect(saved().customPlace ?? null).toBeNull()
  })

  test('elevation is optional and counts as 1 m; zone and country come from the nearest city', async () => {
    const { user, dialog, field, submit } = await openForm()
    await user.type(field('Latitude'), '-6,2088')
    await user.type(field('Longitude'), '106.8456°')
    expect(dialog.getByText(/Nearest listed city: .*Indonesia/)).toBeTruthy()
    await submit()
    expect(place()).toBe('My location')
    expect(saved()).toMatchObject({
      useCustomPlace: true,
      customPlace: { name: 'My location', lat: -6.2088, lon: 106.8456, elevation: 1, zone: 'Asia/Jakarta' },
    })
    expect(await screen.findByText('Kemenag, Indonesia')).toBeTruthy()
  })

  test('a pasted pair fills both fields', async () => {
    const { user, field } = await openForm()
    await user.click(field('Latitude'))
    await user.paste('51.5074, -0.1278')
    expect([field('Latitude').value, field('Longitude').value]).toEqual(['51.5074', '-0.1278'])
  })

  test('a chosen time zone and elevation are used', async () => {
    const { user, dialog, field, submit } = await openForm()
    await user.type(field('Latitude'), '0')
    await user.type(field('Longitude'), '0')
    await user.type(field(/^Name/), 'Null Island')
    await user.type(field(/^Elevation/), '250')
    await user.selectOptions(dialog.getByRole('combobox', { name: /^Time zone/ }), 'Asia/Tokyo')
    await submit()
    await waitFor(() => expect(place()).toBe('Null Island'))
    expect(saved().customPlace).toMatchObject({ elevation: 250, zone: 'Asia/Tokyo' })
    expect(await screen.findByText('UTC+9')).toBeTruthy()
  })
})

describe('use my current location', () => {
  type Answer = (found: PositionCallback, failed: PositionErrorCallback) => void
  const original = Object.getOwnPropertyDescriptor(navigator, 'geolocation')
  afterEach(() => {
    if (original) Object.defineProperty(navigator, 'geolocation', original)
    else Reflect.deleteProperty(navigator, 'geolocation')
  })
  async function locate(answer: Answer) {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: answer } })
    const opened = await openLocation()
    await opened.user.click(opened.dialog.getByRole('button', { name: 'Use my current location' }))
    return opened
  }
  const bandung = { coords: { latitude: -6.917512, longitude: 107.619134, altitude: null } } as GeolocationPosition
  const failure = (code: number) => ({ code }) as GeolocationPositionError

  test('takes the coordinates, with zone, country and elevation from the nearest city', async () => {
    await locate((found) => found(bandung))
    expect(place()).toBe('My location')
    expect(screen.queryByRole('dialog')).toBeNull()
    const { customPlace, useCustomPlace } = saved()
    expect(useCustomPlace).toBe(true)
    expect(customPlace).toMatchObject({ lat: -6.9175, lon: 107.6191, zone: 'Asia/Jakarta' })
    // Bandung lies at about 700 m.
    expect(customPlace!.elevation).toBeWithin(600, 850)
    expect(await screen.findByText('Kemenag, Indonesia')).toBeTruthy()
  })

  test('a refusal and a failure are explained, and the place stays', async () => {
    const refused = await locate((_, failed) => failed(failure(1)))
    expect(refused.dialog.getByRole('alert').textContent).toContain('didn’t allow')
    const failed = await locate((_, fail) => fail(failure(3)))
    expect(failed.dialog.getByRole('alert').textContent).toContain('couldn’t be found')
    expect(place()).toBe('Jakarta')
    expect(failed.dialog.getByRole('button', { name: 'Use my current location' })).toBeTruthy()
  })

  test('an answer after the dialog is closed changes nothing', async () => {
    let answer = () => {}
    const { user, dialog } = await locate((found) => { answer = () => found(bandung) })
    expect(dialog.getByRole('button', { name: 'Finding your location…' })).toBeTruthy()
    await user.click(dialog.getByRole('button', { name: 'Close' }))
    act(() => answer())
    expect(place()).toBe('Jakarta')
    expect(saved().customPlace ?? null).toBeNull()
  })
})
