import { isJummah } from './lib/calendars.ts'
import type { PrayerName } from './lib/prayer.ts'

export const LABELS: Record<PrayerName, { en: string; ar: string }> = {
  fajr: { en: 'Fajr', ar: 'الفجر' },
  sunrise: { en: 'Sunrise', ar: 'الشروق' },
  dhuhr: { en: 'Dhuhr', ar: 'الظهر' },
  asr: { en: 'Asr', ar: 'العصر' },
  maghrib: { en: 'Maghrib', ar: 'المغرب' },
  isha: { en: 'Isha', ar: 'العشاء' },
}
const JUMMAH = { en: 'Jummah', ar: 'الجمعة' }

/** The name of a prayer on a given day: on Friday, Jummah takes the place of Dhuhr. */
export const prayerLabel = (p: PrayerName, jdn: number) => (p === 'dhuhr' && isJummah(jdn) ? JUMMAH : LABELS[p])
