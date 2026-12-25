/**
 * Gregorian, Hijri and Persian calendars.
 *
 * Days are identified internally by their Julian Day Number (JDN): a plain running count of
 * days, unrelated to the Julian calendar. Conversions go through it: fromJdn(b, toJdn(a, date)).
 */
export type CalendarId = 'gregorian' | 'hijri' | 'persian'
export type HijriVariant = 'umalqura' | 'civil'
export interface YMD {
  year: number
  month: number
  day: number
}
/** `offset` shifts the Hijri date by whole days, to follow a local moon sighting. */
export interface HijriOptions {
  variant: HijriVariant
  offset: number
}

const DAY_MS = 86_400_000
const UNIX_EPOCH_JDN = 2_440_588
const HIJRI_EPOCH_JDN = 1_948_440 // 1 Muharram 1 AH = 19 July 622 (proleptic Gregorian)

/** Dates the app lets you navigate to: 1 AH up to the end of 2999 CE. */
export const MIN_JDN = HIJRI_EPOCH_JDN
export const MAX_JDN = 2_816_787

export const weekdayOf = (jdn: number) => (jdn + 1) % 7 // 0 = Sunday
export const isJummah = (jdn: number) => weekdayOf(jdn) === 5
export const jdnToUtcNoon = (jdn: number) => (jdn - UNIX_EPOCH_JDN) * DAY_MS + DAY_MS / 2

function gregorianToJdn({ year, month, day }: YMD) {
  const a = month <= 2 ? 1 : 0
  const y = year + 4800 - a
  const m = month + 12 * a - 3
  const leapDays = Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400)
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + leapDays - 32045
}

function jdnToGregorian(jdn: number): YMD {
  const a = jdn + 32044
  const century = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((146097 * century) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * century + d - 4800 + Math.floor(m / 10),
  }
}

/** Tabular (arithmetic) Hijri calendar: 11 leap years in every 30. */
const civilToJdn = ({ year, month, day }: YMD) =>
  day + Math.ceil(29.5 * (month - 1)) + (year - 1) * 354 + Math.floor((3 + 11 * year) / 30) + HIJRI_EPOCH_JDN - 1

function jdnToCivil(jdn: number): YMD {
  const year = Math.floor((30 * (jdn - HIJRI_EPOCH_JDN) + 10646) / 10631)
  const start = civilToJdn({ year, month: 1, day: 1 })
  const month = Math.min(12, Math.ceil((jdn - start - 29) / 29.5) + 1)
  return { year, month, day: jdn - civilToJdn({ year, month, day: 1 }) + 1 }
}

/**
 * Umm al-Qura month lengths are published by Saudi Arabia, not derivable by formula.
 * The table ships inside every JS engine (ICU), so reading it needs no network.
 * It covers 1300-1600 AH; outside that the tabular calendar is used.
 */
const umalquraFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  timeZone: 'UTC',
})
const UMALQURA_FIRST = civilToJdn({ year: 1300, month: 2, day: 1 })
const UMALQURA_LAST = civilToJdn({ year: 1600, month: 11, day: 1 })
const inUmalqura = (jdn: number) => jdn >= UMALQURA_FIRST && jdn <= UMALQURA_LAST

function jdnToUmalqura(jdn: number): YMD {
  if (!inUmalqura(jdn)) return jdnToCivil(jdn)
  const out: YMD = { year: 0, month: 0, day: 0 }
  for (const p of umalquraFormat.formatToParts(jdnToUtcNoon(jdn)))
    if (p.type === 'year' || p.type === 'month' || p.type === 'day') out[p.type] = parseInt(p.value, 10)
  return out
}

function umalquraToJdn(date: YMD) {
  // The two variants differ by a couple of days at most, so correct the tabular guess.
  let jdn = civilToJdn(date)
  if (!inUmalqura(jdn)) return jdn
  for (let i = 0; i < 4; i++) {
    const got = jdnToUmalqura(jdn)
    const months = (date.year - got.year) * 12 + date.month - got.month
    const diff = Math.round(months * 29.53) + date.day - got.day
    if (diff === 0) break
    jdn += diff
  }
  return jdn
}

/**
 * The Persian (Solar Hijri) year starts at the March equinox as seen from Iran. Leap years
 * mostly follow a 33-year cycle; these are the years where that cycle restarts (K. M. Borkowski,
 * "The Persian calendar for 3000 years", 1996), valid for years 1 to 3177.
 */
const PERSIAN_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178,
]

