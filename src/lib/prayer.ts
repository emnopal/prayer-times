/**
 * Prayer times from the position of the sun. Pure math: no network, no dependencies.
 * Solar position follows Meeus, "Astronomical Algorithms", as used by NOAA.
 */
import { zonedInstant } from './timezone.ts'
import type { Madhab, Method } from './methods.ts'

export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type PrayerName = (typeof PRAYERS)[number]

export interface Place {
  lat: number
  lon: number
  /** Metres above sea level. */
  elevation: number
  zone: string
}
export type HighLatitudeRule = 'angle' | 'seventh' | 'middle'
export interface CalcOptions {
  method: Method
  madhab: Madhab
  highLatitude: HighLatitudeRule
  useElevation: boolean
  /** The user's own corrections, in minutes. */
  adjust: Partial<Record<PrayerName, number>>
}
export interface PrayerDay {
  times: Record<PrayerName, number>
  imsak: number
  /** Midpoint of the night, up to the next Fajr. */
  midnight: number
  lastThird: number
  /** The sun does not rise or set here today; times are borrowed from latitude 48.5°. */
  estimated: boolean
}

const MIN = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000
const rad = Math.PI / 180
const sin = (d: number) => Math.sin(d * rad)
const cos = (d: number) => Math.cos(d * rad)
const tan = (d: number) => Math.tan(d * rad)
const mod = (a: number, n: number) => ((a % n) + n) % n
const clampUnit = (x: number) => Math.max(-1, Math.min(1, x))

/** Sun's declination and apparent longitude (degrees), and the equation of time (minutes). */
export function sunPosition(ms: number) {
  const t = (ms / DAY + 2_440_587.5 - 2_451_545) / 36525
  const L = mod(280.46646 + t * (36000.76983 + t * 0.0003032), 360)
  const M = 357.52911 + t * (35999.05029 - 0.0001537 * t)
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const center =
    sin(M) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    sin(2 * M) * (0.019993 - 0.000101 * t) +
    sin(3 * M) * 0.000289
  const omega = 125.04 - 1934.136 * t
  const lambda = L + center - 0.00569 - 0.00478 * sin(omega)
  const eps = 23.4392911 - t * (0.0130042 + t * (0.00000016 - t * 0.000000504)) + 0.00256 * cos(omega)
  const y = tan(eps / 2) ** 2
  const eqTime =
    (4 / rad) *
    (y * sin(2 * L) - 2 * e * sin(M) + 4 * e * y * sin(M) * cos(2 * L) -
      0.5 * y * y * sin(4 * L) - 1.25 * e * e * sin(2 * M))
  return { declination: Math.asin(sin(eps) * sin(lambda)) / rad, eqTime, longitude: mod(lambda, 360) }
}

/** Degrees the sun is past the local meridian, in -180..180. */
function hourAngle(ms: number, lon: number, eqTime: number) {
  const utcMinutes = mod(ms, DAY) / MIN
  return mod((utcMinutes + eqTime) / 4 + lon, 360) - 180
}

/** Compass direction of the sun, in degrees clockwise from true north. */
export function sunAzimuth(ms: number, lat: number, lon: number) {
  const { declination, eqTime } = sunPosition(ms)
  const h = hourAngle(ms, lon, eqTime)
  return mod(Math.atan2(sin(h), cos(h) * sin(lat) - tan(declination) * cos(lat)) / rad + 180, 360)
}

export function sunAltitude(ms: number, lat: number, lon: number) {
  const { declination, eqTime } = sunPosition(ms)
  const h = hourAngle(ms, lon, eqTime)
  return Math.asin(clampUnit(sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(h))) / rad
}

/** The point on Earth where the sun is straight overhead. */
export function subsolarPoint(ms: number) {
  const { declination, eqTime } = sunPosition(ms)
  return { lat: declination, lon: mod(-hourAngle(ms, 0, eqTime) + 180, 360) - 180 }
}

function solarNoon(near: number, lon: number) {
  let t = near
  for (let i = 0; i < 3; i++) t -= (hourAngle(t, lon, sunPosition(t).eqTime) / 15) * HOUR
  return t
}

/**
 * When the sun crosses an altitude before (side -1) or after (+1) solar noon.
 * The altitude may depend on declination (Asr). Undefined if it is never reached.
 */
function crossing(noon: number, side: 1 | -1, lat: number, lon: number, altitude: (decl: number) => number) {
  let t = noon
  for (let i = 0; i < 5; i++) {
    const { declination, eqTime } = sunPosition(t)
    const c = (sin(altitude(declination)) - sin(lat) * sin(declination)) / (cos(lat) * cos(declination))
    if (!(Math.abs(c) <= 1)) return undefined
    const target = side * (Math.acos(c) / rad)
    // First pass jumps from noon; later passes only nudge, so wrap to the nearest turn.
    const step = i === 0 ? target - hourAngle(t, lon, eqTime) : mod(target - hourAngle(t, lon, eqTime) + 180, 360) - 180
    t += (step / 15) * HOUR
  }
  return t
}

/** Refraction plus the sun's radius, plus how far the horizon dips when seen from a height. */
export const horizonAltitude = (elevation: number) => -(0.833 + 0.0347 * Math.sqrt(Math.max(0, elevation)))

/** Where the times come from when the sun doesn't both rise and set. */
export const FALLBACK_LATITUDE = 48.5
const NIGHT_PORTION: Record<HighLatitudeRule, (angle: number) => number> = {
  angle: (a) => a / 60,
  seventh: () => 1 / 7,
  middle: () => 1 / 2,
}

/**
 * Moonsighting Committee Worldwide: the longest that twilight is taken to last, in minutes,
 * by latitude and days since the winter solstice (the "general" shafaq).
 */
