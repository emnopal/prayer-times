import { describe, expect, spyOn, test } from 'bun:test'
import raw from '../../src/data/cities.json'
import spellings from '../../src/data/spellings.json'
import { addSpellings, decodeCities, defaultCity, encodeCities, fold, loadCities, loadSpellings, nearestCity, searchCities } from '../../src/lib/cities.ts'

const cities = addSpellings(decodeCities(raw), spellings)

describe('city data', () => {
  test('has the number of cities that the README states', async () => {
    const readme = await Bun.file(new URL('../../README.md', import.meta.url)).text()
    expect(readme).toContain(`${cities.length.toLocaleString('en')} cities`)
  })

  test('every row is complete and plausible', () => {
    const bad = cities.filter((c) =>
      !c.name || !c.country || !/^[A-Z]{2}$/.test(c.countryCode) || !c.zone
      || !(Math.abs(c.lat) <= 90) || !(Math.abs(c.lon) <= 180)
      || !Number.isFinite(c.elevation) || c.elevation < -500 || c.elevation > 6000)
    expect(bad).toEqual([])
    expect(new Set(cities.map((c) => c.id)).size).toBe(cities.length)
  })

  test('has no records that only point to another record', () => {
    expect(cities.filter((c) => /duplicate of|https?:/i.test(c.name))).toEqual([])
  })

  test('every time zone is known to the engine', () => {
    for (const timeZone of raw.zones) expect(() => new Intl.DateTimeFormat('en', { timeZone })).not.toThrow()
  })

  test('is ordered by population, which search and the first city rely on', () => {
    expect(cities.every((c, i) => i === 0 || cities[i - 1]!.population >= c.population)).toBe(true)
  })

  test('loads from the app’s own files', async () => {
    const loaded = await loadCities()
    expect(loaded.length).toBe(cities.length)
    // The names are enough to begin with; the other spellings come later.
    expect(searchCities(loaded, 'Jakarta')[0]!.name).toBe('Jakarta')
    expect(searchCities(loaded, 'Djakarta')).toEqual([])
    expect(searchCities(await loadSpellings(loaded), 'Djakarta')[0]!.name).toBe('Jakarta')
  })

  test('comes back from its stored form as it went in', () => {
    const again = encodeCities(cities)
    expect(again.raw).toEqual(raw)
    expect(again.spellings).toBe(spellings)
  })
})

describe('search', () => {
  test('ignores accents, case, apostrophe style and extra spaces', () => {
    expect(fold('  São PAULO ')).toBe('sao paulo')
    expect(fold('Sana’a')).toBe("sana'a")
    expect(searchCities(cities, '  JAKARTA   indonesia ')[0]!.name).toBe('Jakarta')
    expect(searchCities(cities, 'Jakarta, Indonesia')[0]!.name).toBe('Jakarta')
  })

  test('keeps to the limit, and an empty search gives the largest cities', () => {
    expect(searchCities(cities, 'a', 7)).toHaveLength(7)
    expect(searchCities(cities, '   ', 3)).toEqual(cities.slice(0, 3))
  })

  test('returns nothing for nonsense and does not trip on symbols', () => {
    for (const q of ['zzzzqqq', '.*', '((', '\\']) expect(searchCities(cities, q)).toEqual([])
  })
})

test('nearest city works across the 180° line', () => {
  // Just east of the line; Fiji lies just west of it.
  expect(nearestCity(cities, -17, -179.9).city.countryCode).toBe('FJ')
})

test('a device time zone without a city falls back to Makkah', () => {
  // bun test runs in UTC, which no city uses.
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toMatch(/UTC/)
  // Each formatter is slow to make. One for each city froze the page for seconds; one for each zone is enough.
  const formatters = spyOn(Intl, 'DateTimeFormat')
  expect(defaultCity(cities).name).toBe('Makkah')
  expect(formatters.mock.calls.length).toBeLessThan(raw.zones.length + 5)
  formatters.mockRestore()
})
