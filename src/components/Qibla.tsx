import { useMemo } from 'preact/compat'
import type { City } from '../lib/cities.ts'
import { horizonAltitude, sunAltitude, sunAzimuth } from '../lib/prayer.ts'
import { KAABA, compassPoint, distanceKm, qiblaBearing, sunAlongQibla } from '../lib/qibla.ts'
import { useNow } from '../hooks.ts'
import { localTime, zonedInstant } from '../lib/timezone.ts'
import { rich, useText } from '../text.tsx'
import { Place } from './Place.tsx'
import { Rows, SkyPanel } from './ui.tsx'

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
    return <section className="mt-6 grid grid-cols-1 gap-4" aria-label={t.pages.qibla}><Place city={city} /><p>{t.qibla.atKaaba}</p></section>

  return (
    <section aria-label={t.pages.qibla}>
      <SkyPanel altitude={sunAltitude(now, lat, lon)} className="mt-4 grid grid-cols-1 items-center gap-x-8 gap-y-2 p-4 sm:mt-6 sm:p-8 md:grid-cols-2">
        <div className="min-w-0">
          <Place city={city} className="mb-3 sm:mb-6" />
          <p className="text-lg font-medium sm:text-2xl">{t.qibla.face}</p>
          <p className="text-[clamp(3.25rem,17vw,4.5rem)] leading-none font-medium tracking-tighter tabular-nums lg:text-8xl">{number(bearing, 1)}°</p>
          <p className="mt-2 text-muted sm:text-lg">{fill(t.qibla.clockwise, { direction: t.compass[compassPoint(bearing)] })}</p>
        </div>
        <svg
          className="w-full max-w-72 justify-self-center sm:max-w-96" viewBox="-190 -190 380 380" role="img"
          aria-label={fill(t.qibla.compass, { degrees: number(bearing, 1), direction: t.compass[compassPoint(bearing)] })}
        >
          <circle r={R} className="fill-ground stroke-neutral" strokeWidth={2} />
          {Array.from({ length: 72 }, (_, i) => {
            const [x1, y1] = polar(i * 5, R - (i % 18 === 0 ? 16 : i % 6 === 0 ? 11 : 5))
            const [x2, y2] = polar(i * 5, R)
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-muted" strokeWidth={1.5} />
          })}
          {(['north', 'east', 'south', 'west'] as const).map((d, i) => {
            const [x, y] = polar(i * 90, R - 32)
            return (
              <text key={d} x={x} y={y} textAnchor="middle" dominantBaseline="central" className={`text-lg font-semibold ${d === 'north' ? 'fill-secondary' : 'fill-muted'}`}>{t.compassLetters[d]}</text>
            )
          })}
          <path d="M0 -112 L13 26 L0 14 L-13 26 Z" className="fill-base-content" transform={`rotate(${bearing})`} />
          <g transform={`translate(${kx} ${ky})`}>
            <circle r={24} className="fill-base-100 stroke-base-content" strokeWidth={3} />
            <rect x={-11} y={-11} width={22} height={22} rx={1.5} fill="#14172b" stroke="#d9a441" />
            <path d="M-11 -4.5H11" stroke="#d9a441" strokeWidth={3} />
          </g>
          {sunUp && <circle cx={sx} cy={sy} r={10} className="fill-accent stroke-[#9a5f12]" strokeWidth={2}><title>{t.qibla.sunNow}</title></circle>}
        </svg>
      </SkyPanel>
      <div className="mt-8 grid gap-x-16 gap-y-8 sm:px-8 md:grid-cols-2">
        <Rows
          rows={[
            { label: t.qibla.distance, value: fill(t.units.kilometres, { km: number(km, 0, true) }) },
            { label: t.qibla.kaaba, value: <bdi dir="ltr">{`${KAABA.lat}, ${KAABA.lon}`}</bdi> },
            ...(sunUp ? [{ label: t.qibla.sunNowDot, value: join([`${number(sun, 0)}°`, t.compass[compassPoint(sun)]]) }] : []),
          ]}
        />
        <div>
          <h2 className="mb-3">{t.qibla.withSun}</h2>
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
          <p className="mt-4 text-sm text-muted">
            {t.qibla.magnetic}
          </p>
        </div>
      </div>
    </section>
  )
}
