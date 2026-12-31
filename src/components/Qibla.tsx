import { useMemo } from 'react'
import type { City } from '../lib/cities.ts'
import { horizonAltitude, sunAltitude, sunAzimuth } from '../lib/prayer.ts'
import { KAABA, compassPoint, distanceKm, qiblaBearing, sunAlongQibla } from '../lib/qibla.ts'
import { localTime, zonedInstant } from '../lib/timezone.ts'
import { rich, useText } from '../text.tsx'
import { useNow } from './Today.tsx'
import { Rows } from './controls.tsx'

const R = 150
const polar = (degrees: number, r: number) => {
  const a = ((degrees - 90) * Math.PI) / 180
  return [Math.cos(a) * r, Math.sin(a) * r] as const
}

export function Qibla({ city, hour12 }: { city: City; hour12: boolean }) {
  const { t, fill, number, time, join } = useText()
  const now = useNow(10_000)
  const { jdn } = localTime(now, city.zone)
  const { lat, lon, zone } = city
  const bearing = qiblaBearing(lat, lon)
  const km = distanceKm(lat, lon, KAABA.lat, KAABA.lon)
  const alignments = useMemo(() => {
    const start = zonedInstant(jdn, 0, zone)
    const end = zonedInstant(jdn + 1, 0, zone)
    // Shadows need the sun properly up.
    return sunAlongQibla(lat, lon, start, end).filter((a) => sunAltitude(a.at, lat, lon) > 3)
  }, [jdn, lat, lon, zone])
  const sunUp = sunAltitude(now, lat, lon) > horizonAltitude(0)
  const sun = sunAzimuth(now, lat, lon)
  const [kx, ky] = polar(bearing, R)
  const [sx, sy] = polar(sun, R)

  if (km < 0.5)
    return <section className="mt-6"><p>{t.qibla.atKaaba}</p></section>

  return (
    <section className="mt-6 grid items-center gap-x-10 gap-y-5 md:grid-cols-2" aria-label={t.pages.qibla}>
      <svg
        className="w-full max-w-72 justify-self-center sm:max-w-104" viewBox="-190 -190 380 380" role="img"
        aria-label={fill(t.qibla.compass, { degrees: number(bearing, 1), direction: t.compass[compassPoint(bearing)] })}
      >
        <circle r={R} className="fill-card stroke-input" strokeWidth={2} />
        {Array.from({ length: 72 }, (_, i) => {
          const [x1, y1] = polar(i * 5, R - (i % 18 === 0 ? 16 : i % 6 === 0 ? 11 : 5))
          const [x2, y2] = polar(i * 5, R)
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-muted-foreground" strokeWidth={1.5} />
        })}
        {(['north', 'east', 'south', 'west'] as const).map((d, i) => {
          const [x, y] = polar(i * 90, R - 32)
          return (
            <text key={d} x={x} y={y} textAnchor="middle" dominantBaseline="central" className={`text-lg font-semibold ${d === 'north' ? 'fill-event' : 'fill-muted-foreground'}`}>{t.compassLetters[d]}</text>
          )
        })}
        <path d="M0 -112 L13 26 L0 14 L-13 26 Z" className="fill-foreground" transform={`rotate(${bearing})`} />
        <g transform={`translate(${kx} ${ky})`}>
          <circle r={24} className="fill-background stroke-foreground" strokeWidth={3} />
          <rect x={-11} y={-11} width={22} height={22} rx={1.5} fill="#14172b" stroke="#d9a441" />
          <path d="M-11 -4.5H11" stroke="#d9a441" strokeWidth={3} />
        </g>
        {sunUp && <circle cx={sx} cy={sy} r={10} className="fill-sun stroke-[#9a5f12]" strokeWidth={2}><title>{t.qibla.sunNow}</title></circle>}
      </svg>

      <div>
        <p className="text-lg">{fill(t.qibla.face, { city: city.name })}</p>
        <p className="text-6xl leading-none font-medium tracking-tight tabular-nums">{number(bearing, 1)}°</p>
        <p className="mb-3.5 text-muted-foreground">{fill(t.qibla.clockwise, { direction: t.compass[compassPoint(bearing)] })}</p>
        <Rows
          rows={[
            { label: t.qibla.distance, value: fill(t.units.kilometres, { km: number(km, 0, true) }) },
            { label: t.qibla.yourCoordinates, value: <bdi dir="ltr">{`${lat.toFixed(4)}, ${lon.toFixed(4)}`}</bdi> },
            { label: t.qibla.kaaba, value: <bdi dir="ltr">{`${KAABA.lat}, ${KAABA.lon}`}</bdi> },
            ...(sunUp ? [{ label: t.qibla.sunNowDot, value: join([`${number(sun, 0)}°`, t.compass[compassPoint(sun)]]) }] : []),
          ]}
        />
        <h2 className="mt-8 mb-2">{t.qibla.withSun}</h2>
        {alignments.length > 0 ? (
          <ul className="grid gap-1">
            {alignments.map((a) => (
              <li key={a.at}>
                {rich(a.toward ? t.qibla.sunToward : t.qibla.sunOpposite, { time: <strong>{time(a.at, zone, hour12)}</strong> })}
              </li>
            ))}
          </ul>
        ) : (
          <p>{t.qibla.noSun}</p>
        )}
        <p className="mt-2.5 text-sm text-muted-foreground">
          {t.qibla.magnetic}
        </p>
      </div>
    </section>
  )
}
