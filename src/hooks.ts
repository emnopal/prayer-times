/** What the app shows: the city list, and calculations that are kept until something in them changes. */
import { useEffect, useMemo, useState } from 'preact/compat'
import { fromJdn, type HijriOptions } from './lib/calendars.ts'
import { loadCities, loadSpellings, searchCities, type City } from './lib/cities.ts'
import { METHODS, METHOD_IDS } from './lib/methods.ts'
import { daylight, prayerTimes, type CalcOptions } from './lib/prayer.ts'
import type { Text } from './text.tsx'

export function useNow(everyMs: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}

interface Loaded<T> { data?: T; isError?: boolean }

/** Loads a value once for the whole app. `after` waits for something that the value needs. */
function shared<T, A>(load: (after: A) => Promise<T>) {
  let now: Loaded<T> = {}
  let pending: Promise<void> | undefined
  return function useShared(after: A | undefined): Loaded<T> {
    const [state, setState] = useState(now)
    useEffect(() => {
      if (after === undefined || now.data) return
      let here = true
      pending ??= load(after).then(
        (data) => { now = { data } },
        (error: unknown) => {
          console.error(error)
          now = { isError: true }
          // The next view that needs it tries again.
          pending = undefined
        },
      )
      void pending.then(() => here && setState(now))
      return () => { here = false }
    }, [after])
    return now.data ? now : state
  }
}

const useList = shared<City[], true>(loadCities)
export const useCities = () => useList(true)

/**
 * The other spellings of the cities. App.tsx asks for them as soon as there are cities, so that a search
 * finds them even when the connection is lost after that.
 */
export const useSpellings = shared<City[], City[]>(loadSpellings)

/** Finds cities by name at once, and by their other spellings when those have loaded. Without a term, the largest of a country. */
export function useCitySearch(term: string, countryCode: string, { country }: Text) {
  const { data: cities } = useCities()
  const { data: spelled, isError = false } = useSpellings(cities)
  const list = spelled ?? cities
  const data = useMemo(() => {
    if (!list) return []
    // By its code: a search for "India" also finds Indianapolis.
    return term ? searchCities(list, term, undefined, country) : searchCities(list.filter((c) => c.countryCode === countryCode), '')
  }, [list, term, countryCode, country])
  return { data, isPending: !spelled && !isError, isError }
}

/**
 * The result of a calculation, worked out again only when `key` changes. The objects in the key are new at each
 * render, so they are compared by what is in them.
 */
function useCalculated<T>(key: unknown[], calculate: () => T): Loaded<T> {
  const text = JSON.stringify(key)
  return useMemo(() => {
    try {
      return { data: calculate() }
    } catch (error) {
      console.error(error)
      return { isError: true }
    }
    // The text stands for everything that the calculation uses.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [text])
}

const placeKey = ({ lat, lon, elevation, zone }: City) => [lat, lon, elevation, zone]

/** Prayer times for a run of days, given as Julian Day Numbers. */
export const usePrayerDays = (city: City, days: number[], calc: CalcOptions, hijri: HijriOptions) =>
  useCalculated([placeKey(city), days[0], days.length, calc, hijri], () =>
    days.map((jdn) => ({
      jdn,
      ...prayerTimes(city, jdn, calc, fromJdn('hijri', jdn, hijri).month === 9),
      daylight: daylight(city, jdn, calc.useElevation),
    })))

/** One day's times under every published method. */
export const useMethodComparison = (city: City, jdn: number, calc: CalcOptions, hijri: HijriOptions) =>
  useCalculated([placeKey(city), jdn, calc, hijri], () => {
    const ramadan = fromJdn('hijri', jdn, hijri).month === 9
    return METHOD_IDS.map((id) => ({ id, ...prayerTimes(city, jdn, { ...calc, method: METHODS[id] }, ramadan) }))
  })
