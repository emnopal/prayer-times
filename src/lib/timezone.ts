/** Time zone helpers on top of the tz database built into the JS engine. */
import { fromJdn, jdnToUtcNoon, toJdn } from './calendars.ts'

const NO_HIJRI = { variant: 'civil', offset: 0 } as const
const cache = new Map<string, Intl.DateTimeFormat>()

function parts(ms: number, zone: string) {
  let f = cache.get(zone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
      timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    })
    cache.set(zone, f)
  }
  const o: Record<string, number> = {}
  for (const p of f.formatToParts(ms)) if (p.type !== 'literal') o[p.type] = Number(p.value)
  return o as { year: number; month: number; day: number; hour: number; minute: number; second: number }
}

/** Minutes past local midnight, and the local date as JDN. */
export function localTime(ms: number, zone: string) {
  const p = parts(ms, zone)
  return {
    jdn: toJdn('gregorian', p, NO_HIJRI),
    hour: p.hour,
    minute: p.minute,
    second: p.second,
  }
}

/** The instant at which clocks in `zone` show `hour`:00 on the given day. */
export function zonedInstant(jdn: number, hour: number, zone: string): number {
  const wanted = jdnToUtcNoon(jdn) + (hour - 12) * 3_600_000
  let ms = wanted
  for (let i = 0; i < 3; i++) {
    const l = localTime(ms, zone)
    const shown = jdnToUtcNoon(l.jdn) + ((l.hour - 12) * 60 + l.minute) * 60_000 + l.second * 1000
    if (shown === wanted) break
    ms += wanted - shown
  }
  return ms
}

const pad = (n: number) => String(n).padStart(2, '0')

export function formatTime(ms: number, zone: string, hour12: boolean, seconds = false) {
  const { hour, minute, second } = localTime(ms, zone)
  const rest = pad(minute) + (seconds ? `:${pad(second)}` : '')
  return hour12 ? `${hour % 12 || 12}:${rest} ${hour < 12 ? 'AM' : 'PM'}` : `${pad(hour)}:${rest}`
}

/** e.g. "12 h 30 min" */
export function formatDuration(ms: number) {
  const min = Math.round(ms / 60_000)
  return `${Math.floor(min / 60)} h ${min % 60} min`
}

/** e.g. "UTC+5:30" */
export function utcOffset(ms: number, zone: string) {
  const l = localTime(ms, zone)
  const shown = jdnToUtcNoon(l.jdn) + ((l.hour - 12) * 60 + l.minute) * 60_000
  const min = Math.round((shown - Math.floor(ms / 60_000) * 60_000) / 60_000)
  const abs = Math.abs(min)
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(abs / 60)}${abs % 60 ? ':' + pad(abs % 60) : ''}`
}

export const gregorianOf = (jdn: number) => fromJdn('gregorian', jdn, NO_HIJRI)
