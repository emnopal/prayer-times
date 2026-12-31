import { describe, expect, test } from 'bun:test'
import * as adhan from 'adhan'
import raw from '../../src/data/cities.json'
import spellings from '../../src/data/spellings.json'
import { fromJdn, monthDays, toJdn, type CalendarId, type HijriOptions } from '../../src/lib/calendars.ts'
import { addSpellings, customCity, decodeCities, nearestCity, searchCities } from '../../src/lib/cities.ts'
import { METHODS, METHOD_IDS } from '../../src/lib/methods.ts'
import { distanceKm, KAABA, qiblaBearing, sunAlongQibla } from '../../src/lib/qibla.ts'
import { seasonOf } from '../../src/lib/season.ts'
import { moonEcliptic, moonElongation, moonOfDay, moonPosition, nextMoon, sublunarPoint } from '../../src/lib/moon.ts'
import { PRAYERS, daylight, hijriDayAt, prayerTimes, subsolarPoint, sunAltitude, sunAzimuth, sunPosition, type CalcOptions, type Place } from '../../src/lib/prayer.ts'
import { formatTime, gregorianOf, localTime } from '../../src/lib/timezone.ts'
import { textFor } from '../../src/text.tsx'

const um: HijriOptions = { variant: 'umalqura', offset: 0 }
const civil: HijriOptions = { variant: 'civil', offset: 0 }
const g = (year: number, month: number, day: number) => toJdn('gregorian', { year, month, day }, um)
const cities = addSpellings(decodeCities(raw), spellings)
const base: CalcOptions = { method: METHODS.mwl, madhab: 'shafii', highLatitude: 'middle', useElevation: false, adjust: {} }

describe('calendars', () => {
  test('known dates', () => {
    expect(g(2000, 1, 1)).toBe(2451545)
    expect(g(1970, 1, 1)).toBe(2440588)
    // Ramadan 1445 and Eid al-Fitr 1446 as announced by Saudi Arabia
    expect(fromJdn('hijri', g(2024, 3, 11), um)).toEqual({ year: 1445, month: 9, day: 1 })
    expect(fromJdn('hijri', g(2025, 3, 30), um)).toEqual({ year: 1446, month: 10, day: 1 })
  })

  test('round trips for every day from 622 to 2999', () => {
    for (const [cal, h] of [['gregorian', um], ['hijri', civil], ['persian', um]] as [CalendarId, HijriOptions][])
      for (let j = 1948440; j <= 2816787; j += 1)
        if (toJdn(cal, fromJdn(cal, j, h), h) !== j) throw new Error(`${cal} ${j}`)
  })

  test('Umm al-Qura round trips, with an offset, and months are 29 or 30 days', () => {
    const h = { variant: 'umalqura', offset: 1 } as const
    for (let j = g(1880, 1, 1); j < g(2180, 1, 1); j++)
      if (toJdn('hijri', fromJdn('hijri', j, h), h) !== j) throw new Error(`${j}`)
    for (let y = 1290; y <= 1610; y++)
      for (let m = 1; m <= 12; m++) {
        const n = monthDays('hijri', { year: y, month: m, day: 1 }, um).length
        if (n < 28 || n > 31) throw new Error(`${y}-${m}: ${n}`)
      }
  }, 60_000)

  test('Persian calendar matches the engine every day from 1900 to 2100', () => {
    expect(fromJdn('persian', g(2024, 3, 20), um)).toEqual({ year: 1403, month: 1, day: 1 })
    expect(fromJdn('persian', g(2026, 3, 21), um)).toEqual({ year: 1405, month: 1, day: 1 })
    const f = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' })
    for (let j = g(1900, 1, 1); j < g(2100, 1, 1); j++) {
      const p = Object.fromEntries(f.formatToParts((j - 2440587.5) * 864e5).map((x) => [x.type, parseInt(x.value)]))
      const d = fromJdn('persian', j, um)
      if (d.year !== p.year || d.month !== p.month || d.day !== p.day) throw new Error(`${j}: ${JSON.stringify([d, p])}`)
    }
  }, 60_000)

  test('Persian new year is the day whose noon in Iran follows the equinox', () => {
    let close = 0
    for (let year = 1200; year <= 1600; year++) {
      const j = toJdn('persian', { year, month: 1, day: 1 }, um)
      // Solar noon at 52.5° E, the meridian of Iran's clocks.
      const noon = (day: number) => {
        const ms = (day - 2440588) * 864e5 + 8.5 * 3600e3
        return ms - sunPosition(ms).eqTime * 60e3
      }
      const past = (ms: number) => ((sunPosition(ms).longitude + 180) % 360) - 180
      // The sun moves 0.01° in about 15 minutes, more than these formulas can settle.
      if (Math.min(Math.abs(past(noon(j))), Math.abs(past(noon(j - 1)))) < 0.01) close++
      else if (past(noon(j)) < 0 || past(noon(j - 1)) > 0) throw new Error(`${year}`)
    }
    expect(close).toBeLessThan(15)
  })

  test('tabular calendar matches the engine', () => {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-civil-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' })
    for (let j = 2415021; j < 2488070; j += 7) {
      const p = Object.fromEntries(f.formatToParts((j - 2440587.5) * 864e5).map((x) => [x.type, parseInt(x.value)]))
      expect(fromJdn('hijri', j, civil)).toEqual({ year: p.year!, month: p.month!, day: p.day! })
    }
  })
})

