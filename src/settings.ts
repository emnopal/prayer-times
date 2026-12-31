import { useEffect, useLayoutEffect, useState } from 'preact/compat'
import type { HijriVariant } from './lib/calendars.ts'
import type { CustomPlace } from './lib/cities.ts'
import { MADHABS, METHODS, METHOD_IDS, usualMethod, type Madhab, type Method, type MethodId } from './lib/methods.ts'
import type { SeasonStyle } from './lib/season.ts'
import type { CalcOptions, HighLatitudeRule, PrayerName } from './lib/prayer.ts'
import { LANGUAGES, type Language } from './text.tsx'

export interface Settings {
  language: Language
  cityId: number | null
  /** The user's own coordinates, kept even while a listed city is in use. */
  customPlace: CustomPlace | null
  useCustomPlace: boolean
  /** 'auto' follows the country and madhab; 'custom' uses customAngles. */
  method: MethodId | 'auto' | 'custom'
  customAngles: { fajr: number; isha: number }
  madhab: Madhab
  highLatitude: HighLatitudeRule
  useElevation: boolean
  adjust: Partial<Record<PrayerName, number>>
  hijriVariant: HijriVariant
  hijriOffset: number
  /** The Hijri date changes at Maghrib rather than at midnight. */
  hijriAtMaghrib: boolean
  seasons: SeasonStyle
  /** 'system' follows the device; 'sun' takes its colour from the sky over the chosen place. */
  theme: 'system' | 'sun' | 'light' | 'dark' | 'amoled'
  hour12: boolean
}

export const DEFAULTS: Settings = {
  language: 'en',
  cityId: null,
  customPlace: null,
  useCustomPlace: false,
  method: 'auto',
  customAngles: { fajr: 18, isha: 18 },
  madhab: 'shafii',
  highLatitude: 'angle',
  useElevation: true,
  adjust: {},
  hijriVariant: 'umalqura',
  hijriOffset: 0,
  hijriAtMaghrib: true,
  seasons: 'auto',
  theme: 'system',
  hour12: false,
}
const KEY = 'prayer-times:settings'

const CHOICES: Partial<Record<keyof Settings, readonly unknown[]>> = {
  method: ['auto', 'custom', ...METHOD_IDS],
  language: LANGUAGES,
  madhab: MADHABS,
  highLatitude: ['angle', 'seventh', 'middle'] satisfies HighLatitudeRule[],
  hijriVariant: ['umalqura', 'civil'] satisfies HijriVariant[],
  seasons: ['auto', 'four', 'tropical'] satisfies SeasonStyle[],
  theme: ['system', 'sun', 'light', 'dark', 'amoled'] satisfies Settings['theme'][],
}
const numbers = (...values: unknown[]) => values.every(Number.isFinite)

function isPlace(p: CustomPlace) {
  try {
    // Throws for a time zone that this browser doesn't know.
    new Intl.DateTimeFormat('en', { timeZone: p.zone }).format()
    return typeof p.zone === 'string' && typeof p.name === 'string' && numbers(p.lat, p.lon, p.elevation)
  } catch {
    return false
  }
}

function isValid(key: keyof Settings, value: any): boolean {
  if (CHOICES[key]) return CHOICES[key].includes(value)
  if (key === 'cityId') return value === null || numbers(value)
  if (key === 'customPlace') return value === null || isPlace(value)
  if (key === 'customAngles') return numbers(value?.fajr, value?.isha)
  if (key === 'adjust') return value !== null && typeof value === 'object' && numbers(...Object.values(value))
  return typeof value === typeof DEFAULTS[key]
}

/** Saved settings can be damaged or from another version, so anything unusable goes back to its default. */
function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const keys = Object.keys(DEFAULTS) as (keyof Settings)[]
    return { ...DEFAULTS, ...Object.fromEntries(keys.filter((k) => k in saved && isValid(k, saved[k])).map((k) => [k, saved[k]])) }
  } catch {
    return DEFAULTS
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load)
  // Fires only for changes made in another tab. The change is shown but not saved again,
  // so open tabs neither overwrite nor echo each other.
  useEffect(() => {
    const sync = (e: StorageEvent) => e.key === KEY && setSettings(load())
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  useLayoutEffect(() => {
    // Without the attribute, daisyUI follows the device.
    if (settings.theme === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])
  function update(patch: Partial<Settings>) {
    const next = { ...settings, ...patch }
    setSettings(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Storage can be blocked; the app still works, it just forgets.
    }
  }
  return [settings, update] as const
}

/** The method in use, once 'auto' is worked out. */
export const methodId = (s: Settings, countryCode: string): MethodId | 'custom' =>
  s.method === 'auto' ? usualMethod(countryCode, s.madhab) : s.method

export function resolveMethod(s: Settings, countryCode: string): Method {
  const id = methodId(s, countryCode)
  return id === 'custom' ? s.customAngles : METHODS[id]
}

export const calcOptions = (s: Settings, countryCode: string): CalcOptions => ({
  method: resolveMethod(s, countryCode),
  madhab: s.madhab,
  highLatitude: s.highLatitude,
  useElevation: s.useElevation,
  adjust: s.adjust,
})
