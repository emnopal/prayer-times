import { useEffect, useRef, useState } from 'react'
import type { City, CustomPlace } from '../lib/cities.ts'
import { useCities, useCitySearch } from '../queries.ts'
import { rich, useText } from '../text.tsx'
import { CoordinatesForm } from './CoordinatesForm.tsx'
import { CurrentLocation } from './CurrentLocation.tsx'
import { Dialog } from './Dialog.tsx'
import { Field, Segments } from './controls.tsx'
import { Button } from './ui/button.tsx'
import { Input } from './ui/input.tsx'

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
        city: <strong className="font-semibold text-foreground">{current.name}</strong>, country: country(current),
      })}
    >
      <CurrentLocation onFound={onCustom} />
      <div className="mb-6"><Segments label={t.location.howToChoose} options={modes} value={mode} onChange={setMode} /></div>
      {mode === 'list'
        ? <CityList current={current} onPick={onPick} onNoMatch={() => setMode('coordinates')} />
        : <CoordinatesForm initial={customPlace} onSubmit={onCustom} />}
    </Dialog>
  )
}

function CityList({ current, onPick, onNoMatch }: { current: City; onPick: (c: City) => void; onNoMatch: () => void }) {
  const text = useText()
  const { t, fill, number, area, country } = text
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const total = useCities().data?.length ?? 0
  const { data: results = [], isPending, isError } = useCitySearch(term.trim() || current.country, text)
  const list = useRef<HTMLUListElement>(null)
  const index = Math.min(active, results.length - 1)

  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
    // New results can leave the index as it was but still need the list scrolled back.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [index, results])

  return (
    <>
      <Field label={t.location.search} hint={fill(t.location.searchHint, { count: number(total, 0, true) })}>
        {(ties) => (
          <Input
            {...ties}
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
        )}
      </Field>
      {results.length > 0 && <h3 className="mt-6 mb-2">{term.trim() ? t.location.matching : fill(t.location.citiesIn, { country: country(current) })}</h3>}
      <ul id="city-results" className="-mx-3 h-[min(22rem,42dvh)] overflow-y-auto empty:hidden" role="listbox" aria-label={t.location.cities} ref={list}>
        {results.map((c, i) => (
          // The search field handles the keys for this list.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
          <li
            key={c.id}
            id={`city-${c.id}`}
            role="option"
            aria-selected={i === index}
            className="flex min-h-14 items-center justify-between gap-4 rounded-md px-3 py-2 leading-snug active:underline aria-selected:bg-primary aria-selected:text-primary-foreground"
            onMouseMove={() => i !== index && setActive(i)}
            onClick={() => onPick(c)}
          >
            <span>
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
          {!isPending && <Button variant="outline" onClick={onNoMatch}>{t.location.enterCoordinates}</Button>}
        </div>
      )}
    </>
  )
}
