import { useState, type ReactNode } from 'react'
import { LABELS, prayerLabel } from '../labels.ts'
import type { City } from '../lib/cities.ts'
import { MADHABS, METHODS, METHOD_GROUPS, METHOD_IDS, describeMethod, usualMethod, type Madhab } from '../lib/methods.ts'
import { PRAYERS } from '../lib/prayer.ts'
import { formatTime, localTime } from '../lib/timezone.ts'
import { usePrayerDays } from '../queries.ts'
import { DEFAULTS, calcOptions, resolveMethod, type Settings } from '../settings.ts'
import { Dialog } from './Dialog.tsx'
import { NumberField } from './NumberField.tsx'
import { useNow } from './Today.tsx'
import { Check, Choice, Field, SELECT } from './ui.tsx'

interface Props {
  settings: Settings
  update: (patch: Partial<Settings>) => void
  city: City
  onClose: () => void
}

const THEMES: { id: Settings['theme']; label: string }[] = [
  { id: 'system', label: 'Device' },
  { id: 'sun', label: 'Sun' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'amoled', label: 'AMOLED' },
]
const CLOCKS: { id: '24' | '12'; label: string }[] = [
  { id: '24', label: '18:30' },
  { id: '12', label: '6:30 PM' },
]
const DAY_SHIFTS = [
  { days: -2, label: '2 days earlier' },
  { days: -1, label: '1 day earlier' },
  { days: 0, label: 'No change' },
  { days: 1, label: '1 day later' },
  { days: 2, label: '2 days later' },
]

