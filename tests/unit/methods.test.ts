import { describe, expect, test } from 'bun:test'
import raw from '../../src/data/cities.json'
import { MADHABS, METHODS, METHOD_GROUPS, METHOD_IDS, usualMethod, type Madhab } from '../../src/lib/methods.ts'
import { DEFAULTS, calcOptions, resolveMethod } from '../../src/settings.ts'
import { textFor } from '../../src/text.tsx'

const countryCodes = raw.countries.map((c) => c.split('|')[0]!)

describe('the usual method', () => {
  test('follows the country', () => {
    expect(usualMethod('ID', 'shafii')).toBe('kemenag')
    expect(usualMethod('SA', 'hanbali')).toBe('ummalqura')
    expect(usualMethod('US', 'hanafi')).toBe('isna')
    expect(usualMethod('GB', 'hanafi')).toBe('mwl')
  })

  test('is Shia for the Ja’fari madhab, with Iran using Tehran', () => {
    expect(usualMethod('ID', 'jafari')).toBe('jafari')
    expect(usualMethod('IR', 'jafari')).toBe('tehran')
  })

  test('exists for every country in the city list and every madhab', () => {
    expect(countryCodes.length).toBeGreaterThan(200)
    for (const code of countryCodes)
      for (const madhab of Object.keys(MADHABS) as Madhab[]) expect(METHODS[usualMethod(code, madhab)]).toBeDefined()
  })
})

test('every method belongs to a group that is shown', () => {
  for (const id of METHOD_IDS) expect(METHOD_GROUPS).toContain(METHODS[id].group)
})

test('descriptions say what sets each time', () => {
  expect(textFor('en').angles(METHODS.mwl)).toBe('Fajr 18°, Isha 17°')
  expect(textFor('en').angles(METHODS.ummalqura)).toBe('Fajr 18.5°, Isha 90 min after Maghrib')
  expect(textFor('en').angles(METHODS.jafari)).toBe('Fajr 16°, Isha 14°, Maghrib 4°')
})

describe('settings become calculation options', () => {
  test('automatic, chosen and custom methods', () => {
    expect(resolveMethod(DEFAULTS, 'ID')).toBe(METHODS.kemenag)
    expect(resolveMethod({ ...DEFAULTS, method: 'isna' }, 'ID')).toBe(METHODS.isna)
    expect(resolveMethod({ ...DEFAULTS, method: 'custom', customAngles: { fajr: 19, isha: 16.5 } }, 'ID')).toMatchObject({ fajr: 19, isha: 16.5 })
  })

  test('everything that changes a time is passed on', () => {
    const s = { ...DEFAULTS, madhab: 'hanafi', highLatitude: 'seventh', useElevation: false, adjust: { fajr: -2 } } as const
    expect(calcOptions(s, 'PK')).toEqual({ method: METHODS.karachi, madhab: 'hanafi', highLatitude: 'seventh', useElevation: false, adjust: { fajr: -2 } })
  })
})
