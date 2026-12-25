/** Qibla direction from coordinates alone: spherical trigonometry, no sensors and no network. */
import { sunAltitude, sunAzimuth } from './prayer.ts'

export const KAABA = { lat: 21.4225, lon: 39.8262 }
const EARTH_RADIUS_KM = 6371.0088
const rad = Math.PI / 180

/** Start of the shortest path to the Kaaba, in degrees clockwise from true north. */
export function qiblaBearing(lat: number, lon: number) {
  const dLon = (KAABA.lon - lon) * rad
  const y = Math.sin(dLon)
  const x = Math.cos(lat * rad) * Math.tan(KAABA.lat * rad) - Math.sin(lat * rad) * Math.cos(dLon)
  return (Math.atan2(y, x) / rad + 360) % 360
}

/** Great-circle distance (haversine). */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

/**
 * Moments between two instants when the sun stands exactly toward the qibla (toward: true),
 * or exactly opposite, so that shadows point to it (toward: false).
 */
export function sunAlongQibla(lat: number, lon: number, from: number, to: number) {
  const bearing = qiblaBearing(lat, lon)
  const off = (ms: number, target: number) => ((sunAzimuth(ms, lat, lon) - target + 540) % 360) - 180
  const found: { at: number; toward: boolean }[] = []
  const MINUTE = 60_000
  for (const toward of [true, false]) {
    const target = toward ? bearing : (bearing + 180) % 360
    for (let t = from; t < to; t += MINUTE) {
      const a = off(t, target)
      const b = off(t + MINUTE, target)
      // A sign change is a crossing, unless it is the jump between -180 and 180.
      // Near the zenith the sun's direction swings too fast to be of use.
      if (a * b <= 0 && Math.abs(a - b) < 90 && sunAltitude(t, lat, lon) < 80)
        found.push({ at: t + (MINUTE * Math.abs(a)) / (Math.abs(a - b) || 1), toward })
    }
  }
  return found.toSorted((a, b) => a.at - b.at)
}

const COMPASS = ['north', 'northEast', 'east', 'southEast', 'south', 'southWest', 'west', 'northWest'] as const
export const compassPoint = (degrees: number) => COMPASS[Math.round(degrees / 45) % 8]!
