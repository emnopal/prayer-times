import { useEffect, useState } from 'react'
import { prayerLabel } from '../labels.ts'
import { WEEKDAYS, formatDate, fromJdn, islamicEvent, weekdayOf, type HijriOptions } from '../lib/calendars.ts'
import type { City } from '../lib/cities.ts'
import { illumination, moonElongation, moonOfDay, moonPosition, nextMoon, sublunarPoint } from '../lib/moon.ts'
import { MADHABS } from '../lib/methods.ts'
import { PRAYERS, hijriDayAt, subsolarPoint, sunAltitude, sunAzimuth, type CalcOptions } from '../lib/prayer.ts'
import { compassName, qiblaBearing } from '../lib/qibla.ts'
import { seasonOf, type SeasonStyle } from '../lib/season.ts'
import { formatDuration, formatTime, localTime, utcOffset, zonedInstant } from '../lib/timezone.ts'
import { usePrayerDays } from '../queries.ts'
import { Moon } from './Moon.tsx'
import { SkyDial, SkyNow, type SkyPosition } from './SkyNow.tsx'
import { Status } from './Status.tsx'
import { SunChart } from './SunChart.tsx'
import { Notice } from './ui.tsx'

interface Props {
  city: City
  calc: CalcOptions
  hijri: HijriOptions
  hour12: boolean
  atMaghrib: boolean
  seasons: SeasonStyle
}

export function useNow(everyMs: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}

function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}

/** How today's daylight compares with yesterday's. */
function change(ms: number) {
  const s = Math.round(Math.abs(ms) / 1000)
  if (s === 0) return 'the same as yesterday'
  const amount = [s >= 60 && `${Math.floor(s / 60)} min`, s % 60 > 0 && `${s % 60} s`].filter(Boolean).join(' ')
  return `${amount} ${ms > 0 ? 'longer' : 'shorter'} than yesterday`
}

