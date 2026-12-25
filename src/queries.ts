import { QueryClient, keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { fromJdn, type HijriOptions } from './lib/calendars.ts'
import { loadCities, searchCities, type City } from './lib/cities.ts'
import { METHODS, METHOD_IDS } from './lib/methods.ts'
import { daylight, prayerTimes, type CalcOptions } from './lib/prayer.ts'
import type { Text } from './text.tsx'

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Everything is computed locally: run without a connection, and never refetch,
        // because the same inputs always give the same answer.
        networkMode: 'always',
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: false,
      },
    },
  })

const placeKey = ({ lat, lon, elevation, zone }: City) => ({ lat, lon, elevation, zone })

const citiesQuery = queryOptions({ queryKey: ['cities'], queryFn: loadCities, gcTime: Infinity })
export const useCities = () => useQuery(citiesQuery)

export const useCitySearch = (term: string, { language, country }: Text) =>
  useQuery({
    queryKey: ['city-search', term.trim(), language],
    queryFn: async ({ client }) => searchCities(await client.ensureQueryData(citiesQuery), term, undefined, country),
    placeholderData: keepPreviousData,
  })

/** Prayer times for a run of days, given as Julian Day Numbers. */
export const usePrayerDays = (city: City, days: number[], calc: CalcOptions, hijri: HijriOptions) =>
  useQuery({
    queryKey: ['prayer-times', placeKey(city), days[0], days.length, calc, hijri],
    queryFn: () =>
      days.map((jdn) => ({
        jdn,
        ...prayerTimes(city, jdn, calc, fromJdn('hijri', jdn, hijri).month === 9),
        daylight: daylight(city, jdn, calc.useElevation),
      })),
    placeholderData: keepPreviousData,
  })

/** One day's times under every published method. */
export const useMethodComparison = (city: City, jdn: number, calc: CalcOptions, hijri: HijriOptions) =>
  useQuery({
    queryKey: ['method-comparison', placeKey(city), jdn, calc, hijri],
    queryFn: () => {
      const ramadan = fromJdn('hijri', jdn, hijri).month === 9
      return METHOD_IDS.map((id) => ({ id, ...prayerTimes(city, jdn, { ...calc, method: METHODS[id] }, ramadan) }))
    },
    placeholderData: keepPreviousData,
  })
