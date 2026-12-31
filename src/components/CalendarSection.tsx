import { useState } from 'react'
import {
  MAX_JDN, MIN_JDN, addMonths, fromJdn, isJummah, islamicEvent, monthDays, weekdayOf,
  type CalendarId, type HijriOptions,
} from '../lib/calendars.ts'
import type { City } from '../lib/cities.ts'
import { fileName, saveFile, toCsv } from '../lib/csv.ts'
import { moonOfDay } from '../lib/moon.ts'
import { FALLBACK_LATITUDE, PRAYERS, hijriDayAt, type CalcOptions } from '../lib/prayer.ts'
import { seasonOf, type SeasonStyle } from '../lib/season.ts'
import { localTime, zonedInstant } from '../lib/timezone.ts'
import { usePrayerDays } from '../queries.ts'
import { plainNumber, textFor, useText } from '../text.tsx'
import { Moon } from './Moon.tsx'
import { Status } from './Status.tsx'
import { useNow } from './Today.tsx'
import { Notice, Picker, Rows, Segments, TableBox } from './controls.tsx'
import { Button } from './ui/button.tsx'
import { Chevron } from './ui/chevron.tsx'
import { Input } from './ui/input.tsx'
import { SelectItem } from './ui/select.tsx'
import { Table, TableBody, TableCell, TableHead, TableHeader } from './ui/table.tsx'

