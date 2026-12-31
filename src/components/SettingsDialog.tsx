import { useState, type ReactNode } from 'preact/compat'
import type { City } from '../lib/cities.ts'
import { MADHABS, METHODS, METHOD_GROUPS, METHOD_IDS, usualMethod, type Madhab } from '../lib/methods.ts'
import { PRAYERS } from '../lib/prayer.ts'
import { localTime } from '../lib/timezone.ts'
import { useNow, usePrayerDays } from '../hooks.ts'
import { DEFAULTS, calcOptions, resolveMethod, type Settings } from '../settings.ts'
import { LANGUAGES, MESSAGES, useText, type Language } from '../text.tsx'
import { Dialog } from './Dialog.tsx'
import { NumberField } from './NumberField.tsx'
import { Check, Choice, Field, SELECT } from './ui.tsx'

interface Props {
  settings: Settings
  update: (patch: Partial<Settings>) => void
  city: City
  onClose: () => void
}

const THEMES = { system: 'themeSystem', sun: 'themeSun', light: 'themeLight', dark: 'themeDark', amoled: 'themeAmoled' } as const
/** 18:30, the example for the two clocks. */
const HALF_PAST_SIX = 18.5 * 3_600_000
const DAY_SHIFTS = [
  { days: -2, name: 'twoEarlier' },
  { days: -1, name: 'oneEarlier' },
  { days: 0, name: 'noChange' },
  { days: 1, name: 'oneLater' },
  { days: 2, name: 'twoLater' },
] as const

