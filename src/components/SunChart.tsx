import { useEffect, useMemo, useRef, useState } from 'react'
import { prayerLabel } from '../labels.ts'
import type { City } from '../lib/cities.ts'
import { PRAYERS, sunAltitude, type PrayerName } from '../lib/prayer.ts'
import { formatTime, zonedInstant } from '../lib/timezone.ts'

/**
 * Sky colour for a given sun altitude, interpolated between these stops. The gradient is data:
 * it shows when night, twilight and day fall. Every stop is dark enough for white text (4.5:1).
 */
const SKY: [number, number, number, number][] = [
  [-90, 17, 22, 52], [-18, 27, 35, 80], [-10, 70, 58, 122], [-4, 140, 70, 104],
  [0, 168, 78, 52], [5, 128, 94, 94], [14, 50, 108, 154], [40, 38, 104, 164], [90, 28, 92, 154],
]
function sky(altitude: number) {
  const i = Math.max(1, SKY.findIndex((s) => s[0] >= altitude))
  const a = SKY[i - 1]!
  const b = SKY[i]!
  const t = (altitude - a[0]) / (b[0] - a[0])
  const mix = (k: 1 | 2 | 3) => Math.round(a[k] + (b[k] - a[k]) * t)
  return `rgb(${mix(1)} ${mix(2)} ${mix(3)})`
}

const HEIGHT = 220
const STEPS = 144
const SUN_RADIUS = 10
const LINE_HEIGHT = 17

interface Props {
  city: City
  jdn: number
  times: Record<PrayerName, number>
  now: number
  format: (ms: number) => string
}

/** The sun's real altitude through the day, with each prayer at the point that defines it. */
export function SunChart({ city, jdn, times, now, format }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e!.contentRect.width))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])

  const day = useMemo(() => {
    const start = zonedInstant(jdn, 0, city.zone)
    const end = zonedInstant(jdn + 1, 0, city.zone)
    const samples = Array.from({ length: STEPS + 1 }, (_, i) =>
      sunAltitude(start + ((end - start) * i) / STEPS, city.lat, city.lon))
    return {
      start, end, samples,
      top: Math.max(12, ...samples) + 24,
      bottom: Math.min(-24, ...samples) - 8,
      hours: [3, 6, 9, 12, 15, 18, 21].map((h) => ({ h, at: zonedInstant(jdn, h, city.zone) })),
    }
  }, [city, jdn])

  const x = (ms: number) => ((ms - day.start) / (day.end - day.start)) * width
  const y = (alt: number) => ((day.top - alt) / (day.top - day.bottom)) * HEIGHT
  const at = (ms: number) => sunAltitude(ms, city.lat, city.lon)
  const horizon = y(0)
  const line = day.samples.map((a, i) => `${i ? 'L' : 'M'}${((width * i) / STEPS).toFixed(1)} ${y(a).toFixed(1)}`).join('')
  const sun = now >= day.start && now <= day.end ? { x: x(now), y: y(at(now)) } : null

  /** Prayer dots with a spot for each label, clear of the sun and of the neighbouring label. */
  const marks = PRAYERS
    // Isha can fall after midnight in northern summers; that dot belongs to tomorrow.
    .filter((p) => times[p] >= day.start && times[p] <= day.end)
    .map((p) => {
      const px = x(times[p])
      const py = y(at(times[p]))
      const morning = p === 'fajr' || p === 'sunrise'
      const middle = p === 'dhuhr'
      const left = morning ? px > 74 : px > width - 74
      // How far the sun lies from the dot, measured towards the label. If it would cover the text, the text goes past it.
      const ahead = sun === null ? -Infinity : middle ? Math.abs(sun.x - px) : left ? px - sun.x : sun.x - px
      const reach = 10 + prayerLabel(p, jdn).en.length * 8.5 + SUN_RADIUS
      const sunNear = sun !== null && Math.abs(sun.y - py) < 20 && ahead > -SUN_RADIUS - 10 && ahead < reach
      const gap = sunNear ? Math.max(10, ahead + SUN_RADIUS + 8) : 10
      return {
        p, px, py,
        anchor: middle ? 'middle' : left ? 'end' : 'start',
        tx: middle ? px : px + (left ? -gap : gap),
        ty: middle ? py - (sunNear ? SUN_RADIUS + 8 : 12) : py + 4,
      } as const
    })
  const labelY = (p: PrayerName, ty: number) => {
    // Fajr sits under Sunrise and Isha under Maghrib; push them down when the pair is tight.
    const above = p === 'fajr' ? 'sunrise' : p === 'isha' ? 'maghrib' : null
    const neighbour = above && marks.find((m) => m.p === above)
    return neighbour ? Math.max(ty, neighbour.ty + LINE_HEIGHT) : ty
  }

  return (
    <div
      ref={box} style={{ height: HEIGHT }} role="img"
      aria-label={`The sun’s height through the day in ${city.name}. It is now ${Math.round(Math.abs(at(now)))} degrees ${at(now) >= 0 ? 'above' : 'below'} the horizon.`}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT}>
          <defs>
            <linearGradient id="sky">
              {day.samples.map((a, i) => <stop key={i} offset={i / STEPS} stopColor={sky(a)} />)}
            </linearGradient>
          </defs>
          <rect width={width} height={HEIGHT} fill="url(#sky)" />
          <rect y={horizon} width={width} height={HEIGHT - horizon} fill="#0b1030" opacity={0.28} />
          <line x1={0} x2={width} y1={horizon} y2={horizon} stroke="#fff" strokeOpacity={0.55} />
          {width > 520 && <text className="fill-white text-xs" x={8} y={horizon - 6}>Horizon</text>}
          {day.hours.filter(({ h }) => width > 520 || h % 6 === 0).map(({ h, at: ms }) => (
            <text key={h} className="fill-white text-xs" x={x(ms)} y={HEIGHT - 8} textAnchor="middle">
              {formatTime(ms, city.zone, false)}
            </text>
          ))}
          <path d={line} fill="none" stroke="#fff" strokeWidth={2} strokeOpacity={0.85} />
          {sun && (
            <g>
              <line x1={sun.x} x2={sun.x} y1={0} y2={HEIGHT} stroke="#fff" strokeOpacity={0.35} strokeDasharray="2 4" />
              <circle cx={sun.x} cy={sun.y} r={SUN_RADIUS} fill="#ffc766" stroke="#fff" strokeWidth={2} />
            </g>
          )}
          {marks.map(({ p, px, py, anchor, tx, ty }) => (
            <g key={p}>
              <title>{`${prayerLabel(p, jdn).en} ${format(times[p])}`}</title>
              <circle cx={px} cy={py} r={4.5} fill="#fff" stroke="#1b2146" strokeWidth={1} />
              <text className="fill-white text-sm font-semibold" x={tx} y={labelY(p, ty)} textAnchor={anchor}>{prayerLabel(p, jdn).en}</text>
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
