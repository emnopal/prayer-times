/** The season on a given day, from the sun's position and where you are. */
import { sunPosition } from './prayer.ts'

export type SeasonStyle = 'auto' | 'four' | 'tropical'

const FOUR = ['Spring', 'Summer', 'Autumn', 'Winter'] as const
const TROPIC = 23.44
/** Desert countries reaching into the tropics, where rainy and dry seasons don't describe the year. */
const ARID = new Set(['SA', 'YE', 'OM', 'AE', 'QA', 'EG', 'LY', 'DZ', 'EH'])

/** Between equinoxes and solstices; the southern hemisphere is half a year apart. */
function fourSeasons(ms: number, lat: number) {
  return FOUR[(Math.floor(sunPosition(ms).longitude / 90) + (lat < 0 ? 2 : 0)) % 4]!
}

/**
 * Tropical rain broadly follows the sun: roughly May to October north of the equator and
 * November to April south of it. This is the typical pattern, not a forecast.
 */
function tropicalSeason(month: number, lat: number, countryCode: string) {
  const northernSummer = month >= 5 && month <= 10
  // Indonesia's monsoon calendar is shared across the equator.
  if (countryCode === 'ID') return northernSummer ? 'Dry season' : 'Rainy season'
  if (Math.abs(lat) < 5) return 'Tropical, no main season'
  return northernSummer === lat > 0 ? 'Rainy season' : 'Dry season'
}

/** `ms` is the end of the day, so an equinox or solstice counts from the day it happens. */
export function seasonOf(ms: number, month: number, place: { lat: number; countryCode: string }, style: SeasonStyle) {
  const tropical = style === 'tropical' || (style === 'auto' && Math.abs(place.lat) < TROPIC && !ARID.has(place.countryCode))
  return tropical ? tropicalSeason(month, place.lat, place.countryCode) : fourSeasons(ms, place.lat)
}