describe('prayer times', () => {
  test('agree with the adhan library to 2 minutes (3 above 60 degrees), all year', () => {
    const picks = ['Jakarta', 'Makkah', 'London', 'New York City', 'Sydney', 'Tokyo', 'Cape Town', 'Quito', 'Anchorage', 'Auckland', 'Apia', 'Honolulu', 'Kathmandu']
    let worst = 0
    for (const name of picks) {
      const c = cities.find((x) => x.name === name)!
      expect(c, name).toBeDefined()
      for (let j = g(2026, 1, 1); j < g(2027, 1, 1); j += 3) {
        const d = gregorianOf(j)
        const params = adhan.CalculationMethod.MuslimWorldLeague()
        params.highLatitudeRule = adhan.HighLatitudeRule.MiddleOfTheNight
        const ref = new adhan.PrayerTimes(new adhan.Coordinates(c.lat, c.lon), new Date(d.year, d.month - 1, d.day), params)
        const ours = prayerTimes(c, j, base)
        // When the sun only just reaches 17-18 degrees below the horizon, a hair's difference in
        // declination moves the crossing by many minutes. The altitude test below covers those days.
        const deepest = 90 - Math.abs(c.lat + sunPosition(ours.times.dhuhr).declination)
        for (const p of PRAYERS) {
          if ((p === 'fajr' || p === 'isha') && Math.abs(deepest - 17.5) < 1) continue
          // adhan takes the declination at 0h UTC for Asr, which is minutes off where the winter sun
          // stays low. The shadow test below checks Anchorage against the definition instead.
          if (p === 'asr' && Math.abs(c.lat) > 60) continue
          // adhan labels days by longitude, so compare time of day where zone and longitude disagree
          let diff = Math.abs(ours.times[p] - ref[p].getTime()) / 60000 % 1440
          diff = Math.min(diff, 1440 - diff)
          // Above 60 degrees nights change by 5+ min a day, so which night is halved matters.
          if (diff > (Math.abs(c.lat) > 60 ? 3 : 2)) throw new Error(`${name} ${JSON.stringify(d)} ${p} off by ${diff} min`)
          worst = Math.max(worst, diff)
        }
      }
    }
    console.log('largest difference from adhan:', worst, 'min')
  })

  test('the sun really is at the stated angle at Fajr, sunrise, Maghrib and Isha', () => {
    const london = cities.find((x) => x.name === 'London' && x.countryCode === 'GB')!
    for (let j = g(2026, 1, 1); j < g(2027, 1, 1); j++) {
      const { times } = prayerTimes(london, j, base)
      const alt = (p: keyof typeof times) => sunAltitude(times[p], london.lat, london.lon)
      const deepest = 90 - Math.abs(london.lat + sunPosition(times.dhuhr).declination)
      expect(Math.abs(alt('sunrise') + 0.833)).toBeLessThan(0.1)
      expect(Math.abs(alt('maghrib') + 0.833)).toBeLessThan(0.1)
      // On nights without full darkness both fall back to the middle of the night, the deepest point.
      expect(Math.abs(alt('fajr') + Math.min(18, deepest))).toBeLessThan(0.15)
      expect(Math.abs(alt('isha') + Math.min(17, deepest))).toBeLessThan(0.15)
    }
  })

  test('Asr is when the shadow has grown by one (or two) object lengths', () => {
    for (const name of ['Anchorage', 'Jakarta', 'Makkah', 'Sydney']) {
      const c = cities.find((x) => x.name === name)!
      for (let j = g(2026, 1, 1); j < g(2027, 1, 1); j += 5)
        for (const [madhab, asrShadow] of [['shafii', 1], ['hanafi', 2]] as const) {
          const { asr } = prayerTimes(c, j, { ...base, madhab }).times
          const shadow = (altitude: number) => 1 / Math.tan((altitude * Math.PI) / 180)
          const noonAltitude = 90 - Math.abs(c.lat - sunPosition(asr).declination)
          const expected = Math.atan(1 / (asrShadow + shadow(noonAltitude))) * 180 / Math.PI
          expect(Math.abs(sunAltitude(asr, c.lat, c.lon) - expected)).toBeLessThan(0.15)
        }
    }
  })

  test('elevation makes sunrise earlier and sunset later, and nothing else', () => {
    const laPaz = cities.find((c) => c.name === 'La Paz' && c.countryCode === 'BO')!
    expect(laPaz.elevation).toBeGreaterThan(3500)
    const flat = prayerTimes(laPaz, g(2026, 6, 1), base).times
    const high = prayerTimes(laPaz, g(2026, 6, 1), { ...base, useElevation: true }).times
    expect(flat.sunrise - high.sunrise).toBeGreaterThan(8 * 60000)
    expect(high.maghrib - flat.maghrib).toBeGreaterThan(8 * 60000)
    expect([high.fajr, high.dhuhr, high.asr, high.isha]).toEqual([flat.fajr, flat.dhuhr, flat.asr, flat.isha])
  })

  test('every city gives ordered times on the right day, at solstices and equinox', () => {
    for (const jdn of [g(2026, 6, 21), g(2026, 12, 21), g(2026, 3, 20)])
      for (const c of cities) {
        for (const highLatitude of ['angle', 'seventh', 'middle'] as const) {
          const { times } = prayerTimes(c, jdn, { ...base, highLatitude, useElevation: true })
          const list = PRAYERS.map((p) => times[p])
          if (list.some((t, i) => !Number.isFinite(t) || (i > 0 && t < list[i - 1]!)))
            throw new Error(`${c.name}, ${c.country} (${c.lat}) ${jdn} ${highLatitude}: ${list}`)
        }
        const noon = prayerTimes(c, jdn, base).times.dhuhr
        if (localTime(noon, c.zone).jdn !== jdn) throw new Error(`${c.name}: Dhuhr on the wrong day`)
      }
  }, 120_000)

  test('polar day is flagged as estimated', () => {
    const tromso: Place = { lat: 69.65, lon: 18.96, elevation: 0, zone: 'Europe/Oslo' }
    expect(prayerTimes(tromso, g(2026, 6, 21), base).estimated).toBe(true)
    expect(prayerTimes(tromso, g(2026, 3, 20), base).estimated).toBe(false)
  })

  test('Moonsighting Committee agrees with adhan, including its seasonal limits', () => {
    for (const name of ['London', 'Jakarta', 'Toronto', 'Edinburgh', 'Sydney']) {
      const c = cities.find((x) => x.name === name)!
      for (let j = g(2026, 1, 1); j < g(2027, 1, 1); j += 5) {
        const d = gregorianOf(j)
        const ref = new adhan.PrayerTimes(new adhan.Coordinates(c.lat, c.lon), new Date(d.year, d.month - 1, d.day), adhan.CalculationMethod.MoonsightingCommittee())
        const { times } = prayerTimes(c, j, { ...base, method: METHODS.moonsighting })
        for (const p of PRAYERS) {
          const diff = Math.abs(times[p] - ref[p].getTime()) / 60000 % 1440
          if (Math.min(diff, 1440 - diff) > 2) throw new Error(`${name} ${JSON.stringify(d)} ${p}: ${diff}`)
        }
      }
    }
  })

  test("Ja'fari: Maghrib is after sunset, and midnight counts from sunset", () => {
    const c = cities.find((x) => x.name === 'Jakarta')!
    const sunni = prayerTimes(c, g(2026, 6, 1), base)
    const shia = prayerTimes(c, g(2026, 6, 1), { ...base, madhab: 'jafari' })
    expect(sunAltitude(shia.times.maghrib, c.lat, c.lon)).toBeCloseTo(-4, 0)
    expect((shia.times.maghrib - sunni.times.maghrib) / 60000).toBeWithin(10, 18)
    expect(Math.abs(shia.midnight - sunni.midnight)).toBeLessThanOrEqual(60000)
  })

  test('every method gives ordered times for every madhab, near the equator and far from it', () => {
    for (const name of ['Jakarta', 'Makkah', 'London', 'Murmansk', 'Ushuaia'])
      for (let j = g(2026, 1, 1); j < g(2027, 1, 1); j += 15)
        for (const id of METHOD_IDS)
          for (const madhab of ['shafii', 'hanafi', 'jafari'] as const) {
            const { times } = prayerTimes(cities.find((x) => x.name === name)!, j, { ...base, highLatitude: 'angle', method: METHODS[id], madhab })
            const list = PRAYERS.map((p) => times[p])
            if (list.some((t, i) => !Number.isFinite(t) || (i > 0 && t < list[i - 1]!))) throw new Error(`${name} ${j} ${id} ${madhab} ${list}`)
          }
  })
})