/** JDN of 1 Farvardin. */
function nowruz(year: number) {
  const next = PERSIAN_BREAKS.findIndex((b) => year < b)
  let leaps = -14
  for (let i = 1; i < next; i++) {
    const length = PERSIAN_BREAKS[i]! - PERSIAN_BREAKS[i - 1]!
    leaps += Math.floor(length / 33) * 8 + Math.floor((length % 33) / 4)
  }
  const start = PERSIAN_BREAKS[next - 1]!
  const length = PERSIAN_BREAKS[next]! - start
  const n = year - start
  leaps += Math.floor(n / 33) * 8 + Math.floor(((n % 33) + 3) / 4)
  if (length % 33 === 4 && length - n === 4) leaps++
  const g = year + 621
  const gregorianLeaps = Math.floor(g / 4) - Math.floor(((Math.floor(g / 100) + 1) * 3) / 4) - 150
  return gregorianToJdn({ year: g, month: 3, day: 20 + leaps - gregorianLeaps })
}

/** Six months of 31 days, then five of 30; the last takes what is left. */
const persianToJdn = ({ year, month, day }: YMD) =>
  nowruz(year) + (month <= 7 ? 31 * (month - 1) : 186 + 30 * (month - 7)) + day - 1

function jdnToPersian(jdn: number): YMD {
  let year = jdnToGregorian(jdn).year - 621
  if (jdn < nowruz(year)) year--
  const k = jdn - nowruz(year)
  return k < 186
    ? { year, month: Math.floor(k / 31) + 1, day: (k % 31) + 1 }
    : { year, month: Math.floor((k - 186) / 30) + 7, day: ((k - 186) % 30) + 1 }
}

export function toJdn(calendar: CalendarId, date: YMD, hijri: HijriOptions): number {
  if (calendar === 'gregorian') return gregorianToJdn(date)
  if (calendar === 'persian') return persianToJdn(date)
  return (hijri.variant === 'umalqura' ? umalquraToJdn(date) : civilToJdn(date)) - hijri.offset
}

export function fromJdn(calendar: CalendarId, jdn: number, hijri: HijriOptions): YMD {
  if (calendar === 'gregorian') return jdnToGregorian(jdn)
  if (calendar === 'persian') return jdnToPersian(jdn)
  const shifted = jdn + hijri.offset
  return hijri.variant === 'umalqura' ? jdnToUmalqura(shifted) : jdnToCivil(shifted)
}

export function addMonths({ year, month }: YMD, delta: number): YMD {
  const index = year * 12 + month - 1 + delta
  return { year: Math.floor(index / 12), month: (index % 12) + 1, day: 1 }
}

/** Every day (as JDN) of the month containing `date`. */
export function monthDays(calendar: CalendarId, date: YMD, hijri: HijriOptions): number[] {
  const first = toJdn(calendar, { ...date, day: 1 }, hijri)
  const next = toJdn(calendar, addMonths(date, 1), hijri)
  return Array.from({ length: next - first }, (_, i) => first + i)
}

const MONTHS: Record<CalendarId, string[]> = {
  gregorian: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  hijri: [
    'Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah',
    'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah',
  ],
  persian: [
    'Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar',
    'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand',
  ],
}
const SHORT_MONTHS: Record<CalendarId, string[]> = {
  gregorian: MONTHS.gregorian.map((m) => m.slice(0, 3)),
  hijri: ['Muh', 'Saf', 'Rab I', 'Rab II', 'Jum I', 'Jum II', 'Raj', 'Sha', 'Ram', 'Shaw', 'Qad', 'Hij'],
  persian: ['Far', 'Ord', 'Khor', 'Tir', 'Mor', 'Shah', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bah', 'Esf'],
}
/** AH: lunar years since the Hijra. SH: solar years since the Hijra. */
const ERA: Record<CalendarId, string> = { gregorian: '', hijri: ' AH', persian: ' SH' }
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Jummah', 'Saturday']
export const monthNames = (calendar: CalendarId) => MONTHS[calendar]
export const shortMonth = (calendar: CalendarId, month: number) => SHORT_MONTHS[calendar][month - 1]!

export const formatDate = (calendar: CalendarId, d: YMD) =>
  `${d.day} ${MONTHS[calendar][d.month - 1]} ${d.year}${ERA[calendar]}`

const EVENTS: Record<string, string> = {
  '1-1': 'Islamic New Year',
  '1-10': 'Ashura',
  '3-12': 'Mawlid an-Nabi',
  '7-27': "Isra and Mi'raj",
  '9-1': 'Ramadan begins',
  '10-1': 'Eid al-Fitr',
  '12-9': 'Day of Arafah',
  '12-10': 'Eid al-Adha',
}
export const islamicEvent = (h: YMD): string | undefined => EVENTS[`${h.month}-${h.day}`]
