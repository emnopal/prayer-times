import { Fragment } from 'preact/compat'
import type { HijriOptions } from '../lib/calendars.ts'
import type { City } from '../lib/cities.ts'
import { MADHABS, METHODS, METHOD_GROUPS, usualMethod, type MethodId } from '../lib/methods.ts'
import { PRAYERS, type CalcOptions } from '../lib/prayer.ts'
import { localTime } from '../lib/timezone.ts'
import { useMethodComparison, useNow } from '../hooks.ts'
import type { Settings } from '../settings.ts'
import { rich, useText } from '../text.tsx'
import { Failed, Segments, TableBox } from './ui.tsx'

interface Props {
  city: City
  calc: CalcOptions
  hijri: HijriOptions
  settings: Settings
  update: (patch: Partial<Settings>) => void
}

export function Methods({ city, calc, hijri, settings, update }: Props) {
  const { t, fill, prayer, time, angles } = useText()
  const { jdn } = localTime(useNow(30_000), city.zone)
  const { data } = useMethodComparison(city, jdn, calc, hijri)
  const usual = usualMethod(city.countryCode, settings.madhab)
  const active: MethodId | null =
    settings.method === 'auto' ? usual : settings.method === 'custom' ? null : settings.method

  if (!data) return <Failed />

  return (
    <section className="mt-6 flex flex-1 flex-col" aria-label={t.pages.methods}>
      <h1 className="text-2xl">{fill(t.methods.title, { city: city.name })}</h1>
      <p className="mt-1.5 mb-4 text-muted">{t.methods.intro}</p>
      {/* Side by side where there is room, which leaves more height for the table. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <Segments label={t.today.madhab} options={MADHABS.map((id) => ({ id, label: t.madhabs[id] }))} value={settings.madhab} onChange={(madhab) => update({ madhab })} />
        <p className="text-muted">
          {rich(settings.method === 'auto' ? t.methods.automatic : t.methods.usual, {
            method: <strong className="font-semibold text-base-content">{t.methodNames[usual]}</strong>,
          })}
        </p>
      </div>
      <p className="mt-2.5 mb-3.5 text-muted">{t.madhabEffects[settings.madhab]}</p>
      {/* The scroll padding at the start is the width of the method names, which stay in place. */}
      <TableBox label={t.methods.table} className="scroll-ps-40 sm:scroll-ps-80">
        <table className="table table-pin-rows table-sm whitespace-nowrap [&_tr]:text-sm">
          <thead className="z-2 text-muted">
            <tr>
              <th scope="col" className="sticky start-0 bg-base-100">{t.methods.method}</th>
              {/* Beside the name, because the end of the row is out of view on a phone. */}
              <th scope="col">{t.methods.choose}</th>
              {PRAYERS.map((p) => <th key={p} scope="col">{prayer(p, jdn)}</th>)}
            </tr>
          </thead>
          <tbody>
            {METHOD_GROUPS.map((group) => (
              <Fragment key={group}>
                <tr data-group><th colSpan={8} scope="colgroup" className="pt-4 font-display text-lg font-medium"><span className="sticky start-3 sm:start-5">{t.methodGroups[group]}</span></th></tr>
                {data.filter((d) => METHODS[d.id].group === group).map((d) => (
                  <tr key={d.id} aria-current={d.id === active || undefined} className={d.id === active ? 'bg-base-300' : undefined}>
                    <th scope="row" className={`sticky start-0 z-1 max-sm:min-w-38 max-sm:whitespace-normal ${d.id === active ? 'bg-base-300' : 'bg-base-100'}`}>
                      {t.methodNames[d.id]}
                      <small className="block text-xs font-normal text-muted">{angles(METHODS[d.id])}</small>
                    </th>
                    <td>
                      {d.id === active
                        ? t.methods.inUse
                        : <button className="btn btn-soft btn-sm pointer-coarse:min-h-control" aria-label={fill(t.methods.useMethod, { method: t.methodNames[d.id] })} onClick={() => update({ method: d.id === usual ? 'auto' : d.id })}>{t.methods.use}</button>}
                    </td>
                    {PRAYERS.map((p) => <td key={p}>{time(d.times[p], city.zone, settings.hour12)}</td>)}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </TableBox>
    </section>
  )
}