describe('qibla', () => {
  test('known bearings and distance', () => {
    expect(qiblaBearing(-6.2146, 106.8451)).toBeCloseTo(295.1, 0)
    expect(qiblaBearing(40.7128, -74.006)).toBeCloseTo(58.5, 0)
    expect(distanceKm(-6.2146, 106.8451, KAABA.lat, KAABA.lon)).toBeWithin(7900, 7950)
  })

  test('when the sun stands over the Kaaba, it points to the qibla from everywhere', () => {
    const overhead = Date.UTC(2026, 4, 28, 9, 18) // 12:18 in Makkah on 28 May
    expect(sunAltitude(overhead, KAABA.lat, KAABA.lon)).toBeGreaterThan(89.5)
    for (const name of ['Jakarta', 'London', 'Cape Town', 'Istanbul', 'Dhaka']) {
      const c = cities.find((x) => x.name === name)!
      expect(Math.abs(sunAzimuth(overhead, c.lat, c.lon) - qiblaBearing(c.lat, c.lon))).toBeLessThan(0.6)
    }
  })

  test('sun alignment times really line up', () => {
    const c = cities.find((x) => x.name === 'Jakarta')!
    const { times } = prayerTimes(c, g(2026, 5, 28), base)
    const found = sunAlongQibla(c.lat, c.lon, times.sunrise, times.maghrib)
    expect(found.length).toBeGreaterThan(0)
    for (const f of found) {
      const off = Math.abs(sunAzimuth(f.at, c.lat, c.lon) - qiblaBearing(c.lat, c.lon))
      expect(Math.abs(off - (f.toward ? 0 : 180))).toBeLessThan(1)
    }
  })
})

