import type { PrayerName } from './prayer.ts'

export type MethodGroup = 'state' | 'organisations' | 'shia'

export interface Method {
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

const state = 'state'
const org = 'organisations'
const shia = 'shia'
const PRECAUTION = { fajr: 2, sunrise: -2, dhuhr: 2, asr: 2, maghrib: 2, isha: 2 }

/**
 * Angles as published by each authority; cross-checked with the lists kept by
 * aladhan.com, praytimes.org and the adhan library.
 */
export const METHODS = {
  kemenag: { group: state, fajr: 20, isha: 18, margins: PRECAUTION },
  // Fajr moved from 20 to 18 degrees nationwide after the November 2019 fatwa committee meeting.
  jakim: { group: state, fajr: 18, isha: 18 },
  singapore: { group: state, fajr: 20, isha: 18 },
  ummalqura: { group: state, fajr: 18.5, isha: { minutes: 90, ramadan: 120 } },
  egypt: { group: state, fajr: 19.5, isha: 17.5 },
  turkey: {
    group: state, fajr: 18, isha: 17,
    margins: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 }, coversElevation: true,
  },
  dubai: {
    group: state, fajr: 18.2, isha: 18.2,
    margins: { sunrise: -3, dhuhr: 3, asr: 3, maghrib: 3 },
  },
  kuwait: { group: state, fajr: 18, isha: 17.5 },
  qatar: { group: state, fajr: 18, isha: { minutes: 90 } },
  gulf: { group: state, fajr: 19.5, isha: { minutes: 90 } },
  jordan: { group: state, fajr: 18, isha: 18, margins: { maghrib: 5 } },
  tunisia: { group: state, fajr: 18, isha: 18 },
  algeria: { group: state, fajr: 18, isha: 17 },
  morocco: { group: state, fajr: 19, isha: 17 },

  mwl: { group: org, fajr: 18, isha: 17 },
  muhammadiyah: { group: org, fajr: 18, isha: 18, margins: PRECAUTION },
  karachi: { group: org, fajr: 18, isha: 18 },
  isna: { group: org, fajr: 15, isha: 15 },
  moonsighting: {
    group: org, fajr: 18, isha: 18, seasonal: true,
    margins: { dhuhr: 4, maghrib: 3 },
  },
  france: { group: org, fajr: 12, isha: 12 },
  // Isha counts from the adjusted Maghrib, so it carries the same 3 minutes.
  portugal: {
    group: org, fajr: 18, isha: { minutes: 77 },
    margins: { maghrib: 3, isha: 3 },
  },
  russia: { group: org, fajr: 16, isha: 15 },

  jafari: { group: shia, fajr: 16, isha: 14, maghrib: 4 },
  tehran: { group: shia, fajr: 17.7, isha: 14, maghrib: 4.5 },
} satisfies Record<string, Method>

export type MethodId = keyof typeof METHODS
export const METHOD_IDS = Object.keys(METHODS) as MethodId[]
export const METHOD_GROUPS: MethodGroup[] = [state, org, shia]

export const MADHABS = ['shafii', 'maliki', 'hanbali', 'hanafi', 'jafari'] as const
export type Madhab = (typeof MADHABS)[number]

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