export function SettingsDialog({ settings: s, update, city, onClose }: Props) {
  const method = resolveMethod(s, city.countryCode)
  // Decided once, so the section doesn't close while it is being edited.
  const [startOpen] = useState(!s.useElevation || s.highLatitude !== DEFAULTS.highLatitude || Object.values(s.adjust).some(Boolean))
  return (
    <Dialog title="Settings" note="Changes save right away." onClose={onClose} footer={<Preview settings={s} city={city} />}>
      <div className="grid gap-8">
        <Group title="Prayer times">
          <Field label="Madhab" hint={MADHABS[s.madhab].effect}>
            <select className={SELECT} value={s.madhab} onChange={(e) => update({ madhab: e.target.value as Madhab })}>
              {Object.entries(MADHABS).map(([id, m]) => <option key={id} value={id}>{m.name}</option>)}
            </select>
          </Field>
          <Field
            label="Calculation method"
            hint={`${s.method === 'auto' ? 'The usual choice for your country and madhab. ' : ''}How far the sun is below the horizon: ${describeMethod(method)}.`}
          >
            <select className={SELECT} value={s.method} onChange={(e) => update({ method: e.target.value as Settings['method'] })}>
              <option value="auto">Automatic: {METHODS[usualMethod(city.countryCode, s.madhab)].name}</option>
              {METHOD_GROUPS.map((g) => (
                <optgroup key={g} label={g}>
                  {METHOD_IDS.filter((id) => METHODS[id].group === g).map((id) => <option key={id} value={id}>{METHODS[id].name}</option>)}
                </optgroup>
              ))}
              <option value="custom">Your own angles</option>
            </select>
          </Field>
          {s.method === 'custom' && (
            <fieldset>
              <legend className="font-semibold">Your own angles</legend>
              <p className="mb-2 text-sm text-muted">How far the sun is below the horizon, from 5 to 25 degrees.</p>
              <div className="grid grid-cols-2 gap-4">
                {(['fajr', 'isha'] as const).map((k) => (
                  <NumberField
                    key={k} label={LABELS[k].en} value={s.customAngles[k]} min={5} max={25} decimals={1}
                    onCommit={(n) => update({ customAngles: { ...s.customAngles, [k]: n } })}
                  />
                ))}
              </div>
            </fieldset>
          )}
          {/* Most people never need these, so they start closed unless one is in use. */}
          <details open={startOpen} className="group rounded-field border border-neutral">
            <summary className="flex min-h-control items-center rounded-field px-4 py-2 font-semibold hover:bg-base-300 active:underline">
              <span className="mr-auto">Times differ from your mosque?</span>
              <svg className="size-3 flex-none group-open:rotate-180" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 3.5 6 8.5 11 3.5" className="fill-none stroke-current" strokeWidth={2} /></svg>
            </summary>
            <div className="grid gap-6 px-4 pt-3 pb-5">
              <fieldset>
                <legend className="font-semibold">Minutes to add</legend>
                <p className="mb-2 text-sm text-muted">Use a minus sign to make a prayer earlier, for example -2.</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  {PRAYERS.map((p) => (
                    <NumberField
                      key={p} label={LABELS[p].en} value={s.adjust[p] ?? 0} min={-60} max={60}
                      onCommit={(n) => update({ adjust: { ...s.adjust, [p]: n } })}
                    />
                  ))}
                </div>
              </fieldset>
              <Check
                label="Allow for elevation"
                hint={method.coversElevation
                  ? 'This method already allows for elevation, so nothing is added.'
                  : `From high up, the sun rises a little earlier and sets a little later. ${city.name} is ${city.elevation} m above sea level. Turn this off on a plateau or in a valley, or if your mosque ignores elevation.`}
                checked={s.useElevation} onChange={(useElevation) => update({ useElevation })}
              />
              <Field label="Fajr and Isha on very short nights" hint="Only matters far from the equator, where summer nights may not get fully dark.">
                <select className={SELECT} value={s.highLatitude} onChange={(e) => update({ highLatitude: e.target.value as Settings['highLatitude'] })}>
                  <option value="angle">Share of the night, by angle</option>
                  <option value="seventh">One seventh of the night</option>
                  <option value="middle">Middle of the night</option>
                </select>
              </Field>
            </div>
          </details>
        </Group>

        <Group title="Dates">
          <Field label="Hijri calendar">
            <select className={SELECT} value={s.hijriVariant} onChange={(e) => update({ hijriVariant: e.target.value as Settings['hijriVariant'] })}>
              <option value="umalqura">Umm al-Qura, used in Saudi Arabia</option>
              <option value="civil">Tabular, calculated by a fixed rule</option>
            </select>
          </Field>
          <Field label="Shift the Hijri date" hint="For when your local moon sighting gives a different date.">
            <select className={SELECT} value={s.hijriOffset} onChange={(e) => update({ hijriOffset: Number(e.target.value) })}>
              {DAY_SHIFTS.map((d) => <option key={d.days} value={d.days}>{d.label}</option>)}
            </select>
          </Field>
          <Check
            label="Start the new Hijri day at Maghrib" hint="When off, it starts at midnight."
            checked={s.hijriAtMaghrib} onChange={(hijriAtMaghrib) => update({ hijriAtMaghrib })}
          />
          <Field label="Seasons" hint="Rainy and dry show the usual pattern for the tropics, not the actual weather.">
            <select className={SELECT} value={s.seasons} onChange={(e) => update({ seasons: e.target.value as Settings['seasons'] })}>
              <option value="auto">Automatic, by location</option>
              <option value="four">Spring, summer, autumn, winter</option>
              <option value="tropical">Rainy and dry</option>
            </select>
          </Field>
        </Group>

        <Group title="Display">
          <Choice
            label="Theme" hint={`Sun uses the colour of the sky over ${city.name} now, as in the sun chart. It changes through the day.`}
            options={THEMES} value={s.theme} onChange={(theme) => update({ theme })}
          />
          <Choice label="Clock" options={CLOCKS} value={s.hour12 ? '12' : '24'} onChange={(c) => update({ hour12: c === '12' })} />
        </Group>

        <Group title="Start over">
          <div className="grid justify-items-start gap-2">
            <button className="btn btn-outline" onClick={() => update({ ...DEFAULTS, cityId: s.cityId, customPlace: s.customPlace, useCustomPlace: s.useCustomPlace })}>Reset all settings</button>
            <p className="text-sm text-muted">Your location stays as it is.</p>
          </div>
        </Group>
      </div>
    </Dialog>
  )
}

/** The heading sits beside its settings where there is room, so the groups can be scanned. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-6 gap-y-4 border-base-300 not-first:border-t not-first:pt-8 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <h3>{title}</h3>
      <div className="grid gap-6">{children}</div>
    </section>
  )
}

/** Today's times under the current settings, so each change shows what it does. */
function Preview({ settings, city }: { settings: Settings; city: City }) {
  const { jdn } = localTime(useNow(30_000), city.zone)
  const hijri = { variant: settings.hijriVariant, offset: settings.hijriOffset }
  const { data } = usePrayerDays(city, [jdn], calcOptions(settings, city.countryCode), hijri)
  return (
    <>
      <p className="mb-1.5 text-sm text-muted">Today in {city.name}, with these settings</p>
      <dl className="flex justify-between gap-2">
        {PRAYERS.map((p) => (
          <div key={p}>
            <dt className="text-xs sm:text-sm">{prayerLabel(p, jdn).en}</dt>
            <dd className="min-h-[1.5em] text-sm font-semibold sm:text-lg">{data?.[0] && formatTime(data[0].times[p], city.zone, settings.hour12)}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
