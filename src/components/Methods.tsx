import { Fragment } from 'react'
import { prayerLabel } from '../labels.ts'
import type { HijriOptions } from '../lib/calendars.ts'
import type { City } from '../lib/cities.ts'
import { MADHABS, METHODS, METHOD_GROUPS, describeMethod, usualMethod, type Madhab, type MethodId } from '../lib/methods.ts'
import { PRAYERS, type CalcOptions } from '../lib/prayer.ts'
import { formatTime, localTime } from '../lib/timezone.ts'
import { useMethodComparison } from '../queries.ts'
import type { Settings } from '../settings.ts'
import { Status } from './Status.tsx'
import { useNow } from './Today.tsx'
import { Segments } from './ui.tsx'

const MADHAB_OPTIONS = (Object.keys(MADHABS) as Madhab[]).map((id) => ({ id, label: MADHABS[id].name }))

interface Props {
  city: City
  calc: CalcOptions
  hijri: HijriOptions
  settings: Settings
  update: (patch: Partial<Settings>) => void
}

export function Methods({ city, calc, hijri, settings, update }: Props) {
  const { jdn } = localTime(useNow(30_000), city.zone)
  const { data = [], isPending, isError } = useMethodComparison(city, jdn, calc, hijri)
  const usual = usualMethod(city.countryCode, settings.madhab)
  const active: MethodId | null =
    settings.method === 'auto' ? usual : settings.method === 'custom' ? null : settings.method

  if (isPending || isError) return <Status failed={isError} />

  return (
    <section className="mt-5 flex flex-1 flex-col" aria-label="Methods">
      <h2>Today in {city.name}, by every method</h2>
      <p className="mt-1 mb-3 text-muted">Pick a madhab and a method, and the whole app follows. You can also set your own angles in Settings.</p>
      <Segments label="Madhab" options={MADHAB_OPTIONS} value={settings.madhab} onChange={(madhab) => update({ madhab })} />
      <p className="mt-2.5 mb-3.5 text-muted">{MADHABS[settings.madhab].effect}</p>
      {/* Absolute, so the long table takes the height that is left instead of stretching the page. */}
      <div className="relative min-h-[min(24rem,80dvh)] flex-1">
        {/* The scroll padding keeps a focused button out from under the fixed header and method names. */}
        <div className="absolute inset-x-0 top-0 max-h-full scroll-pt-12 scroll-pl-40 overflow-auto rounded-box bg-base-100 focus-visible:-outline-offset-3 sm:scroll-pl-80" tabIndex={0} role="region" aria-label="Times by method">
          <table className="table table-pin-rows table-sm whitespace-nowrap [&_tr]:text-sm">
            <thead className="z-2 text-muted">
              <tr>
                <th scope="col" className="sticky left-0 bg-base-100">Method</th>
                {PRAYERS.map((p) => <th key={p} scope="col">{prayerLabel(p, jdn).en}</th>)}
                <th scope="col">Choose</th>
              </tr>
            </thead>
            <tbody>
              {METHOD_GROUPS.map((group) => (
                <Fragment key={group}>
                  <tr data-group><th colSpan={8} scope="colgroup" className="pt-4 font-display text-lg font-medium"><span className="sticky left-3">{group}</span></th></tr>
                  {data.filter((d) => METHODS[d.id].group === group).map((d) => (
                    <tr key={d.id} aria-current={d.id === active || undefined} className={d.id === active ? 'bg-base-300' : undefined}>
                      <th scope="row" className={`sticky left-0 z-1 max-sm:min-w-38 max-sm:whitespace-normal ${d.id === active ? 'bg-base-300' : 'bg-base-100'}`}>
                        {METHODS[d.id].name}
                        <small className="block text-xs font-normal text-muted">{describeMethod(METHODS[d.id])}{d.id === usual && '. Picked automatically for this country and madhab'}</small>
                      </th>
                      {PRAYERS.map((p) => <td key={p}>{formatTime(d.times[p], city.zone, settings.hour12)}</td>)}
                      <td>
                        {d.id === active
                          ? 'In use'
                          : <button className="btn btn-outline btn-sm pointer-coarse:min-h-control" aria-label={`Use ${METHODS[d.id].name}`} onClick={() => update({ method: d.id === usual ? 'auto' : d.id })}>Use</button>}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
