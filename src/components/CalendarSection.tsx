import { useState } from 'react'
import { LABELS, prayerLabel } from '../labels.ts'
import {
  MAX_JDN, MIN_JDN, WEEKDAYS, addMonths, formatDate, fromJdn, isJummah, islamicEvent, monthDays, monthNames, shortMonth,
  weekdayOf,
  type CalendarId, type HijriOptions,
} from '../lib/calendars.ts'
import type { City } from '../lib/cities.ts'
import { fileName, saveFile, toCsv } from '../lib/csv.ts'
import { moonOfDay } from '../lib/moon.ts'
import { PRAYERS, hijriDayAt, type CalcOptions } from '../lib/prayer.ts'
import { seasonOf, type SeasonStyle } from '../lib/season.ts'
import { formatDuration, formatTime, localTime, zonedInstant } from '../lib/timezone.ts'
import { usePrayerDays } from '../queries.ts'
import { Moon } from './Moon.tsx'
import { Status } from './Status.tsx'
import { useNow } from './Today.tsx'
import { Notice, Rows, Segments, TableBox } from './ui.tsx'

const CALENDARS: { id: CalendarId; label: string }[] = [
  { id: 'gregorian', label: 'Gregorian' },
  { id: 'hijri', label: 'Hijri' },
  { id: 'persian', label: 'Persian' },
]
const VIEWS: { id: 'month' | 'timetable'; label: string }[] = [
  { id: 'month', label: 'Month' },
  { id: 'timetable', label: 'Timetable' },
]
const clamp = (jdn: number) => Math.max(MIN_JDN, Math.min(MAX_JDN, jdn))

interface Props {
  city: City
  calc: CalcOptions
  hijri: HijriOptions
  hour12: boolean
  atMaghrib: boolean
  seasons: SeasonStyle
}