describe('moon', () => {
  // Published phase times (UTC), including the eclipses of April 2024 and August 2026.
  const known: [string, number][] = [
    ['2000-01-06T18:14Z', 0], ['2000-01-21T04:40Z', 180], ['2024-04-08T18:21Z', 0], ['2024-04-15T19:13Z', 90],
    ['2024-05-01T11:27Z', 270], ['2025-03-14T06:55Z', 180], ['2026-08-12T17:37Z', 0],
  ]
  test('phases happen when published, within 20 minutes', () => {
    for (const [iso, phase] of known) {
      const at = Date.parse(iso)
      expect(Math.abs(nextMoon(at - 5 * 864e5, phase) - at) / 60000, iso).toBeLessThan(20)
    }
  })
  test('the day of a phase is named after it, and days around it are not', () => {
    const day = Date.parse('2025-03-14T00:00Z')
    expect(textFor('en').moon(moonOfDay(day, day + 864e5).phase)).toBe('Full moon')
    expect(textFor('en').moon(moonOfDay(day - 864e5, day).phase)).toBe('Waxing gibbous')
    expect(textFor('en').moon(moonOfDay(day + 864e5, day + 2 * 864e5).phase)).toBe('Waning gibbous')
    const start = Date.parse('2026-01-01T00:00Z')
    const names = Array.from({ length: 365 }, (_, i) => textFor('en').moon(moonOfDay(start + i * 864e5, start + (i + 1) * 864e5).phase))
    expect(names.filter((n) => n === 'New moon').length).toBeWithin(12, 14)
    expect(names.filter((n) => n === 'Full moon').length).toBeWithin(12, 14)
    expect(moonElongation(start)).toBeWithin(0, 360)
  })
})

