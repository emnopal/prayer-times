import { useEffect, useMemo, useRef, useState } from 'preact/compat'
import type { City } from '../lib/cities.ts'
import { PRAYERS, sunAltitude, type PrayerName } from '../lib/prayer.ts'
import { skyColour } from '../lib/sky.ts'
import { zonedInstant } from '../lib/timezone.ts'
import { useText } from '../text.tsx'

const HEIGHT = 200
/** The strip under the chart that shows when night, twilight and day fall. */
const STRIP = 6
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
  const { t, fill, number, prayer, time } = useText()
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
  const y = (alt: number) => ((day.top - alt) / (day.top - day.bottom)) * (HEIGHT - STRIP)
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
      const reach = 10 + prayer(p, jdn).length * 8.5 + SUN_RADIUS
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
      // Time runs from left to right in every language, as in the drawing.
      ref={box} dir="ltr" style={{ height: HEIGHT }} role="img"
      aria-label={`${fill(t.today.chart, { city: city.name })} ${fill(at(now) >= 0 ? t.today.chartAbove : t.today.chartBelow, { degrees: number(Math.abs(at(now)), 0) })}`}
    >
      {width > 0 && (
        <svg className="overflow-visible" width={width} height={HEIGHT}>
          <defs>
            <linearGradient id="sky">
              {day.samples.map((a, i) => <stop key={i} offset={i / STEPS} stopColor={skyColour(a)} />)}
            </linearGradient>
          </defs>
          <rect y={horizon} width={width} height={HEIGHT - horizon} className="fill-ground" />
          <rect y={HEIGHT - STRIP} width={width} height={STRIP} fill="url(#sky)" />
          <line x1={0} x2={width} y1={horizon} y2={horizon} stroke="#fff" strokeOpacity={0.55} />
          {width > 520 && <text className="fill-white text-xs" x={8} y={horizon - 6}>{t.today.horizon}</text>}
          {day.hours.filter(({ h }) => width > 520 || h % 6 === 0).map(({ h, at: ms }) => (
            <text key={h} className="fill-white text-xs" x={x(ms)} y={HEIGHT - STRIP - 8} textAnchor="middle">
              {time(ms, city.zone, false)}
            </text>
          ))}
          <path d={line} fill="none" stroke="#fff" strokeWidth={2.5} strokeOpacity={0.9} />
          {sun && (
            <g>
              <line x1={sun.x} x2={sun.x} y1={0} y2={HEIGHT} stroke="#fff" strokeOpacity={0.35} strokeDasharray="2 4" />
              <circle cx={sun.x} cy={sun.y} r={SUN_RADIUS} fill="#ffc766" stroke="#fff" strokeWidth={2} />
            </g>
          )}
          {marks.map(({ p, px, py, anchor, tx, ty }) => (
            <g key={p}>
              <title>{`${prayer(p, jdn)} ${format(times[p])}`}</title>
              <circle cx={px} cy={py} r={4.5} fill="#fff" stroke="#1b2146" strokeWidth={1} />
              <text className="fill-white text-sm font-semibold" x={tx} y={labelY(p, ty)} textAnchor={anchor}>{prayer(p, jdn)}</text>
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
