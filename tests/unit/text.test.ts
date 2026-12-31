import { describe, expect, test } from 'bun:test'
import raw from '../../src/data/cities.json'
import spellings from '../../src/data/spellings.json'
import { addSpellings, decodeCities, searchCities } from '../../src/lib/cities.ts'
import { LANGUAGES, MESSAGES, plainNumber, textFor, type Language } from '../../src/text.tsx'

/** Every text of a language file by its path, such as "pages.times" or "weekdays.0". */
function flat(value: unknown, path = ''): Record<string, string> {
  if (typeof value === 'string') return { [path]: value }
  return Object.assign({}, ...Object.entries(value as object).map(([key, v]) => flat(v, path ? `${path}.${key}` : key)))
}
const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).toSorted()
const english = flat(MESSAGES.en)

describe.each(LANGUAGES)('the language file %s', (language) => {
  const texts = flat(MESSAGES[language])

  test('has every text, and no unknown ones', () => {
    expect(Object.keys(texts).toSorted()).toEqual(Object.keys(english).toSorted())
    expect(Object.keys(texts).filter((key) => !texts[key]!.trim())).toEqual([])
  })

  test('keeps the names in braces', () => {
    for (const [key, text] of Object.entries(texts)) {
      expect({ key, names: placeholders(text) }).toEqual({ key, names: placeholders(english[key]!) })
      // A brace left over is a damaged name, which people would see on the page.
      expect({ key, rest: text.replace(/\{\w+\}/g, '').match(/[{}]/) }).toEqual({ key, rest: null })
    }
  })

  test('has no em dash', () => {
    expect(Object.keys(texts).filter((key) => texts[key]!.includes('—'))).toEqual([])
  })

  test('names the days and the Gregorian months as Unicode CLDR does', () => {
    const { weekdays, months } = MESSAGES[language]
    const name = (options: Intl.DateTimeFormatOptions, month: number, day: number) =>
      new Intl.DateTimeFormat(language, { ...options, calendar: 'gregory', timeZone: 'UTC' }).format(Date.UTC(2026, month, day))
    expect(months.gregorian).toEqual(Array.from({ length: 12 }, (_, i) => name({ month: 'long' }, i, 15)))
    // 1 February 2026 was a Sunday. The app has its own English name for Friday.
    const days = Array.from({ length: 7 }, (_, i) => name({ weekday: 'long' }, 1, i + 1))
    expect(weekdays).toEqual(language === 'en' ? days.with(5, 'Jummah') : days)
  })

  test('has a different name for each month, day and prayer', () => {
    const { months, monthsShort, weekdays, weekdaysShort, prayers } = MESSAGES[language]
    for (const names of [...Object.values(months), ...Object.values(monthsShort), weekdays, weekdaysShort, Object.values(prayers)])
      expect(new Set(names).size).toBe(names.length)
  })
})

describe('numbers', () => {
  test('have the digits and decimal sign of the language', () => {
    const shown = (language: Language) => textFor(language).number(295.15, 1)
    expect(LANGUAGES.map(shown)).toEqual(['295.2', '295,2', '295.2', '٢٩٥٫٢', '۲۹۵٫۲', '295,2'])
    expect(textFor('fa').fill('{degrees}°', { degrees: 18.5 })).toBe('۱۸٫۵°')
  })

  test('clock times put AM and PM where the language does', () => {
    const at = Date.parse('2026-01-01T18:05:00Z')
    const shown = (language: Language) => textFor(language).time(at, 'UTC', true)
    expect(LANGUAGES.map(shown)).toEqual(['6:05 PM', '6:05 PM', '6:05 PTG', '٦:٠٥ م', '۶:۰۵ ب.ظ', 'ÖS 6:05'])
    expect(textFor('ar').time(at, 'UTC', false)).toBe('١٨:٠٥')
  })

  test('files get Latin digits', () => {
    const file = textFor('fa', true)
    expect(file.time(Date.parse('2026-01-01T18:05:00Z'), 'UTC', false)).toBe('18:05')
    expect(file.date('persian', { year: 1405, month: 10, day: 3 })).toBe('3 دی 1405 ه‍.ش')
  })

  test('can be typed in any of these forms', () => {
    expect([' 12.5 ', '12,5', '١٢٫٥', '۱۲٫۵', '−3', '-۳'].map(plainNumber)).toEqual(['12.5', '12.5', '12.5', '12.5', '-3', '-3'])
    // What the app writes itself can be typed back.
    for (const language of LANGUAGES) expect(Number(plainNumber(textFor(language).number(-7.5)))).toBe(-7.5)
  })
})

test('Friday turns Dhuhr into the Friday prayer, in every language', () => {
  const friday = 2_461_400 // 25 December 2026
  expect(LANGUAGES.map((l) => textFor(l).weekday(friday))).toEqual(['Jummah', 'Jumat', 'Jumaat', 'الجمعة', 'جمعه', 'Cuma'])
  expect(LANGUAGES.map((l) => textFor(l).prayer('dhuhr', friday))).toEqual(['Jummah', 'Jumat', 'Jumaat', 'الجمعة', 'جمعه', 'Cuma'])
  expect(LANGUAGES.map((l) => textFor(l).prayer('dhuhr', friday - 1))).toEqual(['Dhuhr', 'Zuhur', 'Zohor', 'الظهر', 'ظهر', 'Öğle'])
})

test('a country is found by its name in the language of the app, and by its English name', () => {
  const cities = addSpellings(decodeCities(raw), spellings)
  const first = (query: string, language: Language) => searchCities(cities, query, 1, textFor(language).country)[0]?.countryCode
  expect(first('مصر', 'ar')).toBe('EG')
  expect(first('ترکیه', 'fa')).toBe('TR')
  expect(first('Mısır', 'tr')).toBe('EG')
  expect(first('Jepang', 'id')).toBe('JP')
  expect(first('Cairo, Egypt', 'ar')).toBe('EG')
  expect(first('مصر', 'en')).toBeUndefined()
})
