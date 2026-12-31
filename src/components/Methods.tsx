import { Fragment } from 'react'
import type { HijriOptions } from '../lib/calendars.ts'
import type { City } from '../lib/cities.ts'
import { MADHABS, METHODS, METHOD_GROUPS, usualMethod, type MethodId } from '../lib/methods.ts'
import { PRAYERS, type CalcOptions } from '../lib/prayer.ts'
import { localTime } from '../lib/timezone.ts'
import { useMethodComparison } from '../queries.ts'
import type { Settings } from '../settings.ts'
import { rich, useText } from '../text.tsx'
import { Status } from './Status.tsx'
import { useNow } from './Today.tsx'
import { Segments, TableBox } from './controls.tsx'
import { Button } from './ui/button.tsx'
import { Table, TableBody, TableCell, TableHead, TableHeader } from './ui/table.tsx'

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
  const { data = [], isPending, isError } = useMethodComparison(city, jdn, calc, hijri)
  const usual = usualMethod(city.countryCode, settings.madhab)
  const active: MethodId | null =
    settings.method === 'auto' ? usual : settings.method === 'custom' ? null : settings.method

  if (isPending || isError) return <Status failed={isError} />

  return (
    <section className="mt-6 flex flex-1 flex-col" aria-label={t.pages.methods}>
      <h2>{fill(t.methods.title, { city: city.name })}</h2>
      <p className="mt-1.5 mb-4 text-muted-foreground">{t.methods.intro}</p>
      {/* Side by side where there is room, which leaves more height for the table. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <Segments label={t.today.madhab} options={MADHABS.map((id) => ({ id, label: t.madhabs[id] }))} value={settings.madhab} onChange={(madhab) => update({ madhab })} />
        <p className="text-muted-foreground">
          {rich(settings.method === 'auto' ? t.methods.automatic : t.methods.usual, {
            method: <strong className="font-semibold text-foreground">{t.methodNames[usual]}</strong>,
          })}
        </p>
      </div>
      <p className="mt-2.5 mb-3.5 text-muted-foreground">{t.madhabEffects[settings.madhab]}</p>
      {/* The scroll padding at the start is the width of the method names, which stay in place. */}
      <TableBox label={t.methods.table} className="scroll-ps-40 sm:scroll-ps-80">
        <Table>
          <TableHeader>
            <tr>
              <TableHead scope="col" className="sticky start-0 bg-card">{t.methods.method}</TableHead>
              {PRAYERS.map((p) => <TableHead key={p} scope="col">{prayer(p, jdn)}</TableHead>)}
              <TableHead scope="col">{t.methods.choose}</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {METHOD_GROUPS.map((group) => (
              <Fragment key={group}>
                <tr data-group><TableHead colSpan={8} scope="colgroup" className="pt-6 font-display text-lg font-medium"><span className="sticky start-3">{t.methodGroups[group]}</span></TableHead></tr>
                {data.filter((d) => METHODS[d.id].group === group).map((d) => (
                  <tr key={d.id} aria-current={d.id === active || undefined} className={d.id === active ? 'bg-muted' : undefined}>
                    <TableHead scope="row" className={`sticky start-0 z-1 max-sm:min-w-38 max-sm:whitespace-normal ${d.id === active ? 'bg-muted' : 'bg-card'}`}>
                      {t.methodNames[d.id]}
                      <small className="block text-xs font-normal text-muted-foreground">{angles(METHODS[d.id])}</small>
                    </TableHead>
                    {PRAYERS.map((p) => <TableCell key={p}>{time(d.times[p], city.zone, settings.hour12)}</TableCell>)}
                    <TableCell>
                      {d.id === active
                        ? t.methods.inUse
                        : <Button variant="outline" size="sm" aria-label={fill(t.methods.useMethod, { method: t.methodNames[d.id] })} onClick={() => update({ method: d.id === usual ? 'auto' : d.id })}>{t.methods.use}</Button>}
                    </TableCell>
                  </tr>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </TableBox>
    </section>
  )
}
