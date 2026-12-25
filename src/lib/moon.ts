/**
 * Moon phases and position. Main terms of the lunar theory in Meeus, "Astronomical Algorithms", ch. 47;
 * good to about 0.1 degrees, so phase times land within some 15 minutes.
 */
import { sunPosition } from './prayer.ts'

const DAY = 86_400_000
const rad = Math.PI / 180
const mod = (a: number, n: number) => ((a % n) + n) % n
/** Average degrees the moon gains on the sun per day. */
const DAILY_GAIN = 12.190749

/** Coefficients in degrees for sin(D·a + M·b + M'·c + F·d). */
const LONGITUDE: [number, number, number, number, number][] = [
  [6.288774, 0, 0, 1, 0], [1.274027, 2, 0, -1, 0], [0.658314, 2, 0, 0, 0], [0.213618, 0, 0, 2, 0],
  [-0.185116, 0, 1, 0, 0], [-0.114332, 0, 0, 0, 2], [0.058793, 2, 0, -2, 0], [0.057066, 2, -1, -1, 0],
  [0.053322, 2, 0, 1, 0], [0.045758, 2, -1, 0, 0], [-0.040923, 0, 1, -1, 0], [-0.03472, 1, 0, 0, 0],
  [-0.030383, 0, 1, 1, 0], [0.015327, 2, 0, 0, -2], [0.010675, 4, 0, -1, 0], [0.010034, 0, 0, 3, 0],
]

const LATITUDE: typeof LONGITUDE = [
  [5.128122, 0, 0, 0, 1], [0.280602, 0, 0, 1, 1], [0.277693, 0, 0, 1, -1], [0.173237, 2, 0, 0, -1],
  [0.055413, 2, 0, -1, 1], [0.046271, 2, 0, -1, -1], [0.032573, 2, 0, 0, 1], [0.017198, 0, 0, 2, 1],
  [0.009266, 2, 0, 1, -1], [0.008822, 0, 0, 2, -1],
]

/** Ecliptic longitude and latitude seen from the Earth's centre, and horizontal parallax, in degrees. */
export function moonEcliptic(ms: number) {
  const t = (ms / DAY + 2_440_587.5 - 2_451_545) / 36525
  const D = (297.8501921 + 445267.1114034 * t) * rad
  const M = (357.5291092 + 35999.0502909 * t) * rad
  const Mp = (134.9633964 + 477198.8675055 * t) * rad
  const F = (93.272095 + 483202.0175233 * t) * rad
  const sum = (terms: typeof LONGITUDE) =>
    terms.reduce((total, [k, d, m, mp, f]) => total + k * Math.sin(d * D + m * M + mp * Mp + f * F), 0)
  return {
    longitude: mod(218.3164477 + 481267.88123421 * t + sum(LONGITUDE), 360),
    latitude: sum(LATITUDE),
    parallax:
      0.950724 + 0.051818 * Math.cos(Mp) + 0.009531 * Math.cos(2 * D - Mp) +
      0.007843 * Math.cos(2 * D) + 0.002824 * Math.cos(2 * Mp),
  }
}

/** The point on Earth where the moon is straight overhead. */
export function sublunarPoint(ms: number) {
  const days = ms / DAY + 2_440_587.5 - 2_451_545
  const { longitude, latitude } = moonEcliptic(ms)
  const eps = (23.4392911 - (0.0130042 * days) / 36525) * rad
  const l = longitude * rad
  const b = latitude * rad
  const declination = Math.asin(Math.sin(b) * Math.cos(eps) + Math.cos(b) * Math.sin(eps) * Math.sin(l))
  const rightAscension = Math.atan2(Math.sin(l) * Math.cos(eps) - Math.tan(b) * Math.sin(eps), Math.cos(l))
  const siderealTime = 280.46061837 + 360.98564736629 * days
  return { lat: declination / rad, lon: mod(rightAscension / rad - siderealTime + 180, 360) - 180 }
}

/** Height above the horizon and compass direction of the moon, for someone at lat, lon. */
export function moonPosition(ms: number, lat: number, lon: number) {
  const under = sublunarPoint(ms)
  const h = (lon - under.lon) * rad
  const d = under.lat * rad
  const p = lat * rad
  const altitude = Math.asin(Math.max(-1, Math.min(1, Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h))))
  return {
    // The moon is near enough that it looks lower from the surface than from the Earth's centre.
    altitude: altitude / rad - moonEcliptic(ms).parallax * Math.cos(altitude),
    azimuth: mod(Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(p) - Math.tan(d) * Math.cos(p)) / rad + 180, 360),
  }
}

/** Angle from the sun to the moon, 0-360: 0 new, 90 first quarter, 180 full, 270 last quarter. */
export const moonElongation = (ms: number) => mod(moonEcliptic(ms).longitude - sunPosition(ms).longitude, 360)

/** Lit share of the disc, 0-1. */
export const illumination = (elongation: number) => (1 - Math.cos(elongation * rad)) / 2

const PRINCIPAL = ['newMoon', 'firstQuarter', 'fullMoon', 'lastQuarter'] as const
const BETWEEN = ['waxingCrescent', 'waxingGibbous', 'waningGibbous', 'waningCrescent'] as const
export type MoonPhase = (typeof PRINCIPAL | typeof BETWEEN)[number]

/** The phase for a whole day: a principal phase on the day it happens, otherwise the stretch between. */
export function moonOfDay(start: number, end: number) {
  const a = moonElongation(start)
  const b = a + mod(moonElongation(end) - a, 360)
  const quarter = Math.floor(b / 90)
  const principal = quarter > Math.floor(a / 90)
  return {
    phase: principal ? PRINCIPAL[quarter % 4]! : BETWEEN[Math.floor(a / 90) % 4]!,
    principal,
    /** For drawing: exact on principal days, else the middle of the day. */
    elongation: principal ? (quarter % 4) * 90 : mod((a + b) / 2, 360),
  }
}

/** The next moment the moon reaches an elongation (0 for new, 180 for full). */
export function nextMoon(after: number, elongation: number) {
  let t = after + (mod(elongation - moonElongation(after), 360) / DAILY_GAIN) * DAY
  for (let i = 0; i < 6; i++) t += ((mod(elongation - moonElongation(t) + 180, 360) - 180) / DAILY_GAIN) * DAY
  return t
}
