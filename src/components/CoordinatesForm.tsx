import { useMemo, useState, type ClipboardEvent, type FormEvent } from 'react'
import { nearestCity, type CustomPlace } from '../lib/cities.ts'
import { useCities } from '../queries.ts'
import { Field, SELECT } from './ui.tsx'

const DEFAULT_ELEVATION = 1
const ZONES = Intl.supportedValuesOf('timeZone')

/** A number within limits, or undefined. Accepts a decimal comma and the typographic minus. */
function parse(text: string, min: number, max: number) {
  const t = text.trim().replace('−', '-').replace(',', '.').replace(/°$/, '')
  const n = Number(t)
  return t !== '' && Number.isFinite(n) && n >= min && n <= max ? n : undefined
}

export function CoordinatesForm({ initial, onSubmit }: { initial: CustomPlace | null; onSubmit: (p: CustomPlace) => void }) {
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

  function submit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (lat === undefined || lon === undefined || elevation === undefined || !effectiveZone) return
    onSubmit({ name: name.trim() || 'My location', lat, lon, elevation, zone: effectiveZone })
  }
  /** Lets "-6.2088, 106.8456", as copied from a map, fill both fields. */
  function pastePair(e: ClipboardEvent) {
    const m = /^\s*([-−]?\d+\.\d+)°?\s*[,;\s]\s*([-−]?\d+(?:\.\d+)?)°?\s*$/.exec(e.clipboardData.getData('text'))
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
    <form className="grid gap-6" onSubmit={submit} noValidate>
      <p>Copy the coordinates from a map app and paste them into Latitude. Both fields fill in at once.</p>
      <div className="grid grid-cols-2 items-start gap-4">
        <TextField
          id="lat" label="Latitude" placeholder="-6.2088" autoFocus value={latText} onPaste={pastePair}
          onChange={(text) => changePlace(() => setLat(text))}
          error={badLat && 'Enter a number from -90 (south) to 90 (north).'}
        />
        <TextField
          id="lon" label="Longitude" placeholder="106.8456" value={lonText}
          onChange={(text) => changePlace(() => setLon(text))}
          error={badLon && 'Enter a number from -180 (west) to 180 (east).'}
        />
      </div>
      <Field
        label="Time zone"
        hint={nearest && (
          <>
            Nearest listed city: {nearest.city.name}, {nearest.city.country}, {Math.round(nearest.km)} km away.
            {zone === null && ' Its time zone is used; change it if yours differs.'}
          </>
        )}
      >
        <select className={SELECT} value={effectiveZone} disabled={!effectiveZone} onChange={(e) => setZone(e.target.value)}>
          {!effectiveZone && <option value="">Enter coordinates first</option>}
          {zones.map((z) => <option key={z}>{z}</option>)}
        </select>
      </Field>
      <div className="grid items-start gap-x-4 gap-y-6 border-t border-base-300 pt-6 sm:grid-cols-2">
        <TextField
          id="place-name" label="Name (optional)" placeholder="My location" maxLength={60} value={name} onChange={setName}
          hint="Shown at the top of the page."
        />
        <TextField
          id="elevation" label="Elevation in metres (optional)" placeholder={String(DEFAULT_ELEVATION)} value={elevationText}
          onChange={setElevation} hint={`Left empty, it counts as ${DEFAULT_ELEVATION} m.`}
          error={badElevation && 'Enter a height from -500 to 9000, or leave it empty.'}
        />
      </div>
      <button className="btn btn-primary" type="submit">Use this location</button>
    </form>
  )
}

interface TextFieldProps {
  id: string
  label: string
  value: string
  placeholder: string
  onChange: (text: string) => void
  onPaste?: (e: ClipboardEvent) => void
  hint?: string
  error?: string | false
  autoFocus?: boolean
  maxLength?: number
}

function TextField({ id, label, value, placeholder, onChange, onPaste, hint, error, autoFocus, maxLength }: TextFieldProps) {
  const note = error || hint
  return (
    <div className="grid gap-1.5">
      <label className="font-semibold" htmlFor={id}>{label}</label>
      <input
        id={id} type="text" className={`input w-full text-base ${error ? 'border-error' : 'border-neutral'}`} data-autofocus={autoFocus}
        placeholder={placeholder} maxLength={maxLength} value={value} onPaste={onPaste} onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)} aria-describedby={note ? `${id}-note` : undefined}
      />
      {note && <small id={`${id}-note`} className={`text-sm leading-snug ${error ? 'text-error' : 'text-muted'}`} role={error ? 'alert' : undefined}>{note}</small>}
    </div>
  )
}
