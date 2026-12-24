import { describe, expect, test } from 'bun:test'
import { addMonths, formatDate, fromJdn, islamicEvent, monthDays, monthNames, shortMonth, toJdn, weekdayOf } from '../../src/lib/calendars.ts'
import { compassName } from '../../src/lib/qibla.ts'
import { formatDuration, formatTime, localTime, utcOffset, zonedInstant } from '../../src/lib/timezone.ts'

const hijri = { variant: 'umalqura', offset: 0 } as const
const g = (year: number, month: number, day: number) => toJdn('gregorian', { year, month, day }, hijri)

describe('clock', () => {
  const at = (iso: string) => Date.parse(iso)

  test('24-hour and 12-hour, including noon and midnight', () => {
    expect(formatTime(at('2026-01-01T00:05:09Z'), 'UTC', false)).toBe('00:05')
    expect(formatTime(at('2026-01-01T00:05:09Z'), 'UTC', true)).toBe('12:05 AM')
    expect(formatTime(at('2026-01-01T12:00:00Z'), 'UTC', true)).toBe('12:00 PM')
    expect(formatTime(at('2026-01-01T23:59:59Z'), 'UTC', true)).toBe('11:59 PM')
    expect(formatTime(at('2026-01-01T09:05:07Z'), 'UTC', false, true)).toBe('09:05:07')
  })

  test('offsets with half and quarter hours, and west of Greenwich', () => {
    const winter = at('2026-01-15T12:00:00Z')
    expect(utcOffset(winter, 'UTC')).toBe('UTC+0')
    expect(utcOffset(winter, 'Asia/Jakarta')).toBe('UTC+7')
    expect(utcOffset(winter, 'Asia/Kolkata')).toBe('UTC+5:30')
    expect(utcOffset(winter, 'Asia/Kathmandu')).toBe('UTC+5:45')
    expect(utcOffset(winter, 'America/St_Johns')).toBe('UTC−3:30')
    expect(utcOffset(winter, 'America/New_York')).toBe('UTC−5')
    expect(utcOffset(at('2026-07-15T12:00:00Z'), 'America/New_York')).toBe('UTC−4')
  })

  test('local date differs from the UTC date', () => {
    expect(localTime(at('2026-12-31T18:00:00Z'), 'Asia/Jakarta')).toEqual({ jdn: g(2027, 1, 1), hour: 1, minute: 0, second: 0 })
  })

  test('start of the day is right on days when the clocks change', () => {
    const hours = (y: number, m: number, d: number) =>
      (zonedInstant(g(y, m, d) + 1, 0, 'Europe/London') - zonedInstant(g(y, m, d), 0, 'Europe/London')) / 3_600_000
    expect(hours(2026, 3, 29)).toBe(23)
    expect(hours(2026, 10, 25)).toBe(25)
    expect(hours(2026, 6, 1)).toBe(24)
  })

  test('durations', () => {
    expect(formatDuration(0)).toBe('0 h 0 min')
    expect(formatDuration(12.5 * 3_600_000)).toBe('12 h 30 min')
    // Rounds up to the hour instead of showing 60 minutes.
    expect(formatDuration(3_600_000 - 1)).toBe('1 h 0 min')
  })
})

describe('dates', () => {
  test('are written with their era', () => {
    const jdn = g(2026, 12, 24)
    expect(formatDate('gregorian', fromJdn('gregorian', jdn, hijri))).toBe('24 December 2026')
    expect(formatDate('hijri', fromJdn('hijri', jdn, hijri))).toBe('15 Rajab 1448 AH')
    expect(formatDate('persian', fromJdn('persian', jdn, hijri))).toBe('3 Dey 1405 SH')
    expect(weekdayOf(jdn)).toBe(4)
  })

  test('the Hijri shift moves the date, not the day it is for', () => {
    const jdn = g(2026, 12, 24)
    expect(fromJdn('hijri', jdn, { ...hijri, offset: 1 }).day).toBe(16)
    expect(fromJdn('hijri', jdn, { ...hijri, offset: -2 }).day).toBe(13)
  })

  test('months step over the year in both directions', () => {
    expect(addMonths({ year: 2026, month: 12, day: 5 }, 1)).toEqual({ year: 2027, month: 1, day: 1 })
    expect(addMonths({ year: 2026, month: 1, day: 5 }, -1)).toEqual({ year: 2025, month: 12, day: 1 })
    expect(addMonths({ year: 2026, month: 3, day: 5 }, -27)).toEqual({ year: 2023, month: 12, day: 1 })
  })

  test('February follows the leap year rule', () => {
    const february = (year: number) => monthDays('gregorian', { year, month: 2, day: 1 }, hijri).length
    expect([2023, 2024, 1900, 2000].map(february)).toEqual([28, 29, 28, 29])
  })

  test('every calendar names twelve months, long and short', () => {
    for (const id of ['gregorian', 'hijri', 'persian'] as const) {
      expect(new Set(monthNames(id)).size).toBe(12)
      expect(new Set(monthNames(id).map((_, i) => shortMonth(id, i + 1))).size).toBe(12)
    }
  })

  test('Islamic events', () => {
    const event = (month: number, day: number) => islamicEvent({ year: 1448, month, day })
    expect(event(9, 1)).toBe('Ramadan begins')
    expect(event(10, 1)).toBe('Eid al-Fitr')
    expect(event(12, 10)).toBe('Eid al-Adha')
    expect(event(1, 10)).toBe('Ashura')
    expect(event(7, 15)).toBeUndefined()
  })
})

test('compass names, wrapping back to north', () => {
  expect([0, 44, 90, 180, 225, 295.2, 337.4, 337.5, 359.9].map(compassName)).toEqual([
    'north', 'north-east', 'east', 'south', 'south-west', 'north-west', 'north-west', 'north', 'north',
  ])
})
