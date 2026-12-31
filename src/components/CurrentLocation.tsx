import { useEffect, useRef, useState } from 'preact/compat'
import { nearestCity, type CustomPlace } from '../lib/cities.ts'
import { useCities } from '../hooks.ts'
import { useText } from '../text.tsx'
import { Notice } from './ui.tsx'

/** Four decimals are about 11 m, as much as the app shows. */
const round = (degrees: number) => Number(degrees.toFixed(4))

/** Asks the browser where the device is. The browser does all of it, so the app still sends nothing itself. */
export function CurrentLocation({ onFound }: { onFound: (p: CustomPlace) => void }) {
  const { t } = useText()
  const { data: cities = [] } = useCities()
  const [state, setState] = useState<'idle' | 'locating' | 'denied' | 'unavailable'>('idle')
  // The answer can come after the dialog is closed, when it must not change the place any more.
  const openRef = useRef(false)
  useEffect(() => {
    openRef.current = true
    return () => { openRef.current = false }
  }, [])

  function locate() {
    if (state === 'locating') return
    // Missing in some embedded browsers, whatever the types say.
    if (!('geolocation' in navigator)) return setState('unavailable')
    setState('locating')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!openRef.current) return
        const { city } = nearestCity(cities, coords.latitude, coords.longitude)
        // The height that a browser gives is often missing, and is not measured from sea level.
        onFound({
          name: t.location.defaultName, lat: round(coords.latitude), lon: round(coords.longitude), elevation: city.elevation, zone: city.zone,
        })
      },
      (error) => openRef.current && setState(error.code === 1 ? 'denied' : 'unavailable'),
      { timeout: 15_000, maximumAge: 60_000 },
    )
  }

  return (
    <div className="mb-6 grid justify-items-start gap-2 border-b border-base-300 pb-6">
      {/* Not disabled while it searches, because that would drop the keyboard focus. */}
      <button type="button" className="btn btn-outline" aria-disabled={state === 'locating'} onClick={locate}>
        {state === 'locating' ? t.location.locating : t.location.useCurrent}
      </button>
      <p className="text-sm text-muted">{t.location.currentHint}</p>
      {(state === 'denied' || state === 'unavailable') && <Notice alert>{t.location[state]}</Notice>}
    </div>
  )
}