export function CalendarSection({ city, calc, hijri, hour12, atMaghrib, seasons }: Props) {
  const now = useNow(5_000)
  const civilToday = localTime(now, city.zone).jdn
  const { data: around = [] } = usePrayerDays(city, [civilToday - 1, civilToday, civilToday + 1], calc, hijri)
  const [calendar, setCalendar] = useState<CalendarId>('gregorian')
  const [view, setView] = useState<'month' | 'timetable'>('month')
  // In the Hijri view, "today" moves on at Maghrib along with the date.
  const todayJdn = calendar === 'hijri' && atMaghrib ? hijriDayAt(now, civilToday, around) : civilToday
  // null follows today, so the page stays right if left open past midnight.
  const [picked, setPicked] = useState<number | null>(null)
  const [yearText, setYearText] = useState<string | null>(null)

  const selected = picked ?? todayJdn
  const date = fromJdn(calendar, selected, hijri)
  const days = monthDays(calendar, date, hijri)
  const others = CALENDARS.filter((c) => c.id !== calendar)
  const { data = [], isError, isPlaceholderData } = usePrayerDays(city, days, calc, hijri)
  const chosen = data.find((d) => d.jdn === selected)
  /** Unix time, in seconds, when the day starts on local clocks. */
  const unixStart = (jdn: number) => zonedInstant(jdn, 0, city.zone) / 1000
  const moonOn = (jdn: number) => moonOfDay(zonedInstant(jdn, 0, city.zone), zonedInstant(jdn + 1, 0, city.zone))
  const south = city.lat < 0
  const season = seasonOf(zonedInstant(selected + 1, 0, city.zone), fromJdn('gregorian', selected, hijri).month, city, seasons)
  const time = (ms: number) => formatTime(ms, city.zone, hour12)

  /** Move to another month, keeping the day where that month has one. */
  function goTo(year: number, month: number) {
    const target = monthDays(calendar, { year, month, day: 1 }, hijri)
    setPicked(clamp(target[Math.min(date.day, target.length) - 1]!))
  }
  const step = (delta: number) => {
    const m = addMonths(date, delta)
    goTo(m.year, m.month)
  }
  function commitYear() {
    const year = Number(yearText)
    if (yearText && Number.isInteger(year) && year > 0) goTo(Math.min(year, 3100), date.month)
    setYearText(null)
  }
  function onGridKey(e: React.KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!move) return
    e.preventDefault()
    const next = clamp(selected + move)
    setPicked(next)
    requestAnimationFrame(() => document.getElementById(`day-${next}`)?.focus())
  }

  const span = (id: CalendarId) => {
    const a = fromJdn(id, days[0]!, hijri)
    const b = fromJdn(id, days.at(-1)!, hijri)
    const names = monthNames(id)
    return a.year === b.year
      ? a.month === b.month ? `${names[a.month - 1]} ${a.year}` : `${names[a.month - 1]} – ${names[b.month - 1]} ${b.year}`
      : `${names[a.month - 1]} ${a.year} – ${names[b.month - 1]} ${b.year}`
  }

  const selectedEvent = islamicEvent(fromJdn('hijri', selected, hijri))

  /** The timetable as a CSV file, with the dates in full because a file has the room. */
  function exportTimetable() {
    const rows = data.map((d) => [
      WEEKDAYS[weekdayOf(d.jdn)]!,
      ...CALENDARS.map((c) => formatDate(c.id, fromJdn(c.id, d.jdn, hijri))),
      time(d.imsak),
      ...PRAYERS.map((p) => time(d.times[p])),
      formatDuration(d.daylight),
      moonOn(d.jdn).name,
    ])
    const header = ['Day', ...CALENDARS.map((c) => c.label), 'Imsak', ...PRAYERS.map((p) => LABELS[p].en), 'Daylight', 'Moon']
    const name = fileName(['Prayer times', city.name, monthNames(calendar)[date.month - 1]!, date.year], 'csv')
    saveFile(name, toCsv([header, ...rows]), 'text/csv')
  }

  return (
    <section className={`mt-5 ${view === 'timetable' ? 'flex flex-1 flex-col' : ''}`} aria-label="Calendar">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto max-sm:w-full">Calendar</h2>
        <Segments label="Calendar system" options={CALENDARS} value={calendar} onChange={setCalendar} />
        <Segments label="View" options={VIEWS} value={view} onChange={setView} />
      </div>

      {/* On phones a grid keeps both arrows on one row with the month and year. */}
      <div className="mb-3.5 grid grid-cols-[auto_minmax(0,1fr)_4.25rem_auto] items-end gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        <button className="btn btn-outline btn-square text-xl" aria-label="Previous month" disabled={days[0]! <= MIN_JDN} onClick={() => step(-1)}>‹</button>
        <label className="items-center gap-1.5 text-sm text-muted sm:flex">
          Month
          <select className="select w-full border-neutral text-base text-base-content max-sm:px-2.5 sm:w-44" value={date.month} onChange={(e) => goTo(date.year, Number(e.target.value))}>
            {monthNames(calendar).map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
          </select>
        </label>
        <label className="items-center gap-1.5 text-sm text-muted sm:flex">
          Year
          <input
            className="input w-full border-neutral text-base text-base-content sm:w-20" name="year" inputMode="numeric" value={yearText ?? date.year}
            onChange={(e) => setYearText(e.target.value)} onBlur={commitYear}
            onKeyDown={(e) => e.key === 'Enter' && commitYear()}
          />
        </label>
        <button className="btn btn-outline btn-square text-xl" aria-label="Next month" disabled={days.at(-1)! >= MAX_JDN} onClick={() => step(1)}>›</button>
        {(selected !== todayJdn || view === 'timetable') && (
          <div className="flex gap-1.5 max-sm:col-span-full sm:gap-2.5">
            {selected !== todayJdn && <button className="btn btn-outline" onClick={() => setPicked(null)}>Today</button>}
            {/* While a new month is calculated, the table still has the old one. */}
            {view === 'timetable' && <button className="btn btn-outline" disabled={data.length === 0 || isPlaceholderData} onClick={exportTimetable}>Export CSV</button>}
          </div>
        )}
        <p className="flex flex-wrap gap-x-4 text-sm text-muted max-sm:col-span-full sm:ml-auto">
          {others.map((o) => <span key={o.id}>{o.label}: {span(o.id)}</span>)}
        </p>
      </div>

      {view === 'month' ? (
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
          {/* Below 360px, seven 44px days only fit edge to edge. */}
          <div className="max-[359px]:-mx-3.5">
            <div className="grid grid-cols-7 gap-0.5 pb-1 text-sm text-muted max-[359px]:gap-0 sm:gap-1" aria-hidden="true">
              {WEEKDAYS.map((w) => <span key={w} className="pl-1.5 sm:pl-2">{w.slice(0, 3)}</span>)}
            </div>
            {/* The arrow keys arrive here from the day buttons inside. */}
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
            <div className="grid grid-cols-7 gap-0.5 max-[359px]:gap-0 sm:gap-1" onKeyDown={onGridKey}>
              {days.map((jdn, i) => {
                const event = islamicEvent(fromJdn('hijri', jdn, hijri))
                const moon = moonOn(jdn)
                const isToday = jdn === todayJdn
                return (
                  <button
                    key={jdn} id={`day-${jdn}`}
                    className={`relative flex min-h-13 flex-col items-start overflow-hidden rounded-field px-1.5 py-1 text-left tabular-nums ring-base-content ring-inset hover:bg-base-300 focus-visible:-outline-offset-3 active:ring-1 aria-pressed:ring-2 sm:min-h-18 sm:px-2 sm:py-1.5 ${event ? 'bg-secondary/10' : 'bg-base-100'}`}
                    style={i === 0 ? { gridColumnStart: weekdayOf(jdn) + 1 } : undefined}
                    tabIndex={jdn === selected ? 0 : -1}
                    aria-pressed={jdn === selected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={`${WEEKDAYS[weekdayOf(jdn)]} ${CALENDARS.map((c) => `${c.label} ${formatDate(c.id, fromJdn(c.id, jdn, hijri))}`).join(', ')}${event ? `, ${event}` : ''}, ${moon.name}`}
                    data-event={event ? '' : undefined}
                    onClick={() => setPicked(jdn)}
                  >
                    <b className={`text-lg leading-snug font-semibold ${isToday ? '-ml-0.5 rounded-selector bg-accent px-1 text-accent-content' : ''}`}>{fromJdn(calendar, jdn, hijri).day}</b>
                    <span className={`absolute right-1 bottom-1 sm:top-2 sm:right-1.5 sm:bottom-auto ${moon.principal ? '' : 'max-sm:hidden'}`} title={moon.name}>
                      <Moon elongation={moon.elongation} south={south} size={16} />
                    </span>
                    {event && <span className="text-xs leading-tight font-semibold text-secondary max-sm:hidden">{event}</span>}
                    <span className="mt-auto text-xs text-muted">
                      {/* A phone cell has room for one other date. */}
                      {others.map((o, n) => {
                        const d = fromJdn(o.id, jdn, hijri)
                        return <span key={o.id} className={`block ${n > 0 ? 'max-sm:hidden' : ''}`}>{d.day}<span className="max-sm:hidden"> {shortMonth(o.id, d.month)}</span></span>
                      })}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-sm text-muted max-[359px]:px-3.5 sm:hidden">Small numbers are {others[0]!.label} dates.</p>
          </div>

          <aside aria-live="polite">
            <h3 className="mb-1.5">{WEEKDAYS[weekdayOf(selected)]}{selected === civilToday && ', today'}</h3>
            {selected > civilToday && selected === todayJdn && <p className="text-sm text-muted">This Hijri day has already begun, at Maghrib today.</p>}
            <Rows
              rows={[
                { label: 'Gregorian', value: <>{formatDate('gregorian', fromJdn('gregorian', selected, hijri))} <small className="block text-sm font-normal text-muted">{season}</small></> },
                { label: 'Hijri', value: formatDate('hijri', fromJdn('hijri', selected, hijri)) },
                ...(atMaghrib ? [{ label: 'From Maghrib', value: formatDate('hijri', fromJdn('hijri', selected + 1, hijri)) }] : []),
                { label: 'Persian', value: formatDate('persian', fromJdn('persian', selected, hijri)) },
                { label: 'Unix time at 00:00', value: unixStart(selected) },
              ]}
            />
            {selectedEvent && <Notice>{selectedEvent}</Notice>}
            <div className="mt-3.5">
              {!chosen ? <Status failed={isError} /> : (
                <Rows
                  rows={[
                    ...PRAYERS.map((p) => ({ label: prayerLabel(p, selected).en, value: time(chosen.times[p]) })),
                    { label: 'Daylight', value: formatDuration(chosen.daylight) },
                    { label: 'Moon', value: moonOn(selected).name },
                  ]}
                />
              )}
            </div>
          </aside>
        </div>
      ) : data.length === 0 ? <Status failed={isError} /> : (
        <>
          {data.some((d) => d.estimated) && (
            <Notice>On some of these days the sun doesn’t both rise and set in {city.name}; those times are estimated from latitude 48.5°.</Notice>
          )}
          <TableBox label="Monthly timetable">
            <table className="table table-pin-rows table-sm whitespace-nowrap [&_:is(td,th)]:px-2 [&_tr]:text-sm">
              <thead className="z-2 text-muted">
                <tr>
                  <th scope="col" className="sticky left-0 bg-base-100">Day</th>
                  {CALENDARS.map((c) => <th key={c.id} scope="col">{c.label}</th>)}
                  <th scope="col">Imsak</th>
                  {PRAYERS.map((p) => <th key={p} scope="col">{LABELS[p].en}</th>)}
                  <th scope="col">Daylight</th>
                  <th scope="col">Moon</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => {
                  const isToday = d.jdn === todayJdn
                  return (
                    <tr key={d.jdn} aria-current={isToday ? 'date' : undefined} className={isToday ? 'bg-accent text-accent-content' : undefined}>
                      <th scope="row" className={`sticky left-0 z-1 ${isToday ? 'bg-accent' : 'bg-base-100'} ${isJummah(d.jdn) && !isToday ? 'text-secondary' : ''}`}>{WEEKDAYS[weekdayOf(d.jdn)]!.slice(0, 3)}</th>
                      {CALENDARS.map((c) => {
                        const v = fromJdn(c.id, d.jdn, hijri)
                        return <td key={c.id}>{v.day} {shortMonth(c.id, v.month)}</td>
                      })}
                      <td>{time(d.imsak)}</td>
                      {PRAYERS.map((p) => <td key={p}>{time(d.times[p])}</td>)}
                      <td>{formatDuration(d.daylight)}</td>
                      <td><MoonCell moon={moonOn(d.jdn)} south={south} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </TableBox>
        </>
      )}
    </section>
  )
}

function MoonCell({ moon, south }: { moon: ReturnType<typeof moonOfDay>; south: boolean }) {
  return (
    <span className="relative flex items-center gap-2" title={moon.name}>
      <Moon elongation={moon.elongation} south={south} size={16} />
      <span className={moon.principal ? undefined : 'sr-only'}>{moon.name.replace(' (half moon)', '')}</span>
    </span>
  )
}
