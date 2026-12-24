import type { PrayerName } from './prayer.ts'

export type MethodGroup = 'Ministries and state authorities' | 'Organisations' | 'Shia (Ja’fari)'

export interface Method {
  name: string
  group?: MethodGroup
  /** Sun depression angle for Fajr. */
  fajr: number
  /** Sun depression angle for Isha, or a fixed number of minutes after Maghrib. */
  isha: number | { minutes: number; ramadan?: number }
  /** Sun depression for Maghrib, when it is later than plain sunset. */
  maghrib?: number
  /** Minutes the authority adds to its published times. */
  margins?: Partial<Record<PrayerName, number>>
  /** The margins already allow for elevation, so it must not be applied twice. */
  coversElevation?: boolean
  /** Moonsighting Committee: twilight is also limited by a table of season and latitude. */
  seasonal?: boolean
}

const state = 'Ministries and state authorities'
const org = 'Organisations'
const shia = 'Shia (Ja’fari)'
const PRECAUTION = { fajr: 2, sunrise: -2, dhuhr: 2, asr: 2, maghrib: 2, isha: 2 }

/**
 * Angles as published by each authority; cross-checked with the lists kept by
 * aladhan.com, praytimes.org and the adhan library.
 */
export const METHODS = {
  kemenag: { name: 'Kemenag, Indonesia', group: state, fajr: 20, isha: 18, margins: PRECAUTION },
  // Fajr moved from 20 to 18 degrees nationwide after the November 2019 fatwa committee meeting.
  jakim: { name: 'JAKIM, Malaysia', group: state, fajr: 18, isha: 18 },
  singapore: { name: 'MUIS, Singapore', group: state, fajr: 20, isha: 18 },
  ummalqura: { name: 'Umm al-Qura, Saudi Arabia', group: state, fajr: 18.5, isha: { minutes: 90, ramadan: 120 } },
  egypt: { name: 'General Authority of Survey, Egypt', group: state, fajr: 19.5, isha: 17.5 },
  turkey: {
    name: 'Diyanet, Türkiye', group: state, fajr: 18, isha: 17,
    margins: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 }, coversElevation: true,
  },
  dubai: {
    name: 'Dubai, UAE', group: state, fajr: 18.2, isha: 18.2,
    margins: { sunrise: -3, dhuhr: 3, asr: 3, maghrib: 3 },
  },
  kuwait: { name: 'Ministry of Awqaf, Kuwait', group: state, fajr: 18, isha: 17.5 },
  qatar: { name: 'Qatar', group: state, fajr: 18, isha: { minutes: 90 } },
  gulf: { name: 'Gulf region', group: state, fajr: 19.5, isha: { minutes: 90 } },
  jordan: { name: 'Ministry of Awqaf, Jordan', group: state, fajr: 18, isha: 18, margins: { maghrib: 5 } },
  tunisia: { name: 'Ministry of Religious Affairs, Tunisia', group: state, fajr: 18, isha: 18 },
  algeria: { name: 'Ministry of Religious Affairs, Algeria', group: state, fajr: 18, isha: 17 },
  morocco: { name: 'Ministry of Habous, Morocco', group: state, fajr: 19, isha: 17 },

  mwl: { name: 'Muslim World League', group: org, fajr: 18, isha: 17 },
  muhammadiyah: { name: 'Muhammadiyah, Indonesia', group: org, fajr: 18, isha: 18, margins: PRECAUTION },
  karachi: { name: 'University of Islamic Sciences, Karachi', group: org, fajr: 18, isha: 18 },
  isna: { name: 'Islamic Society of North America', group: org, fajr: 15, isha: 15 },
  moonsighting: {
    name: 'Moonsighting Committee Worldwide', group: org, fajr: 18, isha: 18, seasonal: true,
    margins: { dhuhr: 4, maghrib: 3 },
  },
  france: { name: 'Musulmans de France (UOIF)', group: org, fajr: 12, isha: 12 },
  // Isha counts from the adjusted Maghrib, so it carries the same 3 minutes.
  portugal: {
    name: 'Islamic Community of Lisbon', group: org, fajr: 18, isha: { minutes: 77 },
    margins: { maghrib: 3, isha: 3 },
  },
  russia: { name: 'Spiritual Administration of Muslims of Russia', group: org, fajr: 16, isha: 15 },

  jafari: { name: 'Leva Institute, Qum', group: shia, fajr: 16, isha: 14, maghrib: 4 },
  tehran: { name: 'Institute of Geophysics, Tehran', group: shia, fajr: 17.7, isha: 14, maghrib: 4.5 },
} satisfies Record<string, Method>

export type MethodId = keyof typeof METHODS
export const METHOD_IDS = Object.keys(METHODS) as MethodId[]
export const METHOD_GROUPS: MethodGroup[] = [state, org, shia]

export type Madhab = 'shafii' | 'maliki' | 'hanbali' | 'hanafi' | 'jafari'
export const MADHABS: Record<Madhab, { name: string; effect: string }> = {
  shafii: { name: 'Shafi’i', effect: 'Asr begins when a shadow has grown by the object’s own height.' },
  maliki: { name: 'Maliki', effect: 'Asr begins when a shadow has grown by the object’s own height.' },
  hanbali: { name: 'Hanbali', effect: 'Asr begins when a shadow has grown by the object’s own height.' },
  hanafi: { name: 'Hanafi', effect: 'Asr begins later, when a shadow has grown by twice the object’s height.' },
  jafari: {
    name: 'Ja’fari (Shia)',
    effect: 'Maghrib begins once the redness has left the eastern sky, a little after sunset. The middle of the night is counted from sunset to Fajr.',
  },
}

const BY_COUNTRY: Record<string, MethodId> = {
  ID: 'kemenag', MY: 'jakim', SG: 'singapore', BN: 'singapore',
  SA: 'ummalqura', YE: 'ummalqura', AE: 'dubai', KW: 'kuwait', QA: 'qatar', JO: 'jordan',
  EG: 'egypt', SD: 'egypt', LY: 'egypt', SY: 'egypt', LB: 'egypt',
  TN: 'tunisia', DZ: 'algeria', MA: 'morocco',
  PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi', LK: 'karachi', NP: 'karachi',
  US: 'isna', CA: 'isna', TR: 'turkey', IR: 'tehran', FR: 'france', PT: 'portugal', RU: 'russia',
}
/** The usual method for a country and madhab. */
export function usualMethod(countryCode: string, madhab: Madhab): MethodId {
  if (madhab === 'jafari') return countryCode === 'IR' ? 'tehran' : 'jafari'
  return BY_COUNTRY[countryCode] ?? 'mwl'
}

export function describeMethod(m: Method) {
  const isha = typeof m.isha === 'number' ? `Isha ${m.isha}°` : `Isha ${m.isha.minutes} min after Maghrib`
  return `Fajr ${m.fajr}°, ${isha}${m.maghrib ? `, Maghrib ${m.maghrib}°` : ''}${m.seasonal ? ', limited by season' : ''}`
}
