/** The bundled city list (GeoNames, CC BY 4.0). Loaded once, on demand, from the app's own files. */
import type { Place } from './prayer.ts'
import { distanceKm } from './qibla.ts'

export interface City extends Place {
  id: number
  name: string
  region: string
  /** For the user's own coordinates: the nearest listed city, in place of a region. */
  near?: string
  country: string
  countryCode: string
  population: number
  /** Its place in the stored list, which the other spellings share. */
  row: number
  /** Folded text for searching: name first, then other spellings, region and country. The spellings load later. */
  foldedName: string
  aliases: string[]
  where: string
}

/** One city as the build script reads it from GeoNames, with its other spellings in folded text. */
export type CityRow = Pick<City, 'id' | 'name' | 'region' | 'country' | 'countryCode' | 'lat' | 'lon' | 'elevation' | 'zone' | 'population' | 'aliases'>

/**
 * The list as it is stored: one column for each property, in the order of country, region and id. Neighbouring rows are
 * then alike, so most differences between them are small or zero, and the file compresses to less than half.
 */
interface RawData {
  zones: string[]
  admins: string[]
  countries: string[]
  /** One name on each line. */
  names: string
  /** The difference from the row above, for these columns. The coordinates are in units of 0.0001°. */
  id: number[]
  admin: number[]
  country: number[]
  zone: number[]
  lat: number[]
  lon: number[]
  elevation: number[]
  /** Rounded to three digits. It only puts the cities in order. */
  population: number[]
}

const DEGREE = 10_000
const differences = (values: number[]) => values.map((v, i) => v - (values[i - 1] ?? 0))
function sums(steps: number[]) {
  let total = 0
  return steps.map((d) => (total += d))
}

/** Only for the build script, but it stays beside decodeCities, which has to undo it. */
export function encodeCities(rows: CityRow[]) {
  const unique = (values: string[]) => [...new Set(values)].toSorted()
  const countryOf = (c: CityRow) => `${c.countryCode}|${c.country}`
  const zones = unique(rows.map((c) => c.zone))
  const admins = unique(rows.map((c) => `${c.countryCode}|${c.region}`))
  const countries = unique(rows.map(countryOf))
  const index = (list: string[]) => {
    const places = new Map(list.map((v, i) => [v, i]))
    return (v: string) => places.get(v)!
  }
  const [zoneId, adminId, countryId] = [index(zones), index(admins), index(countries)]
  const sorted = rows
    .map((c) => ({ c, admin: adminId(`${c.countryCode}|${c.region}`), country: countryId(countryOf(c)) }))
    .toSorted((a, b) => a.country - b.country || a.admin - b.admin || a.c.id - b.c.id)
  const raw: RawData = {
    zones, countries,
    admins: admins.map((a) => a.slice(3)),
    names: sorted.map(({ c }) => c.name).join('\n'),
    id: differences(sorted.map(({ c }) => c.id)),
    admin: differences(sorted.map((r) => r.admin)),
    country: differences(sorted.map((r) => r.country)),
    zone: differences(sorted.map(({ c }) => zoneId(c.zone))),
    lat: differences(sorted.map(({ c }) => Math.round(c.lat * DEGREE))),
    lon: differences(sorted.map(({ c }) => Math.round(c.lon * DEGREE))),
    elevation: sorted.map(({ c }) => c.elevation),
    population: sorted.map(({ c }) => Number(c.population.toPrecision(3))),
  }
  // Kept apart, because only a search needs them.
  return { raw, spellings: sorted.map(({ c }) => c.aliases.join('|')).join('\n') }
}

