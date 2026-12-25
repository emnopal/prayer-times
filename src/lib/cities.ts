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
  /** Folded text for searching: name first, then other spellings, region and country. */
  foldedName: string
  aliases: string[]
  where: string
}

type Row = [number, string, number, number, number, number, number, number, number, string]
interface RawData {
  zones: string[]
  admins: string[]
  countries: string[]
  cities: Row[]
}

export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘`ʻʼ]/g, "'").toLowerCase().trim()

export function decodeCities(raw: RawData): City[] {
  return raw.cities.map(([id, name, admin, country, lat, lon, elevation, zone, population, aliases]) => {
    const [countryCode = '', countryName = ''] = raw.countries[country]!.split('|')
    const region = raw.admins[admin]!
    return {
      id, name, region, countryCode, country: countryName, lat, lon, elevation, population,
      zone: raw.zones[zone]!,
      foldedName: fold(name),
      aliases: aliases ? aliases.split('|') : [],
      where: fold(`${region} ${countryName}`),
    }
  })
}

export async function loadCities(): Promise<City[]> {
  const { default: raw } = await import('../data/cities.json')
  return decodeCities(raw as unknown as RawData)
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
    population: 0, foldedName: '', aliases: [], where: '',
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
  return (
    cities.find((c) => c.zone === zone) ??
    cities.find((c) => canonicalZone(c.zone) === canonicalZone(zone)) ??
    cities.find((c) => c.name === 'Makkah') ??
    cities[0]!
  )
}
