import { horizonAltitude } from '../lib/prayer.ts'
import { compassPoint } from '../lib/qibla.ts'
import { useText } from '../text.tsx'

export interface SkyPosition {
  altitude: number
  azimuth: number
  climbing: boolean
  /** The point on Earth it is straight above. */
  overhead: { lat: number; lon: number }
}

/** Refraction keeps a body in view until its centre is a little below the horizon. */
const isUp = (altitude: number) => altitude > horizonAltitude(0)

const DOT = {
  sun: { up: 'fill-accent stroke-[#9a5f12]', down: 'fill-base-200 stroke-sun-edge' },
  moon: { up: 'fill-moon-lit stroke-[#7c7650]', down: 'fill-base-200 stroke-moon-edge' },
}

/**
 * The sky as a circle: north at the top, the rim is the horizon and the centre is straight
 * overhead. When the body is down, a hollow dot on the rim marks its direction.
 */
export function SkyDial({ body, position, size }: { body: 'sun' | 'moon'; position: SkyPosition; size: number }) {
  const { t } = useText()
  const up = isUp(position.altitude)
  const r = up ? (1 - Math.max(0, position.altitude) / 90) * 34 : 34
  const a = ((position.azimuth - 90) * Math.PI) / 180
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r={34} className="fill-none stroke-muted" strokeWidth={1.5} />
      <circle r={17} className="fill-none stroke-base-300" />
      <path d="M-34 0H34M0 -34V34" className="fill-none stroke-base-300" />
      <text y={-42} className="fill-muted text-xs font-semibold" textAnchor="middle" dominantBaseline="central">{t.compassLetters.north}</text>
      <circle cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={7} className={DOT[body][up ? 'up' : 'down']} strokeWidth={2} />
    </svg>
  )
}

export function SkyNow({ body, position: { altitude, azimuth, climbing, overhead } }: { body: 'sun' | 'moon'; position: SkyPosition }) {
  const { t, fill, number } = useText()
  const up = isUp(altitude)
  const height = up && altitude < 0
    ? t.sky.onHorizon
    : fill(up ? t.sky.above : t.sky.below, { degrees: number(Math.abs(altitude), 1) })
  /** e.g. "23.4° S, 68.1° E", with no line break before the letter. */
  const point = [
    `${number(Math.abs(overhead.lat), 1)}°\u00a0${overhead.lat < 0 ? t.compassLetters.south : t.compassLetters.north}`,
    `${number(Math.abs(overhead.lon), 1)}°\u00a0${overhead.lon < 0 ? t.compassLetters.west : t.compassLetters.east}`,
  ].join(t.app.separator)
  return (
    <p className="mt-2">
      <strong className="font-semibold">{fill(body === 'sun' ? t.sky.sunNow : t.sky.moonNow, { height })}</strong>
      <span className="block text-sm text-muted">
        {fill(climbing ? t.sky.climbing : t.sky.sinking, { degrees: number(azimuth, 1), direction: t.compass[compassPoint(azimuth)] })}{' '}
        {fill(t.sky.overhead, { point })}
      </span>
    </p>
  )
}