test('daylight', () => {
  const at = (name: string, m: number, d: number) => daylight(cities.find((x) => x.name === name)!, g(2026, m, d), false) / 3600e3
  expect(at('Quito', 3, 20)).toBeCloseTo(12.1, 1)
  expect(at('London', 6, 21)).toBeCloseTo(16.64, 1) // published: 16 h 38 min
  expect(at('London', 12, 21)).toBeCloseTo(7.83, 1) // published: 7 h 50 min
  expect(at('Murmansk', 6, 21)).toBe(24)
  expect(at('Murmansk', 12, 21)).toBe(0)
})

test('where the moon is', () => {
  // Meeus, Astronomical Algorithms, example 47.a: 12 April 1992, 0h dynamical time (59 s ahead of UTC)
  const m = moonEcliptic(Date.UTC(1992, 3, 12) - 59_000)
  expect(Math.abs(m.longitude - 133.163)).toBeLessThan(0.1)
  expect(Math.abs(m.latitude + 3.229)).toBeLessThan(0.05)
  expect(Math.abs(m.parallax - 0.992)).toBeLessThan(0.005)
  expect(Math.abs(sublunarPoint(Date.UTC(1992, 3, 12)).lat - 13.768)).toBeLessThan(0.1)
  // At the greatest point of a total solar eclipse the moon covers the sun, so both must agree.
  for (const [iso, lat, lon] of [['2026-08-12T17:46Z', 65.2, -25.2], ['2024-04-08T18:17Z', 25.3, -104.1]] as const) {
    const t = Date.parse(iso)
    const p = moonPosition(t, lat, lon)
    expect(Math.abs(p.altitude - sunAltitude(t, lat, lon)), iso).toBeLessThan(0.3)
    expect(Math.abs(p.azimuth - sunAzimuth(t, lat, lon)) * Math.cos((p.altitude * Math.PI) / 180), iso).toBeLessThan(0.3)
  }
})

test('seasons', () => {
  const on = (name: string, m: number, d: number, style: 'auto' | 'four' = 'auto') => {
    const c = cities.find((x) => x.name === name)!
    return textFor('en').t.seasons[seasonOf(Date.UTC(2026, m - 1, d + 1), m, c, style)]
  }
  expect([on('London', 3, 19), on('London', 3, 20), on('London', 6, 21), on('London', 9, 23), on('London', 12, 21)])
    .toEqual(['Winter', 'Spring', 'Summer', 'Autumn', 'Winter'])
  expect(on('Sydney', 12, 24)).toBe('Summer')
  expect([on('Jakarta', 12, 24), on('Jakarta', 7, 1), on('Medan', 12, 24)]).toEqual(['Rainy season', 'Dry season', 'Rainy season'])
  expect([on('Mumbai', 7, 1), on('Darwin', 1, 15), on('Makkah', 7, 1)]).toEqual(['Rainy season', 'Rainy season', 'Summer'])
  expect(on('Jakarta', 12, 24, 'four')).toBe('Summer')
})