export function SettingsDialog({ settings: s, update, city, onClose }: Props) {
  const text = useText()
  const { t, fill, time } = text
  const say = t.settings
  const method = resolveMethod(s, city.countryCode)
  // Decided once, so the section doesn't close while it is being edited.
  const [startOpen] = useState(!s.useElevation || s.highLatitude !== DEFAULTS.highLatitude || Object.values(s.adjust).some(Boolean))
  return (
    <Dialog title={t.app.settings} note={say.savedNote} onClose={onClose} footer={<Preview settings={s} city={city} />}>
      <div className="grid grid-cols-1 gap-8">
        <Group title={say.display}>
          <Field label={text.language === 'en' ? say.language : `${say.language} (Language)`}>
            {(ties) => (
              <select {...ties} className={SELECT} value={s.language} onChange={(e) => update({ language: e.currentTarget.value as Language })}>
                {LANGUAGES.map((id) => <option key={id} value={id} lang={id}>{MESSAGES[id].language.name}</option>)}
              </select>
            )}
          </Field>
          <Choice
            label={say.theme} hint={fill(say.themeHint, { city: city.name })}
            options={(Object.keys(THEMES) as Settings['theme'][]).map((id) => ({ id, label: say[THEMES[id]] }))} value={s.theme} onChange={(theme) => update({ theme })}
          />
          <Choice
            label={say.clock} options={[{ id: '24', label: time(HALF_PAST_SIX, 'UTC', false) }, { id: '12', label: time(HALF_PAST_SIX, 'UTC', true) }]}
            value={s.hour12 ? '12' : '24'} onChange={(c) => update({ hour12: c === '12' })}
          />
        </Group>

        <Group title={say.prayerTimes}>
          <Field label={say.madhab} hint={t.madhabEffects[s.madhab]}>
            {(ties) => (
              <select {...ties} className={SELECT} value={s.madhab} onChange={(e) => update({ madhab: e.currentTarget.value as Madhab })}>
                {MADHABS.map((id) => <option key={id} value={id}>{t.madhabs[id]}</option>)}
              </select>
            )}
          </Field>
          <Field
            label={say.method}
            hint={`${s.method === 'auto' ? `${say.methodUsual} ` : ''}${fill(say.methodAngles, { angles: text.angles(method) })}`}
          >
            {(ties) => (
              <select {...ties} className={SELECT} value={s.method} onChange={(e) => update({ method: e.currentTarget.value as Settings['method'] })}>
                <option value="auto">{fill(say.methodAutomatic, { method: t.methodNames[usualMethod(city.countryCode, s.madhab)] })}</option>
                {METHOD_GROUPS.map((g) => (
                  <optgroup key={g} label={t.methodGroups[g]}>
                    {METHOD_IDS.filter((id) => METHODS[id].group === g).map((id) => <option key={id} value={id}>{t.methodNames[id]}</option>)}
                  </optgroup>
                ))}
                <option value="custom">{t.methodNames.custom}</option>
              </select>
            )}
          </Field>
          {s.method === 'custom' && (
            <fieldset>
              <legend className="font-semibold">{t.methodNames.custom}</legend>
              <p className="mb-2 text-sm text-muted">{fill(say.customAnglesHint, { min: 5, max: 25 })}</p>
              <div className="grid grid-cols-2 gap-4">
                {(['fajr', 'isha'] as const).map((k) => (
                  <NumberField
                    key={k} label={t.prayers[k]} value={s.customAngles[k]} min={5} max={25} decimals={1}
                    onCommit={(n) => update({ customAngles: { ...s.customAngles, [k]: n } })}
                  />
                ))}
              </div>
            </fieldset>
          )}
          {/* Most people never need these, so they start closed unless one is in use. */}
          <details open={startOpen} className="group rounded-field border border-neutral">
            <summary className="flex min-h-control items-center rounded-field px-4 py-2 font-semibold hover:bg-base-300 active:underline">
              <span className="me-auto">{say.differ}</span>
              <svg className="size-3 flex-none group-open:rotate-180" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 3.5 6 8.5 11 3.5" className="fill-none stroke-current" strokeWidth={2} /></svg>
            </summary>
            <div className="grid gap-6 px-4 pt-3 pb-5">
              <fieldset>
                <legend className="font-semibold">{say.minutesToAdd}</legend>
                <p className="mb-2 text-sm text-muted">{fill(say.minutesHint, { example: -2 })}</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  {PRAYERS.map((p) => (
                    <NumberField
                      key={p} label={t.prayers[p]} value={s.adjust[p] ?? 0} min={-60} max={60}
                      onCommit={(n) => update({ adjust: { ...s.adjust, [p]: n } })}
                    />
                  ))}
                </div>
              </fieldset>
              <Check
                label={say.elevation}
                hint={method.coversElevation
                  ? say.elevationCovered
                  : fill(say.elevationHint, { city: city.name, metres: city.elevation })}
                checked={s.useElevation} onChange={(useElevation) => update({ useElevation })}
              />
              <Field label={say.shortNights} hint={say.shortNightsHint}>
                {(ties) => (
                  <select {...ties} className={SELECT} value={s.highLatitude} onChange={(e) => update({ highLatitude: e.currentTarget.value as Settings['highLatitude'] })}>
                    <option value="angle">{say.nightAngle}</option>
                    <option value="seventh">{say.nightSeventh}</option>
                    <option value="middle">{say.nightMiddle}</option>
                  </select>
                )}
              </Field>
            </div>
          </details>
        </Group>

        <Group title={say.dates}>
          <Field label={say.hijriCalendar}>
            {(ties) => (
              <select {...ties} className={SELECT} value={s.hijriVariant} onChange={(e) => update({ hijriVariant: e.currentTarget.value as Settings['hijriVariant'] })}>
                <option value="umalqura">{say.ummalqura}</option>
                <option value="civil">{say.civil}</option>
              </select>
            )}
          </Field>
          <Field label={say.hijriShift} hint={say.hijriShiftHint}>
            {(ties) => (
              <select {...ties} className={SELECT} value={String(s.hijriOffset)} onChange={(e) => update({ hijriOffset: Number(e.currentTarget.value) })}>
                {DAY_SHIFTS.map((d) => <option key={d.days} value={d.days}>{say[d.name]}</option>)}
              </select>
            )}
          </Field>
          <Check
            label={say.hijriAtMaghrib} hint={say.hijriAtMaghribHint}
            checked={s.hijriAtMaghrib} onChange={(hijriAtMaghrib) => update({ hijriAtMaghrib })}
          />
          <Field label={say.seasons} hint={say.seasonsHint}>
            {(ties) => (
              <select {...ties} className={SELECT} value={s.seasons} onChange={(e) => update({ seasons: e.currentTarget.value as Settings['seasons'] })}>
                <option value="auto">{say.seasonsAuto}</option>
                <option value="four">{say.seasonsFour}</option>
                <option value="tropical">{say.seasonsTropical}</option>
              </select>
            )}
          </Field>
        </Group>

        <Group title={say.startOver}>
          <div className="grid justify-items-start gap-2">
            <button className="btn btn-soft" onClick={() => update({ ...DEFAULTS, language: s.language, cityId: s.cityId, customPlace: s.customPlace, useCustomPlace: s.useCustomPlace })}>{say.reset}</button>
            <p className="text-sm text-muted">{say.resetHint}</p>
          </div>
        </Group>
      </div>
    </Dialog>
  )
}

/** The heading sits beside its settings where there is room, so the groups can be scanned. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-6 gap-y-4 border-base-300 not-first:border-t not-first:pt-8 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <h3>{title}</h3>
      <div className="grid grid-cols-1 gap-6">{children}</div>
    </section>
  )
}

/** Today's times under the current settings, so each change shows what it does. */
function Preview({ settings, city }: { settings: Settings; city: City }) {
  const { t, fill, prayer, time } = useText()
  const { jdn } = localTime(useNow(30_000), city.zone)
  const hijri = { variant: settings.hijriVariant, offset: settings.hijriOffset }
  const { data } = usePrayerDays(city, [jdn], calcOptions(settings, city.countryCode), hijri)
  return (
    <>
      <p className="mb-1.5 line-clamp-2 text-sm text-muted short:sr-only">{fill(t.settings.preview, { city: city.name })}</p>
      <dl className="flex justify-between gap-2">
        {PRAYERS.map((p) => (
          <div key={p}>
            <dt className="text-xs sm:text-sm">{prayer(p, jdn)}</dt>
            <dd className="min-h-[1.5em] text-sm font-semibold sm:text-lg">{data?.[0] && time(data[0].times[p], city.zone, settings.hour12)}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