export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘`ʻʼ]/g, "'").toLowerCase().trim()

/** The cities, largest first. */
export function decodeCities(raw: RawData): City[] {
  const names = raw.names.split('\n')
  const [ids, admins, countries, zones, lats, lons] = [raw.id, raw.admin, raw.country, raw.zone, raw.lat, raw.lon].map(sums) as
    [number[], number[], number[], number[], number[], number[]]
  return names
    .map((name, i) => {
      const [countryCode = '', country = ''] = raw.countries[countries[i]!]!.split('|')
      const region = raw.admins[admins[i]!]!
      return {
        id: ids[i]!, name, region, countryCode, country, lat: lats[i]! / DEGREE, lon: lons[i]! / DEGREE,
        elevation: raw.elevation[i]!, population: raw.population[i]!, zone: raw.zones[zones[i]!]!,
        foldedName: fold(name), aliases: NO_ALIASES, where: fold(`${region} ${country}`), row: i,
      }
    })
    .toSorted((a, b) => b.population - a.population)
}
const NO_ALIASES: string[] = []

/** Adds the other spellings to the cities themselves, to save memory. The list is new, so a view can see the change. */
export function addSpellings(cities: City[], spellings: string): City[] {
  const lines = spellings.split('\n')
  for (const c of cities) {
    const line = lines[c.row]
    if (line) c.aliases = line.split('|')
  }
  return [...cities]
}

export async function loadCities(): Promise<City[]> {
  const { default: raw } = await import('../data/cities.json')
  return decodeCities(raw)
}

export async function loadSpellings(cities: City[]): Promise<City[]> {
  const { default: spellings } = await import('../data/spellings.json')
  return addSpellings(cities, spellings)
}

/**
 * `cities` is ordered by population, so within each rank bigger cities come first. `countryName` gives
 * a country in the user's language, which then finds its cities as the English name does.
 */
export function searchCities(cities: City[], query: string, limit = 40, countryName?: (c: City) => string): City[] {
  const q = fold(query).replace(/,/g, ' ').replace(/\s+/g, ' ').trim()
  if (!q) return cities.slice(0, limit)
  const words = q.split(' ')
  const local = new Map<string, string>()
  const inCountry = (c: City, word: string) => {
    if (!countryName) return false
    let name = local.get(c.countryCode)
    if (name === undefined) local.set(c.countryCode, (name = fold(countryName(c))))
    return name.includes(word)
  }
  const ranked: City[][] = [[], [], [], [], []]
  for (const c of cities) {
    let rank: number
    if (c.foldedName === q || c.aliases.includes(q)) rank = 0
    else if (c.foldedName.startsWith(q)) rank = 1
    else if (c.aliases.some((a) => a.startsWith(q))) rank = 2
    else if (words.every((w) => c.foldedName.includes(w) || c.where.includes(w) || inCountry(c, w) || c.aliases.some((a) => a.startsWith(w))))
      rank = c.foldedName.startsWith(words[0]!) ? 1 : 3
    else if (c.foldedName.includes(q)) rank = 4
    else continue
    ranked[rank]!.push(c)
  }
  return ranked.flat().slice(0, limit)
}

export function nearestCity(cities: City[], lat: number, lon: number) {
  let city = cities[0]!
  let km = Infinity
  for (const c of cities) {
    const d = distanceKm(lat, lon, c.lat, c.lon)
    if (d < km) [city, km] = [c, d]
  }
  return { city, km }
}

/** A place typed in by the user. */
export interface CustomPlace extends Place {
  name: string
}

/** Fills in the country from the nearest listed city, so the usual method can still be picked. */
export function customCity(cities: City[], place: CustomPlace): City {
  const { city } = nearestCity(cities, place.lat, place.lon)
  return {
    ...place, id: 0, region: '', near: city.name, country: city.country, countryCode: city.countryCode,
    population: 0, row: -1, foldedName: '', aliases: [], where: '',
  }
}

const canonicalZone = (zone: string) => {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone
  } catch {
    return zone
  }
}

/** A sensible first city without asking for a location: the largest in the device's time zone. */
export function defaultCity(cities: City[]): City {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  // A device can have another name for a zone. Compared once for each zone, because canonicalZone is slow.
  const sameZone = () => {
    const name = canonicalZone(zone)
    return [...new Set(cities.map((c) => c.zone))].find((z) => canonicalZone(z) === name)
  }
  const inZone = (z?: string) => cities.find((c) => c.zone === z)
  return (
    inZone(zone) ??
    inZone(sameZone()) ??
    cities.find((c) => c.name === 'Makkah') ??
    cities[0]!
  )
}