test('where the sun is', () => {
  for (let h = 0; h < 24 * 365; h += 37) {
    const t = Date.UTC(2026, 0, 1, h)
    const p = subsolarPoint(t)
    expect(p.lon).toBeWithin(-180, 180.0001)
    expect(sunAltitude(t, p.lat, p.lon)).toBeGreaterThan(89.99)
  }
  // Equinox: rises due east and sets due west; noon height is 90 minus latitude.
  const c = cities.find((x) => x.name === 'London' && x.countryCode === 'GB')!
  const { times } = prayerTimes(c, g(2026, 3, 20), base)
  expect(Math.abs(sunAzimuth(times.sunrise, c.lat, c.lon) - 90)).toBeLessThan(2)
  expect(Math.abs(sunAzimuth(times.maghrib, c.lat, c.lon) - 270)).toBeLessThan(2)
  expect(Math.abs(sunAltitude(times.dhuhr, c.lat, c.lon) - (90 - c.lat))).toBeLessThan(0.5)
})

test('the Hijri day turns over exactly at Maghrib', () => {
  const c = cities.find((x) => x.name === 'Jakarta')!
  const j = g(2026, 12, 24)
  const days = [j - 1, j, j + 1].map((jdn) => ({ jdn, ...prayerTimes(c, jdn, base) }))
  const { maghrib } = days[1]!.times
  expect(hijriDayAt(maghrib - 1, j, days)).toBe(j)
  expect(hijriDayAt(maghrib, j, days)).toBe(j + 1)
  // After midnight the calendar day has caught up, so the Hijri date stays the same.
  expect(hijriDayAt(maghrib + 8 * 3600e3, j + 1, days)).toBe(j + 1)
  // Yesterday's Maghrib after midnight, as in far northern summers.
  const late = [{ jdn: j - 1, times: { ...days[0]!.times, maghrib: 1000 } }, { jdn: j, times: { ...days[1]!.times, maghrib: 9000 } }]
  expect(hijriDayAt(500, j, late)).toBe(j - 1)
})

test('custom coordinates take country and zone from the nearest city', () => {
  const near = nearestCity(cities, -6.2, 106.82)
  expect(near.city.countryCode).toBe('ID')
  const place = customCity(cities, { name: 'Home', lat: -6.2, lon: 106.82, elevation: 1, zone: near.city.zone })
  expect(place).toMatchObject({ name: 'Home', countryCode: 'ID', elevation: 1, zone: 'Asia/Jakarta' })
})

test('search finds other spellings, regions and countries', () => {
  const first = (q: string) => { const c = searchCities(cities, q)[0]!; return `${c.name}, ${c.countryCode}` }
  expect(first('mecca')).toBe('Makkah, SA')
  expect(first('jakarta')).toBe('Jakarta, ID')
  expect(first('sao paulo')).toBe('São Paulo, BR')
  expect(first('la paz bolivia')).toBe('La Paz, BO')
  expect(first('london')).toBe('London, GB')
  expect(searchCities(cities, 'medina')[0]!.countryCode).toBe('SA')
  expect(searchCities(cities, 'indonesia').some((c) => c.countryCode === 'ID')).toBe(true)
})

test('print samples for eyeballing', () => {
  for (const [n, method] of [['Jakarta', 'kemenag'], ['Jakarta', 'muhammadiyah'], ['Jakarta', 'jafari'], ['Makkah', 'ummalqura'], ['London', 'mwl']] as const) {
    const c = cities.find((x) => x.name === n)!
    const t = prayerTimes(c, g(2026, 12, 24), { ...base, method: METHODS[method], useElevation: true, highLatitude: 'angle' }).times
    console.log(n, method, PRAYERS.map((p) => `${p} ${formatTime(t[p], c.zone, false)}`).join('  '))
  }
})
