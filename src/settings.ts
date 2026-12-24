import { useEffect, useLayoutEffect, useState } from 'react'
import type { HijriVariant } from './lib/calendars.ts'
import type { CustomPlace } from './lib/cities.ts'
import { METHODS, usualMethod, type Madhab, type Method, type MethodId } from './lib/methods.ts'
import type { SeasonStyle } from './lib/season.ts'
import type { CalcOptions, HighLatitudeRule, PrayerName } from './lib/prayer.ts'

export interface Settings {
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
  theme: 'system' | 'light' | 'dark' | 'amoled'
  hour12: boolean
}

export const DEFAULTS: Settings = {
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

function load(): Settings {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Settings
    if (saved.method !== 'auto' && saved.method !== 'custom' && !(saved.method in METHODS)) saved.method = 'auto'
    return saved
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

export function resolveMethod(s: Settings, countryCode: string): Method {
  if (s.method === 'custom') return { name: 'Your own angles',...s.customAngles }
  return METHODS[s.method === 'auto' ? usualMethod(countryCode, s.madhab) : s.method]
}

export const calcOptions = (s: Settings, countryCode: string): CalcOptions => ({
  method: resolveMethod(s, countryCode),
  madhab: s.madhab,
  highLatitude: s.highLatitude,
  useElevation: s.useElevation,
  adjust: s.adjust,
})
