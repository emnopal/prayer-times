/**
 * Turns the GeoNames dump into the compact src/data/cities.json and spellings.json bundled with the app.
 * Only needed to refresh the data; the app itself never runs this.
 *
 *   bun run build:cities <folder containing cities15000.txt, countryInfo.txt, admin1CodesASCII.txt>
 *
 * Source: https://download.geonames.org/export/dump/ (CC BY 4.0)
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { encodeCities, type CityRow } from '../src/lib/cities.ts'

const dir = process.argv[2]
if (!dir) throw new Error('Usage: bun run build:cities <geonames folder>')

const rows = (file: string) =>
  readFileSync(join(dir, file), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.replace(/\r$/, '').split('\t'))

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const countryNames = new Map(rows('countryInfo.txt').map((r) => [r[0]!, r[4]!]))
const adminNames = new Map(rows('admin1CodesASCII.txt').map((r) => [r[0]!, r[1]!]))

// Sections of a city, and abandoned, historical or destroyed places.
const SKIP = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH'])
// A few records are only a note that points to the right one, as "Redford DUPLICATE OF https://...".
const DUPLICATE = /\bDUPLICATE OF\b/
const ALIAS_MIN_POPULATION = 100_000

const cities = rows('cities15000.txt')
  .filter((r) => !SKIP.has(r[7]!) && !DUPLICATE.test(r[1]!) && r[17])
  .map((r): CityRow => {
    const name = r[1]!
    const cc = r[8]!
    const population = Number(r[14])
    // Surveyed elevation if there is one, else the ~90 m digital elevation model.
    const surveyed = r[15] === '' ? NaN : Number(r[15])
    const dem = Number(r[16])
    const elevation = Number.isFinite(surveyed) ? surveyed : dem > -500 ? dem : 0
    const own = fold(name)
    const aliases =
      population < ALIAS_MIN_POPULATION
        ? []
        : [...new Set([r[2]!, ...r[3]!.split(',')].map(fold))].filter(
            (a) => /^[a-z' -]{4,}$/.test(a) && !own.includes(a),
          )
    if (population < ALIAS_MIN_POPULATION && fold(r[2]!) !== own) aliases.push(fold(r[2]!))
    return {
      id: Number(r[0]), name, population, elevation, aliases,
      region: adminNames.get(`${cc}.${r[10]}`) ?? '', countryCode: cc, country: countryNames.get(cc) ?? cc,
      lat: Number(r[4]), lon: Number(r[5]), zone: r[17]!,
    }
  })

const { raw, spellings } = encodeCities(cities)
const save = (file: string, data: unknown) => writeFileSync(new URL(`../src/data/${file}`, import.meta.url), JSON.stringify(data))
save('cities.json', raw)
save('spellings.json', spellings)
console.log(`${cities.length} cities, ${raw.countries.length} countries, ${raw.zones.length} time zones`)
console.log('elevation = 0:', cities.filter((c) => c.elevation === 0).length)