const CALENDARS: CalendarId[] = ['gregorian', 'hijri', 'persian']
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
  const text = useText()
  const { t, fill, number, digits, join, prayer } = text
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
  const others = CALENDARS.filter((c) => c !== calendar)
  const { data = [], isError, isPlaceholderData } = usePrayerDays(city, days, calc, hijri)
  const chosen = data.find((d) => d.jdn === selected)
  /** Unix time, in seconds, when the day starts on local clocks. */
  const unixStart = (jdn: number) => zonedInstant(jdn, 0, city.zone) / 1000
  const moonOn = (jdn: number) => moonOfDay(zonedInstant(jdn, 0, city.zone), zonedInstant(jdn + 1, 0, city.zone))
  const south = city.lat < 0
  const season = seasonOf(zonedInstant(selected + 1, 0, city.zone), fromJdn('gregorian', selected, hijri).month, city, seasons)
  const time = (ms: number) => text.time(ms, city.zone, hour12)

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
    const year = Number(plainNumber(yearText ?? ''))
    if (yearText && Number.isInteger(year) && year > 0) goTo(Math.min(year, 3100), date.month)
    setYearText(null)
  }
  function onGridKey(e: React.KeyboardEvent) {
    // The days run the way the language is read.
    const forward = text.rtl ? -1 : 1
    const move = { ArrowLeft: -forward, ArrowRight: forward, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!move) return
    e.preventDefault()
    const next = clamp(selected + move)
    setPicked(next)
    requestAnimationFrame(() => document.getElementById(`day-${next}`)?.focus())
  }

  const span = (id: CalendarId) => {
    const a = fromJdn(id, days[0]!, hijri)
    const b = fromJdn(id, days.at(-1)!, hijri)
    const names = t.months[id]
    const from = names[a.month - 1]
    const to = `${names[b.month - 1]} ${number(b.year)}`
    if (a.year !== b.year) return `${from} ${number(a.year)} – ${to}`
    return a.month === b.month ? to : `${from} – ${to}`
  }

  const selectedEvent = islamicEvent(fromJdn('hijri', selected, hijri))
  const seasonName = t.seasons[season]

  /** The column names of the times. The timetable is for every weekday, so Dhuhr keeps its own name. */
  const times = [t.prayers.imsak, ...PRAYERS.map((p) => prayer(p))]

  /** The timetable as a CSV file, with the dates in full because a file has the room. */
  function exportTimetable() {
    // A spreadsheet reads only Latin digits as numbers and times.
    const plain = textFor(text.language, true)
    const clock = (ms: number) => plain.time(ms, city.zone, hour12)
    const rows = data.map((d) => [
      plain.weekday(d.jdn),
      ...CALENDARS.map((c) => plain.date(c, fromJdn(c, d.jdn, hijri))),
      clock(d.imsak),
      ...PRAYERS.map((p) => clock(d.times[p])),
      plain.duration(d.daylight),
      plain.moon(moonOn(d.jdn).phase),
    ])
    const name = fileName([t.app.title, city.name, t.months[calendar][date.month - 1]!, date.year], 'csv')
    const header = [t.calendar.day, ...CALENDARS.map((c) => t.calendar[c]), ...times, t.today.daylight, t.today.moon]
    saveFile(name, toCsv([header, ...rows]), 'text/csv')
  }

  return (
    <section className={`mt-6 ${view === 'timetable' ? 'flex flex-1 flex-col' : ''}`} aria-label={t.pages.calendar}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="me-auto max-sm:w-full">{t.pages.calendar}</h2>
        <Segments label={t.calendar.system} options={CALENDARS.map((id) => ({ id, label: t.calendar[id] }))} value={calendar} onChange={setCalendar} />
        <Segments label={t.calendar.view} options={[{ id: 'month', label: t.calendar.monthView }, { id: 'timetable', label: t.calendar.timetable }]} value={view} onChange={setView} />
      </div>

      {/* On phones a grid keeps both arrows on one row with the month and year. */}
      <div className="mb-3.5 grid grid-cols-[auto_minmax(0,1fr)_4.25rem_auto] items-end gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        <Button variant="outline" size="icon" aria-label={t.calendar.previousMonth} disabled={days[0]! <= MIN_JDN} onClick={() => step(-1)}><Chevron className="rotate-90 rtl:-rotate-90" /></Button>
        <div className="items-center gap-1.5 text-sm text-muted-foreground sm:flex">
          <label htmlFor="month">{t.calendar.month}</label>
          <Picker id="month" className="max-sm:px-2.5 sm:w-44" value={String(date.month)} onChange={(month) => goTo(date.year, Number(month))}>
            {t.months[calendar].map((n, i) => <SelectItem key={n} value={String(i + 1)}>{n}</SelectItem>)}
          </Picker>
        </div>
        <label className="items-center gap-1.5 text-sm text-muted-foreground sm:flex">
          {t.calendar.year}
          <Input
            className="text-foreground sm:w-20" name="year" inputMode="numeric" value={yearText ?? number(date.year)}
            onChange={(e) => setYearText(e.target.value)} onBlur={commitYear}
            onKeyDown={(e) => e.key === 'Enter' && commitYear()}
          />
        </label>
        <Button variant="outline" size="icon" aria-label={t.calendar.nextMonth} disabled={days.at(-1)! >= MAX_JDN} onClick={() => step(1)}><Chevron className="-rotate-90 rtl:rotate-90" /></Button>
        {(selected !== todayJdn || view === 'timetable') && (
          <div className="flex gap-1.5 max-sm:col-span-full sm:gap-2.5">
            {selected !== todayJdn && <Button variant="outline" onClick={() => setPicked(null)}>{t.calendar.today}</Button>}
            {/* While a new month is calculated, the table still has the old one. */}
            {view === 'timetable' && <Button variant="outline" disabled={data.length === 0 || isPlaceholderData} onClick={exportTimetable}>{t.calendar.export}</Button>}
          </div>
        )}
        <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground max-sm:col-span-full sm:ms-auto">
          {others.map((o) => <span key={o}>{t.calendar[o]}: {span(o)}</span>)}
        </p>
      </div>

      {view === 'month' ? (
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
          {/* Below 360px, seven 44px days only fit edge to edge. */}
          <div className="max-[359px]:-mx-3.5">
            <div className="grid grid-cols-7 gap-0.5 pb-1 text-sm text-muted-foreground max-[359px]:gap-0 sm:gap-1" aria-hidden="true">
              {t.weekdaysShort.map((w) => <span key={w} className="overflow-hidden ps-1.5 max-sm:text-xs sm:ps-2">{w}</span>)}
            </div>
            {/* The arrow keys arrive here from the day buttons inside. */}
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
            <div className="grid grid-cols-7 gap-0.5 max-[359px]:gap-0 sm:gap-1" onKeyDown={onGridKey}>
              {days.map((jdn, i) => {
                const eventId = islamicEvent(fromJdn('hijri', jdn, hijri))
                const event = eventId && t.events[eventId]
                const moon = moonOn(jdn)
                const phase = text.moon(moon.phase)
                const isToday = jdn === todayJdn
                return (
                  <button
                    key={jdn} id={`day-${jdn}`}
                    className={`relative flex min-h-13 flex-col items-start overflow-hidden rounded-md px-1.5 py-1 text-start tabular-nums ring-foreground ring-inset hover:bg-muted focus-visible:-outline-offset-3 active:ring-1 aria-pressed:ring-2 sm:min-h-18 sm:px-2 sm:py-1.5 ${event ? 'bg-event/10' : 'bg-card'}`}
                    style={i === 0 ? { gridColumnStart: weekdayOf(jdn) + 1 } : undefined}
                    tabIndex={jdn === selected ? 0 : -1}
                    aria-pressed={jdn === selected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={join([`${text.weekday(jdn)} ${CALENDARS.map((c) => `${t.calendar[c]} ${text.date(c, fromJdn(c, jdn, hijri))}`).join(t.app.separator)}`, event, phase])}
                    data-event={event ? '' : undefined}
                    onClick={() => setPicked(jdn)}
                  >
                    <b className={`text-lg leading-snug font-semibold ${isToday ? '-ms-0.5 rounded-sm bg-sun px-1 text-sun-foreground' : ''}`}>{number(fromJdn(calendar, jdn, hijri).day)}</b>
                    <span className={`absolute end-1 bottom-1 sm:top-2 sm:end-1.5 sm:bottom-auto ${moon.principal ? '' : 'max-sm:hidden'}`} title={phase}>
                      <Moon elongation={moon.elongation} south={south} size={16} />
                    </span>
                    {event && <span className="text-xs leading-tight font-semibold text-event max-sm:hidden">{event}</span>}
                    <span className="mt-auto text-xs text-muted-foreground">
                      {/* A phone cell has room for one other date. */}
                      {others.map((o, n) => {
                        const d = fromJdn(o, jdn, hijri)
                        return <span key={o} className={`block ${n > 0 ? 'max-sm:hidden' : ''}`}>{number(d.day)}<span className="max-sm:hidden"> {t.monthsShort[o][d.month - 1]}</span></span>
                      })}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground max-[359px]:px-3.5 sm:hidden">{fill(t.calendar.smallNumbers, { calendar: t.calendar[others[0]!] })}</p>
          </div>

          <aside aria-live="polite">
            <h3 className="mb-1.5">{selected === civilToday ? fill(t.calendar.dayToday, { day: text.weekday(selected) }) : text.weekday(selected)}</h3>
            {selected > civilToday && selected === todayJdn && <p className="text-sm text-muted-foreground">{t.calendar.hijriBegan}</p>}
            <Rows
              rows={[
                { label: t.calendar.gregorian, value: <>{text.date('gregorian', fromJdn('gregorian', selected, hijri))} <small className="block text-sm font-normal text-muted-foreground">{seasonName}</small></> },
                { label: t.calendar.hijri, value: text.date('hijri', fromJdn('hijri', selected, hijri)) },
                ...(atMaghrib ? [{ label: t.calendar.fromMaghrib, value: text.date('hijri', fromJdn('hijri', selected + 1, hijri)) }] : []),
                { label: t.calendar.persian, value: text.date('persian', fromJdn('persian', selected, hijri)) },
                { label: fill(t.calendar.unixMidnight, { time: digits('00:00') }), value: number(unixStart(selected)) },
              ]}
            />
            {selectedEvent && <Notice>{t.events[selectedEvent]}</Notice>}
            <div className="mt-3.5">
              {!chosen ? <Status failed={isError} /> : (
                <Rows
                  rows={[
                    ...PRAYERS.map((p) => ({ label: prayer(p, selected), value: time(chosen.times[p]) })),
                    { label: t.today.daylight, value: text.duration(chosen.daylight) },
                    { label: t.today.moon, value: text.moon(moonOn(selected).phase) },
                  ]}
                />
              )}
            </div>
          </aside>
        </div>
      ) : data.length === 0 ? <Status failed={isError} /> : (
        <>
          {data.some((d) => d.estimated) && (
            <Notice>{fill(t.calendar.estimated, { city: city.name, latitude: FALLBACK_LATITUDE })}</Notice>
          )}
          <TableBox label={t.calendar.timetableLabel}>
            <Table className="[&_:is(td,th)]:px-2">
              <TableHeader>
                <tr>
                  <TableHead scope="col" className="sticky start-0 bg-card">{t.calendar.day}</TableHead>
                  {CALENDARS.map((c) => <TableHead key={c} scope="col">{t.calendar[c]}</TableHead>)}
                  {times.map((name) => <TableHead key={name} scope="col">{name}</TableHead>)}
                  <TableHead scope="col">{t.today.daylight}</TableHead>
                  <TableHead scope="col">{t.today.moon}</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {data.map((d) => {
                  const isToday = d.jdn === todayJdn
                  return (
                    <tr key={d.jdn} aria-current={isToday ? 'date' : undefined} className={isToday ? 'bg-sun text-sun-foreground' : undefined}>
                      <TableHead scope="row" className={`sticky start-0 z-1 ${isToday ? 'bg-sun' : 'bg-card'} ${isJummah(d.jdn) && !isToday ? 'text-event' : ''}`}>{t.weekdaysShort[weekdayOf(d.jdn)]}</TableHead>
                      {CALENDARS.map((c) => {
                        const v = fromJdn(c, d.jdn, hijri)
                        return <TableCell key={c}>{number(v.day)} {t.monthsShort[c][v.month - 1]}</TableCell>
                      })}
                      <TableCell>{time(d.imsak)}</TableCell>
                      {PRAYERS.map((p) => <TableCell key={p}>{time(d.times[p])}</TableCell>)}
                      <TableCell>{text.duration(d.daylight)}</TableCell>
                      <TableCell><MoonCell moon={moonOn(d.jdn)} south={south} /></TableCell>
                    </tr>
                  )
                })}
              </TableBody>
            </Table>
          </TableBox>
        </>
      )}
    </section>
  )
}

function MoonCell({ moon, south }: { moon: ReturnType<typeof moonOfDay>; south: boolean }) {
  const { t, moon: phaseName } = useText()
  return (
    <span className="relative flex items-center gap-2" title={phaseName(moon.phase)}>
      <Moon elongation={moon.elongation} south={south} size={16} />
      <span className={moon.principal ? undefined : 'sr-only'}>{t.moonPhases[moon.phase]}</span>
    </span>
  )
}
