import { useState, type ReactNode } from 'react'
import type { City } from '../lib/cities.ts'
import { MADHABS, METHODS, METHOD_GROUPS, METHOD_IDS, usualMethod, type Madhab } from '../lib/methods.ts'
import { PRAYERS } from '../lib/prayer.ts'
import { localTime } from '../lib/timezone.ts'
import { usePrayerDays } from '../queries.ts'
import { DEFAULTS, calcOptions, resolveMethod, type Settings } from '../settings.ts'
import { LANGUAGES, MESSAGES, useText, type Language } from '../text.tsx'
import { Dialog } from './Dialog.tsx'
import { NumberField } from './NumberField.tsx'
import { useNow } from './Today.tsx'
import { Check, Choice, Field, Picker } from './controls.tsx'
import { Button } from './ui/button.tsx'
import { Chevron } from './ui/chevron.tsx'
import { SelectGroup, SelectItem, SelectLabel } from './ui/select.tsx'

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
      <div className="grid gap-8">
        <Group title={say.display}>
          <Field label={text.language === 'en' ? say.language : `${say.language} (Language)`}>
            {(ties) => (
              <Picker {...ties} value={s.language} onChange={(language: Language) => update({ language })}>
                {LANGUAGES.map((id) => <SelectItem key={id} value={id} lang={id}>{MESSAGES[id].language.name}</SelectItem>)}
              </Picker>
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
              <Picker {...ties} value={s.madhab} onChange={(madhab: Madhab) => update({ madhab })}>
                {MADHABS.map((id) => <SelectItem key={id} value={id}>{t.madhabs[id]}</SelectItem>)}
              </Picker>
            )}
          </Field>
          <Field
            label={say.method}
            hint={`${s.method === 'auto' ? `${say.methodUsual} ` : ''}${fill(say.methodAngles, { angles: text.angles(method) })}`}
          >
            {(ties) => (
              <Picker {...ties} value={s.method} onChange={(id: Settings['method']) => update({ method: id })}>
                <SelectItem value="auto">{fill(say.methodAutomatic, { method: t.methodNames[usualMethod(city.countryCode, s.madhab)] })}</SelectItem>
                <SelectItem value="custom">{t.methodNames.custom}</SelectItem>
                {METHOD_GROUPS.map((g) => (
                  <SelectGroup key={g}>
                    <SelectLabel>{t.methodGroups[g]}</SelectLabel>
                    {METHOD_IDS.filter((id) => METHODS[id].group === g).map((id) => <SelectItem key={id} value={id}>{t.methodNames[id]}</SelectItem>)}
                  </SelectGroup>
                ))}
              </Picker>
            )}
          </Field>
          {s.method === 'custom' && (
            <fieldset>
              <legend className="font-semibold">{t.methodNames.custom}</legend>
              <p className="mb-2 text-sm text-muted-foreground">{fill(say.customAnglesHint, { min: 5, max: 25 })}</p>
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
          <details open={startOpen} className="group rounded-md border border-input bg-card">
            <summary className="flex min-h-control items-center rounded-md px-3 py-2 font-semibold hover:bg-muted active:underline">
              <span className="me-auto">{say.differ}</span>
              <Chevron className="group-open:rotate-180" />
            </summary>
            <div className="grid gap-6 px-3 pt-3 pb-5">
              <fieldset>
                <legend className="font-semibold">{say.minutesToAdd}</legend>
                <p className="mb-2 text-sm text-muted-foreground">{fill(say.minutesHint, { example: -2 })}</p>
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
                  <Picker {...ties} value={s.highLatitude} onChange={(highLatitude: Settings['highLatitude']) => update({ highLatitude })}>
                    <SelectItem value="angle">{say.nightAngle}</SelectItem>
                    <SelectItem value="seventh">{say.nightSeventh}</SelectItem>
                    <SelectItem value="middle">{say.nightMiddle}</SelectItem>
                  </Picker>
                )}
              </Field>
            </div>
          </details>
        </Group>

        <Group title={say.dates}>
          <Field label={say.hijriCalendar}>
            {(ties) => (
              <Picker {...ties} value={s.hijriVariant} onChange={(hijriVariant: Settings['hijriVariant']) => update({ hijriVariant })}>
                <SelectItem value="umalqura">{say.ummalqura}</SelectItem>
                <SelectItem value="civil">{say.civil}</SelectItem>
              </Picker>
            )}
          </Field>
          <Field label={say.hijriShift} hint={say.hijriShiftHint}>
            {(ties) => (
              <Picker {...ties} value={String(s.hijriOffset)} onChange={(days) => update({ hijriOffset: Number(days) })}>
                {DAY_SHIFTS.map((d) => <SelectItem key={d.days} value={String(d.days)}>{say[d.name]}</SelectItem>)}
              </Picker>
            )}
          </Field>
          <Check
            label={say.hijriAtMaghrib} hint={say.hijriAtMaghribHint}
            checked={s.hijriAtMaghrib} onChange={(hijriAtMaghrib) => update({ hijriAtMaghrib })}
          />
          <Field label={say.seasons} hint={say.seasonsHint}>
            {(ties) => (
              <Picker {...ties} value={s.seasons} onChange={(seasons: Settings['seasons']) => update({ seasons })}>
                <SelectItem value="auto">{say.seasonsAuto}</SelectItem>
                <SelectItem value="four">{say.seasonsFour}</SelectItem>
                <SelectItem value="tropical">{say.seasonsTropical}</SelectItem>
              </Picker>
            )}
          </Field>
        </Group>

        <Group title={say.startOver}>
          <div className="grid justify-items-start gap-2">
            <Button variant="outline" onClick={() => update({ ...DEFAULTS, language: s.language, cityId: s.cityId, customPlace: s.customPlace, useCustomPlace: s.useCustomPlace })}>{say.reset}</Button>
            <p className="text-sm text-muted-foreground">{say.resetHint}</p>
          </div>
        </Group>
      </div>
    </Dialog>
  )
}

/** The heading sits beside its settings where there is room, so the groups can be scanned. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-6 gap-y-4 not-first:border-t not-first:pt-8 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <h3>{title}</h3>
      <div className="grid gap-6">{children}</div>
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
      <p className="mb-1.5 text-sm text-muted-foreground">{fill(t.settings.preview, { city: city.name })}</p>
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
