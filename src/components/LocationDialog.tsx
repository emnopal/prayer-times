import { useEffect, useRef, useState } from 'preact/compat'
import type { City, CustomPlace } from '../lib/cities.ts'
import { useCities, useCitySearch } from '../hooks.ts'
import { rich, useText } from '../text.tsx'
import { COORDINATES_FORM, CoordinatesForm } from './CoordinatesForm.tsx'
import { CurrentLocation } from './CurrentLocation.tsx'
import { Dialog } from './Dialog.tsx'
import { Field, Segments } from './ui.tsx'

type Mode = 'list' | 'coordinates'

interface Props {
  current: City
  isCustom: boolean
  customPlace: CustomPlace | null
  onPick: (c: City) => void
  onCustom: (p: CustomPlace) => void
  onClose: () => void
}

export function LocationDialog({ current, isCustom, customPlace, onPick, onCustom, onClose }: Props) {
  const { t, country } = useText()
  const [mode, setMode] = useState<Mode>(isCustom ? 'coordinates' : 'list')
  const modes: { id: Mode; label: string }[] = [
    { id: 'list', label: t.location.findCity },
    { id: 'coordinates', label: t.location.enterCoordinates },
  ]
  return (
    <Dialog
      title={t.app.changeLocation} onClose={onClose}
      note={rich(t.location.nowShowing, {
        city: <strong className="font-semibold text-base-content">{current.name}</strong>, country: country(current),
      })}
      footer={mode === 'coordinates' && <button className="btn btn-primary w-full" type="submit" form={COORDINATES_FORM}>{t.location.submit}</button>}
    >
      <CurrentLocation onFound={onCustom} />
      <div className="mb-3"><Segments label={t.location.howToChoose} options={modes} value={mode} onChange={setMode} /></div>
      {mode === 'list'
        ? <CityList current={current} onPick={onPick} onNoMatch={() => setMode('coordinates')} />
        : <div className="mt-6"><CoordinatesForm initial={customPlace} onSubmit={onCustom} /></div>}
    </Dialog>
  )
}

function CityList({ current, onPick, onNoMatch }: { current: City; onPick: (c: City) => void; onNoMatch: () => void }) {
  const text = useText()
  const { t, fill, number, area, country } = text
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const total = useCities().data?.length ?? 0
  const { data: results = [], isPending, isError } = useCitySearch(term.trim(), current.countryCode, text)
  const list = useRef<HTMLUListElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const index = Math.min(active, results.length - 1)

  // Not when the window opens: that would scroll the first choices out of view.
  const used = useRef(false)
  useEffect(() => {
    const option = list.current?.children[index]?.getBoundingClientRect()
    // The scrolling part of the dialog. Not scrollIntoView, which moves the page behind the dialog too.
    const box = field.current?.parentElement
    if (!used.current || !option || !box) return
    const edge = box.getBoundingClientRect()
    const top = Math.max(edge.top, field.current!.getBoundingClientRect().bottom)
    if (option.top < top) box.scrollBy(0, option.top - top)
    else if (option.bottom > edge.bottom - 16) box.scrollBy(0, option.bottom - edge.bottom + 16)
    // New results can leave the index as it was but still need the list scrolled back.
  }, [index, results])

  return (
    <>
      {/* Stays in view above the list, except where the screen has no height to spare. */}
      <div ref={field} className="sticky -top-6 z-1 -mx-3 bg-base-200 px-3 py-3 sm:-top-8 short:static">
        <Field label={t.location.search} hint={fill(t.location.searchHint, { count: number(total, 0, true) })}>
          {(ties) => (
            <input
              {...ties}
              className="input w-full border-neutral text-base"
              data-autofocus
              role="combobox"
              aria-expanded="true"
              aria-controls="city-results"
              aria-activedescendant={results[index] && `city-${results[index].id}`}
              value={term}
              onChange={(e) => { used.current = true; setTerm(e.currentTarget.value); setActive(0) }}
              onKeyDown={(e) => {
                used.current = true
                if (e.key === 'ArrowDown') setActive(Math.min(index + 1, results.length - 1))
                else if (e.key === 'ArrowUp') setActive(Math.max(index - 1, 0))
                else if (e.key === 'Enter' && results[index]) onPick(results[index])
                else return
                e.preventDefault()
              }}
            />
          )}
        </Field>
      </div>
      {results.length > 0 && <h3 className="mt-3 mb-2">{term.trim() ? t.location.matching : fill(t.location.citiesIn, { country: country(current) })}</h3>}
      <ul id="city-results" className="-mx-3 empty:hidden" role="listbox" aria-label={t.location.cities} ref={list}>
        {results.map((c, i) => (
          // The search field handles the keys for this list.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
          <li
            key={c.id}
            id={`city-${c.id}`}
            role="option"
            aria-selected={i === index}
            className="flex min-h-14 items-center justify-between gap-4 rounded-field px-3 py-2 leading-snug active:underline aria-selected:bg-primary aria-selected:text-primary-content"
            onMouseMove={() => i !== index && setActive(i)}
            onClick={() => onPick(c)}
          >
            <span className="min-w-0">
              <strong className="font-semibold">{c.name}</strong>
              <small className="block text-sm opacity-80">{area(c)}</small>
            </span>
            {c.id === current.id && <small className="text-sm whitespace-nowrap">{t.location.current}</small>}
          </li>
        ))}
      </ul>
      {results.length === 0 && (
        <div className="mt-6 grid justify-items-start gap-4">
          <p role="status">
            {isPending ? t.location.searching
              : isError ? t.location.searchFailed
              : fill(t.location.noMatch, { term })}
          </p>
          {!isPending && <button className="btn btn-soft" onClick={onNoMatch}>{t.location.enterCoordinates}</button>}
        </div>
      )}
    </>
  )
}
