/**
 * Turns the GeoNames dump into the compact src/data/cities.json bundled with the app.
 * Only needed to refresh the data; the app itself never runs this.
 *
 *   bun run build:cities <folder containing cities15000.txt, countryInfo.txt, admin1CodesASCII.txt>
 *
 * Source: https://download.geonames.org/export/dump/ (CC BY 4.0)
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
if (!dir) throw new Error('Usage: bun run build:cities <geonames folder>')

const rows = (file: string) =>
  readFileSync(join(dir, file), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.replace(/\r$/, '').split('\t'))

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Collects distinct strings and hands out their index. */
function table() {
  const list: string[] = []
  const index = new Map<string, number>()
  return {
    list,
    id(v: string) {
      let i = index.get(v)
      if (i === undefined) index.set(v, (i = list.push(v) - 1))
      return i
    },
  }
}

const countryNames = new Map(rows('countryInfo.txt').map((r) => [r[0]!, r[4]!]))
const adminNames = new Map(rows('admin1CodesASCII.txt').map((r) => [r[0]!, r[1]!]))
const zones = table()
const admins = table()
const countries = table()

// Sections of a city, and abandoned, historical or destroyed places.
const SKIP = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH'])
const ALIAS_MIN_POPULATION = 100_000

const cities = rows('cities15000.txt')
  .filter((r) => !SKIP.has(r[7]!) && r[17])
  .map((r) => {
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
    return [
      Number(r[0]),
      name,
      admins.id(adminNames.get(`${cc}.${r[10]}`) ?? ''),
      countries.id(`${cc}|${countryNames.get(cc) ?? cc}`),
      Number(Number(r[4]).toFixed(4)),
      Number(Number(r[5]).toFixed(4)),
      elevation,
      zones.id(r[17]!),
      population,
      aliases.join('|'),
    ] as const
  })
  .toSorted((a, b) => b[8] - a[8])

const out = { zones: zones.list, admins: admins.list, countries: countries.list, cities }
writeFileSync(new URL('../src/data/cities.json', import.meta.url), JSON.stringify(out))
console.log(`${cities.length} cities, ${countries.list.length} countries, ${zones.list.length} time zones`)
console.log('elevation = 0:', cities.filter((c) => c[6] === 0).length)
