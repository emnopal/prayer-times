/** Everything the app says, in the chosen language. The words are in src/locales; see the README there. */
import { Fragment, createContext, use, type ReactNode } from 'preact/compat'
import { isJummah, weekdayOf, type CalendarId, type YMD } from './lib/calendars.ts'
import type { City } from './lib/cities.ts'
import type { Method } from './lib/methods.ts'
import type { MoonPhase } from './lib/moon.ts'
import type { PrayerName } from './lib/prayer.ts'
import { formatTime } from './lib/timezone.ts'
import ar from './locales/ar.json'
import en from './locales/en.json'
import fa from './locales/fa.json'
import id from './locales/id.json'
import msa from './locales/ms.json'
import tr from './locales/tr.json'

export type Messages = typeof en
/** In the order of the language list in Settings. */
export const MESSAGES = { en, id, ms: msa, ar, fa, tr } satisfies Record<string, Messages>
export type Language = keyof typeof MESSAGES
export const LANGUAGES = Object.keys(MESSAGES) as Language[]

const PLACEHOLDER = /\{(\w+)\}/g

/** A message with bold text or other elements in place of its {names}. */
export const rich = (message: string, values: Record<string, ReactNode>) =>
  message.split(PLACEHOLDER).map((part, i) => <Fragment key={i}>{i % 2 ? values[part] : part}</Fragment>)

function createText(language: Language, latinDigits: boolean) {
  const t: Messages = MESSAGES[language]
  // The browser knows the digits and decimal sign of each language, from Unicode CLDR. Browsers disagree only on Arabic,
  // which has two sets of digits in use, so that one is fixed.
  const locale = latinDigits ? 'en' : language === 'ar' ? 'ar-u-nu-arab' : language
  const formats = new Map<string, Intl.NumberFormat>()
  /** `decimals` fixes the number of decimal places; without it, only the ones needed are shown. */
  function number(n: number, decimals?: number, useGrouping = false) {
    const key = `${decimals} ${useGrouping}`
    let f = formats.get(key)
    if (!f) {
      f = new Intl.NumberFormat(locale, { useGrouping, minimumFractionDigits: decimals, maximumFractionDigits: decimals ?? 3 })
      formats.set(key, f)
    }
    return f.format(n)
  }
  const glyphs = Array.from({ length: 10 }, (_, n) => number(n))
  /** The digits of the language in text that is already formatted, such as "04:15". */
  const digits = (text: string) => text.replace(/[0-9]/g, (d) => glyphs[Number(d)]!)
  const fill = (message: string, values: Record<string, string | number>) =>
    message.replace(PLACEHOLDER, (all, name: string) => {
      const value = values[name]
      return value === undefined ? all : typeof value === 'number' ? number(value) : value
    })
  const join = (parts: (string | false | undefined)[]) => parts.filter(Boolean).join(t.app.separator)

  const regions = language === 'en' ? null : new Intl.DisplayNames(language, { type: 'region' })
  const country = (c: { country: string; countryCode: string }) => regions?.of(c.countryCode) ?? c.country

  const prayer = (p: PrayerName, jdn?: number) =>
    // On Friday, Jummah takes the place of Dhuhr.
    p === 'dhuhr' && jdn !== undefined && isJummah(jdn) ? t.prayers.jummah : t.prayers[p]

  return {
    language, t, number, digits, fill, join, country, prayer,
    rtl: t.language.direction === 'rtl',
    /** Where a city is: "West Java, Indonesia". */
    area: (c: City) => join([c.near ? fill(t.app.near, { city: c.near }) : c.region !== c.name && c.region, country(c)]),
    time(ms: number, zone: string, hour12: boolean, seconds = false) {
      const [clock, half] = formatTime(ms, zone, hour12, seconds).split(' ')
      const time = digits(clock!)
      return half ? fill(half === 'AM' ? t.units.am : t.units.pm, { time }) : time
    },
    /** e.g. "12 h 30 min" */
    duration(ms: number) {
      const minutes = Math.round(ms / 60_000)
      return fill(t.units.hoursMinutes, { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
    },
    date: (calendar: CalendarId, d: YMD) =>
      fill(t.dates[calendar], { day: d.day, month: t.months[calendar][d.month - 1]!, year: d.year }),
    weekday: (jdn: number) => t.weekdays[weekdayOf(jdn)]!,
    moon: (phase: MoonPhase) =>
      phase === 'firstQuarter' || phase === 'lastQuarter' ? fill(t.moonPhases.halfMoon, { phase: t.moonPhases[phase] }) : t.moonPhases[phase],
    /** The angles of a method: "Fajr 18°, Isha 90 min after Maghrib". */
    angles(m: Method) {
      const angle = (p: PrayerName, degrees: number) => fill(t.methods.angle, { prayer: t.prayers[p], degrees })
      return join([
        angle('fajr', m.fajr),
        typeof m.isha === 'number'
          ? angle('isha', m.isha)
          : fill(t.methods.minutesAfter, { prayer: t.prayers.isha, minutes: m.isha.minutes, maghrib: t.prayers.maghrib }),
        m.maghrib !== undefined && angle('maghrib', m.maghrib),
        m.seasonal && t.methods.seasonal,
      ])
    },
  }
}
export type Text = ReturnType<typeof createText>

const cache = new Map<string, Text>()
/** `latinDigits` is for files: a spreadsheet reads other digits as text instead of as numbers and times. */
export function textFor(language: Language, latinDigits = false): Text {
  const key = `${language} ${latinDigits}`
  let text = cache.get(key)
  if (!text) {
    text = createText(language, latinDigits)
    cache.set(key, text)
  }
  return text
}

export const TextContext = createContext(textFor('en'))
export const useText = () => use(TextContext)

const LOCAL_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g
/** Typed numbers as JavaScript reads them: Arabic and Persian digits, a decimal comma and the typographic minus all work. */
export const plainNumber = (text: string) =>
  text.trim().replace(/[\u061C\u200E\u200F]/g, '').replace(LOCAL_DIGITS, (d) => String(d.charCodeAt(0) & 0xf)).replace('−', '-').replace(/[,٫]/, '.')