export function Today({ city, calc, hijri, hour12, atMaghrib, seasons }: Props) {
  const now = useNow(1000)
  const { jdn } = localTime(now, city.zone)
  // Yesterday is included because at high latitudes its Isha can fall after midnight.
  const { data, isError } = usePrayerDays(city, [jdn - 1, jdn, jdn + 1], calc, hijri)
  const today = data?.find((d) => d.jdn === jdn)
  if (!data || !today) return <Status failed={isError} />

  const upcoming = data.flatMap((d) => PRAYERS.map((name) => ({ name, at: d.times[name], jdn: d.jdn }))).filter((e) => e.at > now)
  const next = upcoming[0]!
  const time = (ms: number) => formatTime(ms, city.zone, hour12)
  const hijriJdn = atMaghrib ? hijriDayAt(now, jdn, data) : jdn
  const h = fromJdn('hijri', hijriJdn, hijri)
  const event = islamicEvent(h)
  const qibla = qiblaBearing(city.lat, city.lon)
  const moon = moonOfDay(zonedInstant(jdn, 0, city.zone), zonedInstant(jdn + 1, 0, city.zone))
  const elongation = moonElongation(now)
  const sunHeight = (ms: number) => sunAltitude(ms, city.lat, city.lon)
  const sun: SkyPosition = {
    altitude: sunHeight(now),
    azimuth: sunAzimuth(now, city.lat, city.lon),
    climbing: sunHeight(now + 60_000) > sunHeight(now),
    overhead: subsolarPoint(now),
  }
  const moonNow = moonPosition(now, city.lat, city.lon)
  const moonInSky: SkyPosition = {
    ...moonNow,
    climbing: moonPosition(now + 60_000, city.lat, city.lon).altitude > moonNow.altitude,
    overhead: sublunarPoint(now),
  }
  const season = seasonOf(zonedInstant(jdn + 1, 0, city.zone), fromJdn('gregorian', jdn, hijri).month, city, seasons)
  const coming = [{ name: 'full moon', at: nextMoon(now, 180) }, { name: 'new moon', at: nextMoon(now, 0) }]
    .toSorted((a, b) => a.at - b.at)
    .map((m) => `${m.name} on ${formatDate('gregorian', fromJdn('gregorian', localTime(m.at, city.zone).jdn, hijri))}`)

  const facts = [
    ['Imsak', time(today.imsak)],
    ['Middle of the night', time(today.midnight)],
    ['Last third begins', time(today.lastThird)],
    ['Qibla', `${qibla.toFixed(0)}° ${compassName(qibla)}`],
    ['Coordinates', `${city.lat.toFixed(4)}, ${city.lon.toFixed(4)}`],
    ['Elevation', `${city.elevation} m`],
  ]

  return (
    <section aria-label="Today">
      <div className="mt-5 mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="text-lg">{prayerLabel(next.name, next.jdn).en} in</p>
          <p className="text-6xl leading-none font-medium tracking-tight tabular-nums" role="timer">{countdown(next.at - now)}</p>
          <p className="text-muted">at {time(next.at)}{next.at >= zonedInstant(jdn + 1, 0, city.zone) && ' tomorrow'}</p>
        </div>
        <div>
          <p className="mb-1.5 text-2xl font-medium">
            <time>{formatTime(now, city.zone, hour12, true)}</time>{' '}
            <small className="text-sm font-normal text-muted">{utcOffset(now, city.zone)}</small>
          </p>
          <dl className="grid grid-cols-[5.25rem_auto] gap-y-0.5">
            <dt>{WEEKDAYS[weekdayOf(jdn)]}</dt>
            <dd>
              {formatDate('gregorian', fromJdn('gregorian', jdn, hijri))}{' '}
              <small className="inline-block text-sm text-muted">{season}</small>
            </dd>
            <dt>Hijri</dt>
            <dd>
              {formatDate('hijri', h)}{' '}
              {hijriJdn > jdn && <small className="inline-block text-sm text-muted">since Maghrib</small>}{' '}
              {event && <small className="inline-block text-sm font-semibold text-secondary">{event}</small>}
            </dd>
            <dt>Persian</dt>
            <dd>{formatDate('persian', fromJdn('persian', jdn, hijri))}</dd>
            <dt>Unix time</dt>
            <dd>{Math.floor(now / 1000)}</dd>
          </dl>
        </div>
      </div>

      <div className="overflow-hidden rounded-box">
        <SunChart city={city} jdn={jdn} times={today.times} now={now} format={time} />
        <ol className="grid grid-cols-3 gap-px bg-base-300 md:grid-cols-6">
          {PRAYERS.map((p) => {
            const isNext = next.name === p && next.jdn === jdn
            return (
              <li
                key={p} data-next={isNext || undefined}
                className={`grid grid-cols-[1fr_auto] items-baseline px-2 py-2 sm:px-3.5 sm:py-2.5 ${isNext ? 'bg-accent text-accent-content' : 'bg-base-100'}`}
              >
                <span>{prayerLabel(p, jdn).en}</span>
                {/* Three across leaves no room for both names on narrow phones. */}
                <span className={`hidden font-display text-sm min-[385px]:inline sm:text-base ${isNext ? '' : 'text-muted'}`} lang="ar" dir="rtl">{prayerLabel(p, jdn).ar}</span>
                <time className={`col-span-full text-xl whitespace-nowrap sm:text-2xl ${p === 'sunrise' && !isNext ? 'text-muted' : 'font-semibold'}`}>{time(today.times[p])}</time>
              </li>
            )
          })}
        </ol>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-5">
        <span><span className="text-muted">Madhab</span> <strong className="font-semibold">{MADHABS[calc.madhab].name}</strong></span>
        <span><span className="text-muted">Method</span> <strong className="font-semibold">{calc.method.name}</strong></span>
        <a className="link inline-flex min-h-control items-center underline-offset-4 hover:decoration-2" href="#methods">Change madhab or method</a>
      </p>
      {today.estimated && (
        <Notice>
          The sun doesn’t both rise and set in {city.name} today, so these times are estimated from latitude 48.5°. Check with your local mosque.
        </Notice>
      )}

      <div className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2">
        <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-start gap-x-3.5">
          <SkyDial body="sun" position={sun} size={84} />
          <div>
            <h2 className="text-lg">Daylight</h2>
            <p className="text-xl font-semibold">{formatDuration(today.daylight)}</p>
            <p className="text-sm text-muted">
              {today.daylight === 0 ? 'The sun stays below the horizon today.'
                : today.daylight === 86_400_000 ? 'The sun doesn’t set today.'
                : `From actual sunrise to sunset, ${change(today.daylight - data.find((d) => d.jdn === jdn - 1)!.daylight)}.`}
            </p>
            <SkyNow label="Sun" position={sun} />
          </div>
        </div>
        <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-start gap-x-3.5">
          <div className="grid justify-items-center gap-1">
            <Moon elongation={elongation} south={city.lat < 0} size={40} />
            <SkyDial body="moon" position={moonInSky} size={84} />
          </div>
          <div>
            <h2 className="text-lg">Moon</h2>
            <p className="text-xl font-semibold">{moon.name}</p>
            <p className="text-sm text-muted">{Math.round(illumination(elongation) * 100)}% lit now. Next: {coming.join(', then ')}.</p>
            <SkyNow label="Moon" position={moonInSky} />
          </div>
        </div>
      </div>

      <dl className="mt-6 flex flex-wrap gap-x-7 gap-y-2.5 border-t border-base-300 pt-3.5">
        {facts.map(([label, value]) => (
          <div key={label}><dt className="text-sm">{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  )
}
