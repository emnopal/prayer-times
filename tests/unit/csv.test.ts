import { expect, test } from 'bun:test'
import { fileName, toCsv } from '../../src/lib/csv.ts'

test('CSV quotes only the fields that need it, as RFC 4180 says', () => {
  expect(toCsv([['Day', 'Note'], ['Jummah', 'a, b'], ['Sat', 'say "hi"'], ['Sun', 'two\nlines']]))
    .toBe('Day,Note\r\nJummah,"a, b"\r\nSat,"say ""hi"""\r\nSun,"two\nlines"\r\n')
})

test('file names keep letters of any language and drop what a system does not allow', () => {
  expect(fileName(['Prayer times', 'Tromsø', 'June', 2026], 'csv')).toBe('Prayer-times-Tromsø-June-2026.csv')
  expect(fileName(['Home: 1/2 <a>?', 7], 'csv')).toBe('Home-1-2-a-7.csv')
})
