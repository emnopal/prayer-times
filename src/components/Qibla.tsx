import { useMemo } from 'react'
import type { City } from '../lib/cities.ts'
import { horizonAltitude, sunAltitude, sunAzimuth } from '../lib/prayer.ts'
import { KAABA, compassName, distanceKm, qiblaBearing, sunAlongQibla } from '../lib/qibla.ts'
import { formatTime, localTime, zonedInstant } from '../lib/timezone.ts'
import { useNow } from './Today.tsx'
import { Rows } from './ui.tsx'

const R = 150
const polar = (degrees: number, r: number) => {
  const a = ((degrees - 90) * Math.PI) / 180
  return [Math.cos(a) * r, Math.sin(a) * r] as const
}

export function Qibla({ city, hour12 }: { city: City; hour12: boolean }) {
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
    return <section className="mt-5"><p>You are at the Kaaba. Face it directly.</p></section>

  return (
    <section className="mt-5 grid items-center gap-x-10 gap-y-5 md:grid-cols-2" aria-label="Qibla">
      <svg
        className="w-full max-w-72 justify-self-center sm:max-w-104" viewBox="-190 -190 380 380" role="img"
        aria-label={`Compass with north at the top. The Kaaba is at ${bearing.toFixed(1)} degrees, ${compassName(bearing)}.`}
      >
        <circle r={R} className="fill-base-100 stroke-neutral" strokeWidth={2} />
        {Array.from({ length: 72 }, (_, i) => {
          const [x1, y1] = polar(i * 5, R - (i % 18 === 0 ? 16 : i % 6 === 0 ? 11 : 5))
          const [x2, y2] = polar(i * 5, R)
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-muted" strokeWidth={1.5} />
        })}
        {['N', 'E', 'S', 'W'].map((d, i) => {
          const [x, y] = polar(i * 90, R - 32)
          return (
            <text key={d} x={x} y={y} textAnchor="middle" dominantBaseline="central" className={`text-lg font-semibold ${d === 'N' ? 'fill-secondary' : 'fill-muted'}`}>{d}</text>
          )
        })}
        <path d="M0 -112 L13 26 L0 14 L-13 26 Z" className="fill-base-content" transform={`rotate(${bearing})`} />
        <g transform={`translate(${kx} ${ky})`}>
          <circle r={24} className="fill-base-200 stroke-base-content" strokeWidth={3} />
          <rect x={-11} y={-11} width={22} height={22} rx={1.5} fill="#14172b" stroke="#d9a441" />
          <path d="M-11 -4.5H11" stroke="#d9a441" strokeWidth={3} />
        </g>
        {sunUp && <circle cx={sx} cy={sy} r={10} className="fill-accent stroke-[#9a5f12]" strokeWidth={2}><title>The sun now</title></circle>}
      </svg>

      <div>
        <p className="text-lg">From {city.name}, face</p>
        <p className="text-6xl leading-none font-medium tracking-tight tabular-nums">{bearing.toFixed(1)}°</p>
        <p className="mb-3.5 text-muted">clockwise from true north, towards the {compassName(bearing)}.</p>
        <Rows
          rows={[
            { label: 'Distance to the Kaaba', value: `${Math.round(km).toLocaleString('en')} km` },
            { label: 'Your coordinates', value: `${lat.toFixed(4)}, ${lon.toFixed(4)}` },
            { label: 'The Kaaba', value: `${KAABA.lat}, ${KAABA.lon}` },
            ...(sunUp ? [{ label: 'The sun now (yellow dot)', value: `${sun.toFixed(0)}°, ${compassName(sun)}` }] : []),
          ]}
        />
        <h2 className="mt-5 mb-1.5">Find it with the sun</h2>
        {alignments.length > 0 ? (
          <ul className="grid gap-1">
            {alignments.map((a) => (
              <li key={a.at}>
                At <strong>{formatTime(a.at, zone, hour12)}</strong> today, {a.toward
                  ? 'the sun is exactly in the direction of the qibla. Shadows point directly away from it.'
                  : 'the sun is exactly opposite. Your shadow points to the qibla.'}
              </li>
            ))}
          </ul>
        ) : (
          <p>The sun doesn’t line up with the qibla here today.</p>
        )}
        <p className="mt-2.5 text-sm text-muted">
          A magnetic compass points to magnetic north, which can be several degrees away from true north
          depending on where you are. Allow for that, or use the sun.
        </p>
      </div>
    </section>
  )
}
