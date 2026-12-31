import { useEffect, useState } from 'react'
import { fromJdn, islamicEvent, type HijriOptions } from '../lib/calendars.ts'
import type { City } from '../lib/cities.ts'
import { illumination, moonElongation, moonOfDay, moonPosition, nextMoon, sublunarPoint } from '../lib/moon.ts'
import { FALLBACK_LATITUDE, PRAYERS, hijriDayAt, subsolarPoint, sunAltitude, sunAzimuth, type CalcOptions } from '../lib/prayer.ts'
import { compassPoint, qiblaBearing } from '../lib/qibla.ts'
import { seasonOf, type SeasonStyle } from '../lib/season.ts'
import { localTime, utcOffset, zonedInstant } from '../lib/timezone.ts'
import { usePrayerDays } from '../queries.ts'
import { textFor, useText, type Text } from '../text.tsx'
import { Moon } from './Moon.tsx'
import { SkyDial, SkyNow, type SkyPosition } from './SkyNow.tsx'
import { Status } from './Status.tsx'
import { SunChart } from './SunChart.tsx'
import { Notice } from './controls.tsx'

interface Props {
  city: City
  calc: CalcOptions
  /** The name of the method in use. */
  method: string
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
function change({ t, fill }: Text, ms: number) {
  const s = Math.round(Math.abs(ms) / 1000)
  if (s === 0) return t.today.daylightSame
  const parts = { minutes: Math.floor(s / 60), seconds: s % 60 }
  const amount = fill(parts.minutes === 0 ? t.units.seconds : parts.seconds === 0 ? t.units.minutes : t.units.minutesSeconds, parts)
  return fill(ms > 0 ? t.today.daylightLonger : t.today.daylightShorter, { amount })
}

export function Today({ city, calc, method, hijri, hour12, atMaghrib, seasons }: Props) {
  const text = useText()
  const { t, fill, number, digits, prayer } = text
  const now = useNow(1000)
  const { jdn } = localTime(now, city.zone)
  // Yesterday is included because at high latitudes its Isha can fall after midnight.
  const { data, isError } = usePrayerDays(city, [jdn - 1, jdn, jdn + 1], calc, hijri)
  const today = data?.find((d) => d.jdn === jdn)
  if (!data || !today) return <Status failed={isError} />

  const upcoming = data.flatMap((d) => PRAYERS.map((name) => ({ name, at: d.times[name], jdn: d.jdn }))).filter((e) => e.at > now)
  const next = upcoming[0]!
  const time = (ms: number) => text.time(ms, city.zone, hour12)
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
  const coming = [{ message: t.today.nextFullMoon, at: nextMoon(now, 180) }, { message: t.today.nextNewMoon, at: nextMoon(now, 0) }]
    .toSorted((a, b) => a.at - b.at)
    .map((m) => fill(m.message, { date: text.date('gregorian', fromJdn('gregorian', localTime(m.at, city.zone).jdn, hijri)) }))

  const facts = [
    [t.prayers.imsak, time(today.imsak)],
    [t.today.midnight, time(today.midnight)],
    [t.today.lastThird, time(today.lastThird)],
    [t.today.qibla, `${number(qibla, 0)}° ${t.compass[compassPoint(qibla)]}`],
    // In plain digits, so they can be copied into a map.
    [t.today.coordinates, <bdi key="coordinates" dir="ltr">{city.lat.toFixed(4)}, {city.lon.toFixed(4)}</bdi>],
    [t.today.elevation, fill(t.units.metres, { metres: city.elevation })],
  ] as const

  return (
    <section aria-label={t.today.label}>
      {/* On phones the dates come after the times, so the six times fit on the first screen. */}
      <div className="mt-6 grid gap-y-5 sm:grid-cols-[1fr_auto] sm:gap-x-8">
        <div className="self-end">
          <p className="text-lg">{fill(t.today.countdown, { prayer: prayer(next.name, next.jdn) })}</p>
          <p className="text-6xl leading-none font-medium tracking-tight tabular-nums" role="timer">{digits(countdown(next.at - now))}</p>
          <p className="mt-1 text-muted-foreground">{fill(next.at >= zonedInstant(jdn + 1, 0, city.zone) ? t.today.atTomorrow : t.today.at, { time: time(next.at) })}</p>
        </div>
        <div className="overflow-hidden rounded-xl sm:col-span-full">
          <SunChart city={city} jdn={jdn} times={today.times} now={now} format={time} />
          <ol className="grid grid-cols-3 gap-px bg-border md:grid-cols-6">
            {PRAYERS.map((p) => {
              const isNext = next.name === p && next.jdn === jdn
              return (
                <li
                  key={p} data-next={isNext || undefined}
                  className={`grid grid-cols-[1fr_auto] items-baseline px-2 py-2 sm:px-3.5 sm:py-2.5 ${isNext ? 'bg-sun text-sun-foreground' : 'bg-card'}`}
                >
                  <span>{prayer(p, jdn)}</span>
                  {/* The Arabic name too, unless the first name is already in that script. Three across leave no room on narrow phones. */}
                  {!text.rtl && <span className={`hidden font-display text-sm min-[385px]:inline sm:text-base ${isNext ? '' : 'text-muted-foreground'}`} lang="ar" dir="rtl">{textFor('ar').prayer(p, jdn)}</span>}
                  <time className={`col-span-full text-xl whitespace-nowrap sm:text-2xl ${p === 'sunrise' && !isNext ? 'text-muted-foreground' : 'font-semibold'}`}>{time(today.times[p])}</time>
                </li>
              )
            })}
          </ol>
        </div>
        <div className="sm:col-start-2 sm:row-start-1">
          <p className="mb-1.5 text-2xl font-medium">
            <time>{text.time(now, city.zone, hour12, true)}</time>{' '}
            <small className="text-sm font-normal text-muted-foreground"><bdi dir="ltr">{utcOffset(now, city.zone)}</bdi></small>
          </p>
          <dl className="grid grid-cols-[minmax(5.25rem,auto)_1fr] gap-x-2 gap-y-0.5">
            <dt>{text.weekday(jdn)}</dt>
            <dd>
              {text.date('gregorian', fromJdn('gregorian', jdn, hijri))}{' '}
              <small className="inline-block text-sm text-muted-foreground">{t.seasons[season]}</small>
            </dd>
            <dt>{t.calendar.hijri}</dt>
            <dd>
              {text.date('hijri', h)}{' '}
              {hijriJdn > jdn && <small className="inline-block text-sm text-muted-foreground">{t.today.sinceMaghrib}</small>}{' '}
              {event && <small className="inline-block text-sm font-semibold text-event">{t.events[event]}</small>}
            </dd>
            <dt>{t.calendar.persian}</dt>
            <dd>{text.date('persian', fromJdn('persian', jdn, hijri))}</dd>
            <dt>{t.today.unixTime}</dt>
            <dd>{number(Math.floor(now / 1000))}</dd>
          </dl>
        </div>
      </div>
      <p className="mt-4 flex flex-wrap items-center sm:mt-2 gap-x-5">
        <span><span className="text-muted-foreground">{t.today.madhab}</span> <strong className="font-semibold">{t.madhabs[calc.madhab]}</strong></span>
        <span><span className="text-muted-foreground">{t.today.method}</span> <strong className="font-semibold">{method}</strong></span>
        <a className="inline-flex underline decoration-1 min-h-control items-center underline-offset-4 hover:decoration-2" href="#methods">{t.today.changeMethod}</a>
      </p>
      {today.estimated && (
        <Notice>
          {fill(t.today.estimated, { city: city.name, latitude: FALLBACK_LATITUDE })}
        </Notice>
      )}

      <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
        <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-start gap-x-3.5">
          <SkyDial body="sun" position={sun} size={84} />
          <div>
            <h2 className="text-lg">{t.today.daylight}</h2>
            <p className="text-xl font-semibold">{text.duration(today.daylight)}</p>
            <p className="text-sm text-muted-foreground">
              {today.daylight === 0 ? t.today.noSunrise
                : today.daylight === 86_400_000 ? t.today.noSunset
                : change(text, today.daylight - data.find((d) => d.jdn === jdn - 1)!.daylight)}
            </p>
            <SkyNow body="sun" position={sun} />
          </div>
        </div>
        <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-start gap-x-3.5">
          <div className="grid justify-items-center gap-1">
            <Moon elongation={elongation} south={city.lat < 0} size={40} />
            <SkyDial body="moon" position={moonInSky} size={84} />
          </div>
          <div>
            <h2 className="text-lg">{t.today.moon}</h2>
            <p className="text-xl font-semibold">{text.moon(moon.phase)}</p>
            <p className="text-sm text-muted-foreground">{fill(t.today.moonLit, { percent: Math.round(illumination(elongation) * 100), first: coming[0]!, second: coming[1]! })}</p>
            <SkyNow body="moon" position={moonInSky} />
          </div>
        </div>
      </div>

      <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-2.5 border-t pt-5">
        {facts.map(([label, value]) => (
          <div key={label}><dt className="text-sm">{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  )
}
