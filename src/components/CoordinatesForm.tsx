import { useMemo, useState, type ClipboardEvent, type FormEvent } from 'preact/compat'
import { nearestCity, type CustomPlace } from '../lib/cities.ts'
import { useCities } from '../hooks.ts'
import { plainNumber, useText } from '../text.tsx'
import { Field, SELECT } from './ui.tsx'

/** The button that sends the form is in the footer of the dialog, where it is always in view. */
export const COORDINATES_FORM = 'coordinates-form'
const DEFAULT_ELEVATION = 1
const ZONES = Intl.supportedValuesOf('timeZone')

/** A number within limits, or undefined. */
function parse(text: string, min: number, max: number) {
  const t = plainNumber(text).replace(/°$/, '')
  const n = Number(t)
  return t !== '' && Number.isFinite(n) && n >= min && n <= max ? n : undefined
}

export function CoordinatesForm({ initial, onSubmit }: { initial: CustomPlace | null; onSubmit: (p: CustomPlace) => void }) {
  const { t, fill, number, join, country } = useText()
  const { data: cities = [] } = useCities()
  const [name, setName] = useState(initial?.name ?? '')
  const [latText, setLat] = useState(initial ? String(initial.lat) : '')
  const [lonText, setLon] = useState(initial ? String(initial.lon) : '')
  const [elevationText, setElevation] = useState(initial ? String(initial.elevation) : '')
  /** null follows the nearest city. */
  const [zone, setZone] = useState<string | null>(initial?.zone ?? null)
  const [submitted, setSubmitted] = useState(false)

  const lat = parse(latText, -90, 90)
  const lon = parse(lonText, -180, 180)
  const elevation = elevationText.trim() === '' ? DEFAULT_ELEVATION : parse(elevationText, -500, 9000)
  const nearest = useMemo(
    () => (lat !== undefined && lon !== undefined && cities.length ? nearestCity(cities, lat, lon) : null),
    [cities, lat, lon],
  )
  const effectiveZone = zone ?? nearest?.city.zone ?? ''
  const zones = effectiveZone && !ZONES.includes(effectiveZone) ? [effectiveZone, ...ZONES] : ZONES

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSubmitted(true)
    if (lat === undefined || lon === undefined || elevation === undefined || !effectiveZone) {
      // The wrong field can be out of view, and is only marked after the next render.
      const form = e.currentTarget
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    onSubmit({ name: name.trim() || t.location.defaultName, lat, lon, elevation, zone: effectiveZone })
  }
  /** Lets "-6.2088, 106.8456", as copied from a map, fill both fields. */
  function pastePair(e: ClipboardEvent<HTMLInputElement>) {
    const m = /^\s*([-−]?\d+\.\d+)°?\s*[,;\s]\s*([-−]?\d+(?:\.\d+)?)°?\s*$/.exec(e.clipboardData?.getData('text') ?? '')
    if (!m) return
    e.preventDefault()
    changePlace(() => { setLat(m[1]!); setLon(m[2]!) })
  }
  /** A zone picked for the old coordinates may be wrong for the new ones. */
  function changePlace(apply: () => void) {
    apply()
    setZone(null)
  }
  /** Empty fields and a lone minus sign count as unfinished until the form is submitted. */
  const wrong = (value: number | undefined, text: string) =>
    value === undefined && (submitted || !/^[-−]?$/.test(text.trim()))
  const badLat = wrong(lat, latText)
  const badLon = wrong(lon, lonText)
  const badElevation = wrong(elevation, elevationText)

  return (
    <form id={COORDINATES_FORM} className="grid grid-cols-1 gap-6" onSubmit={submit} noValidate>
      <p>{t.location.copyHint}</p>
      <div className="grid grid-cols-2 items-start gap-4">
        <TextField
          id="lat" numeric label={t.location.latitude} placeholder="-6.2088" autoFocus value={latText} onPaste={pastePair}
          onChange={(text) => changePlace(() => setLat(text))}
          error={badLat && fill(t.location.badLatitude, { min: -90, max: 90 })}
        />
        <TextField
          id="lon" numeric label={t.location.longitude} placeholder="106.8456" value={lonText}
          onChange={(text) => changePlace(() => setLon(text))}
          error={badLon && fill(t.location.badLongitude, { min: -180, max: 180 })}
        />
      </div>
      <Field
        label={t.location.timeZone}
        hint={nearest && (
          <>
            {fill(t.location.nearest, { place: join([nearest.city.name, country(nearest.city)]), km: number(nearest.km, 0) })}
            {zone === null && ` ${t.location.nearestZone}`}
          </>
        )}
      >
        {(ties) => (
          <select {...ties} className={SELECT} value={effectiveZone} disabled={!effectiveZone} onChange={(e) => setZone(e.currentTarget.value)}>
            {!effectiveZone && <option value="">{t.location.coordinatesFirst}</option>}
            {zones.map((z) => <option key={z}>{z}</option>)}
          </select>
        )}
      </Field>
      <div className="grid items-start gap-x-4 gap-y-6 border-t border-base-300 pt-6 sm:grid-cols-2">
        <TextField
          id="place-name" label={t.location.name} placeholder={t.location.defaultName} maxLength={60} value={name} onChange={setName}
          hint={t.location.nameHint}
        />
        <TextField
          id="elevation" numeric label={t.location.elevation} placeholder={String(DEFAULT_ELEVATION)} value={elevationText}
          onChange={setElevation} hint={fill(t.location.elevationHint, { metres: DEFAULT_ELEVATION })}
          error={badElevation && fill(t.location.badElevation, { min: -500, max: 9000 })}
        />
      </div>
    </form>
  )
}

interface TextFieldProps {
  id: string
  label: string
  value: string
  placeholder: string
  /** Numbers read from left to right in every language, so a minus sign stays in front. */
  numeric?: boolean
  onChange: (text: string) => void
  onPaste?: (e: ClipboardEvent<HTMLInputElement>) => void
  hint?: string
  error?: string | false
  autoFocus?: boolean
  maxLength?: number
}

function TextField({ id, label, value, placeholder, numeric, onChange, onPaste, hint, error, autoFocus, maxLength }: TextFieldProps) {
  const note = error || hint
  return (
    <div className="grid gap-1.5">
      <label className="font-semibold" htmlFor={id}>{label}</label>
      <input
        id={id} type="text" dir={numeric ? 'ltr' : undefined} className={`input w-full text-base ${numeric ? 'rtl:text-right' : ''} ${error ? 'border-error' : 'border-neutral'}`} data-autofocus={autoFocus}
        placeholder={placeholder} maxLength={maxLength} value={value} onPaste={onPaste} onChange={(e) => onChange(e.currentTarget.value)}
        aria-invalid={Boolean(error)} aria-describedby={note ? `${id}-note` : undefined}
      />
      {note && <small id={`${id}-note`} className={`text-sm leading-snug ${error ? 'text-error' : 'text-muted'}`} role={error ? 'alert' : undefined}>{note}</small>}
    </div>
  )
}