function seasonalTwilight(noon: number, lat: number, dawn: boolean) {
  const at = (perDegree: number) => 75 + (perDegree / 55) * Math.abs(lat)
  const [a, b, c, d] = dawn
    ? [at(28.65), at(19.44), at(32.74), at(48.1)]
    : [at(25.6), at(2.05), at(-9.21), at(6.14)]
  const yearStart = Date.UTC(new Date(noon).getUTCFullYear(), 0, 0)
  const day = mod(Math.floor((noon - yearStart) / DAY) + (lat >= 0 ? 10 : -172), 365)
  const points: [number, number][] = [[0, a], [91, b], [137, c], [183, d], [229, c], [275, b], [366, a]]
  const i = points.findIndex(([x]) => x > day)
  const [x0, y0] = points[i - 1]!
  const [x1, y1] = points[i]!
  return y0 + ((y1 - y0) * (day - x0)) / (x1 - x0)
}

export function prayerTimes(place: Place, jdn: number, opts: CalcOptions, isRamadan = false): PrayerDay {
  const { method } = opts
  const jafari = opts.madhab === 'jafari' || method.group === 'shia'
  const asrShadow = opts.madhab === 'hanafi' ? 2 : 1
  const { lon } = place
  let { lat } = place
  const horizon = horizonAltitude(opts.useElevation && !method.coversElevation ? place.elevation : 0)
  const noon = solarNoon(zonedInstant(jdn, 12, place.zone), lon)
  const at = (side: 1 | -1, altitude: number) => crossing(noon, side, lat, lon, () => altitude)

  let sunrise = at(-1, horizon)
  let sunset = at(1, horizon)
  const estimated = sunrise === undefined || sunset === undefined
  if (sunrise === undefined || sunset === undefined) {
    lat = Math.sign(lat) * FALLBACK_LATITUDE
    sunrise = at(-1, horizon)!
    sunset = at(1, horizon)!
  }
  const night = DAY - (sunset - sunrise)
  /** The longest twilight allowed, for nights when the angle comes too late or never. */
  const limit = (angle: number, dawn: boolean) => {
    if (!method.seasonal) return night * NIGHT_PORTION[opts.highLatitude](angle)
    const season = seasonalTwilight(noon, lat, dawn) * MIN
    return Math.abs(lat) >= 55 ? Math.min(season, night / 7) : season
  }

  const fajr = Math.max(at(-1, -method.fajr) ?? -Infinity, sunrise - limit(method.fajr, true))
  // Dhuhr starts once the sun has visibly left the meridian, about a minute after noon.
  const dhuhr = noon + MIN
  // Near the polar circles in winter the noon shadow is so long that Asr follows at once.
  const asr = Math.max(
    dhuhr,
    crossing(noon, 1, lat, lon, (d) => Math.atan(1 / (asrShadow + tan(Math.abs(lat - d)))) / rad) ?? dhuhr,
  )
  // Ja'fari: the redness overhead is gone when the sun is about 4 degrees down.
  const maghribAngle = method.maghrib ?? (jafari ? 4 : 0)
  const maghrib = (maghribAngle && at(1, -maghribAngle)) || sunset
  const isha =
    typeof method.isha === 'number'
      ? Math.max(maghrib, Math.min(at(1, -method.isha) ?? Infinity, sunset + limit(method.isha, false)))
      : maghrib + ((isRamadan && method.isha.ramadan) || method.isha.minutes) * MIN

  const raw: Record<PrayerName, number> = { fajr, sunrise, dhuhr, asr, maghrib, isha }
  const times = {} as Record<PrayerName, number>
  for (const p of PRAYERS) {
    const minutes = (method.margins?.[p] ?? 0) + (opts.adjust[p] ?? 0)
    times[p] = Math.round(raw[p] / MIN + minutes) * MIN
  }
  // Margins must not push one prayer past the next on extreme polar days.
  times.asr = Math.max(times.asr, times.dhuhr)
  times.isha = Math.max(times.isha, times.maghrib)

  // Tomorrow's Fajr is within a couple of minutes of today's, which is close enough here.
  const nightStart = jafari ? sunset : times.maghrib
  const nightLength = times.fajr + DAY - nightStart
  const roundMin = (ms: number) => Math.round(ms / MIN) * MIN
  return {
    times,
    imsak: times.fajr - 10 * MIN,
    midnight: roundMin(nightStart + nightLength / 2),
    lastThird: roundMin(nightStart + (nightLength * 2) / 3),
    estimated,
  }
}

/** Milliseconds from actual sunrise to sunset, before any method's margins. 0 or a full day near the poles. */
export function daylight(place: Place, jdn: number, useElevation: boolean) {
  const { lat, lon } = place
  const horizon = horizonAltitude(useElevation ? place.elevation : 0)
  const noon = solarNoon(zonedInstant(jdn, 12, place.zone), lon)
  const rise = crossing(noon, -1, lat, lon, () => horizon)
  const set = crossing(noon, 1, lat, lon, () => horizon)
  if (rise !== undefined && set !== undefined) return set - rise
  return sunAltitude(noon, lat, lon) > horizon ? DAY : 0
}

/**
 * The day (as JDN) whose Hijri date applies at this moment, if the Hijri day begins at Maghrib.
 * Checks yesterday too, because in far northern summers its Maghrib can fall after midnight.
 */
export function hijriDayAt(now: number, jdn: number, days: { jdn: number; times: PrayerDay['times'] }[]) {
  const maghrib = (d: number) => days.find((x) => x.jdn === d)?.times.maghrib
  if (now >= (maghrib(jdn) ?? Infinity)) return jdn + 1
  return now < (maghrib(jdn - 1) ?? -Infinity) ? jdn - 1 : jdn
}
