import { useEffect, useRef, useState } from 'react'
import type { City, CustomPlace } from '../lib/cities.ts'
import { useCities, useCitySearch } from '../queries.ts'
import { CoordinatesForm } from './CoordinatesForm.tsx'
import { Dialog } from './Dialog.tsx'
import { Field, Segments } from './ui.tsx'

const number = new Intl.NumberFormat('en')
type Mode = 'list' | 'coordinates'
const MODES: { id: Mode; label: string }[] = [
  { id: 'list', label: 'Find a city' },
  { id: 'coordinates', label: 'Enter coordinates' },
]

interface Props {
  current: City
  isCustom: boolean
  customPlace: CustomPlace | null
  onPick: (c: City) => void
  onCustom: (p: CustomPlace) => void
  onClose: () => void
}

export function LocationDialog({ current, isCustom, customPlace, onPick, onCustom, onClose }: Props) {
  const [mode, setMode] = useState<Mode>(isCustom ? 'coordinates' : 'list')
  return (
    <Dialog
      title="Change location" onClose={onClose}
      note={<>Now showing <strong className="font-semibold text-base-content">{current.name}</strong>, {current.country}</>}
    >
      <div className="mb-6"><Segments label="How to choose" options={MODES} value={mode} onChange={setMode} /></div>
      {mode === 'list'
        ? <CityList current={current} onPick={onPick} onNoMatch={() => setMode('coordinates')} />
        : <CoordinatesForm initial={customPlace} onSubmit={onCustom} />}
    </Dialog>
  )
}

function CityList({ current, onPick, onNoMatch }: { current: City; onPick: (c: City) => void; onNoMatch: () => void }) {
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const total = useCities().data?.length ?? 0
  const { data: results = [], isPending, isError } = useCitySearch(term.trim() || current.country)
  const list = useRef<HTMLUListElement>(null)
  const index = Math.min(active, results.length - 1)

  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
    // New results can leave the index as it was but still need the list scrolled back.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [index, results])

  return (
    <>
      <Field label="City, region or country" hint={`Searches ${number.format(total)} cities stored in the app.`}>
        <input
          className="input w-full border-neutral text-base"
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="city-results"
          aria-activedescendant={results[index] && `city-${results[index].id}`}
          value={term}
          onChange={(e) => { setTerm(e.target.value); setActive(0) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive(Math.min(index + 1, results.length - 1))
            else if (e.key === 'ArrowUp') setActive(Math.max(index - 1, 0))
            else if (e.key === 'Enter' && results[index]) onPick(results[index])
            else return
            e.preventDefault()
          }}
        />
      </Field>
      {results.length > 0 && <h3 className="mt-6 mb-2">{term.trim() ? 'Matching cities' : `Cities in ${current.country}`}</h3>}
      <ul id="city-results" className="-mx-3 h-[min(22rem,42dvh)] overflow-y-auto empty:hidden" role="listbox" aria-label="Cities" ref={list}>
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
            <span>
              <strong className="font-semibold">{c.name}</strong>
              <small className="block text-sm opacity-80">{[c.region !== c.name && c.region, c.country].filter(Boolean).join(', ')}</small>
            </span>
            {c.id === current.id && <small className="text-sm whitespace-nowrap">Now showing</small>}
          </li>
        ))}
      </ul>
      {results.length === 0 && (
        <div className="mt-6 grid justify-items-start gap-4">
          <p role="status">
            {isPending ? 'Searching the city list…'
              : isError ? 'The search failed. Reload the page, or enter coordinates instead.'
              : `No city matches “${term}”. Try a larger city nearby, or enter coordinates instead.`}
          </p>
          {!isPending && <button className="btn btn-outline" onClick={onNoMatch}>Enter coordinates</button>}
        </div>
      )}
    </>
  )
}
