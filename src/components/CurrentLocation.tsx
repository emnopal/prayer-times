import { useEffect, useRef, useState } from 'react'
import { nearestCity, type CustomPlace } from '../lib/cities.ts'
import { useCities } from '../queries.ts'
import { useText } from '../text.tsx'
import { Notice } from './controls.tsx'
import { Button } from './ui/button.tsx'

/** Four decimals are about 11 m, as much as the app shows. */
const round = (degrees: number) => Number(degrees.toFixed(4))

/** Asks the browser where the device is. The browser does all of it, so the app still sends nothing itself. */
export function CurrentLocation({ onFound }: { onFound: (p: CustomPlace) => void }) {
  const { t } = useText()
  const { data: cities = [] } = useCities()
  const [state, setState] = useState<'idle' | 'locating' | 'denied' | 'unavailable'>('idle')
  // The answer can come after the dialog is closed, when it must not change the place any more.
  const open = useRef(false)
  useEffect(() => {
    open.current = true
    return () => { open.current = false }
  }, [])

  function locate() {
    if (state === 'locating') return
    // Missing in some embedded browsers, whatever the types say.
    if (!('geolocation' in navigator)) return setState('unavailable')
    setState('locating')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!open.current) return
        const { city } = nearestCity(cities, coords.latitude, coords.longitude)
        // The height that a browser gives is often missing, and is not measured from sea level.
        onFound({
          name: t.location.defaultName, lat: round(coords.latitude), lon: round(coords.longitude), elevation: city.elevation, zone: city.zone,
        })
      },
      (error) => open.current && setState(error.code === 1 ? 'denied' : 'unavailable'),
      { timeout: 15_000, maximumAge: 60_000 },
    )
  }

  return (
    <div className="mb-6 grid justify-items-start gap-2 border-b pb-6">
      {/* Not disabled while it searches, because that would drop the keyboard focus. */}
      <Button variant="outline" className="aria-disabled:cursor-progress aria-disabled:opacity-50" aria-disabled={state === 'locating'} onClick={locate}>
        {state === 'locating' ? t.location.locating : t.location.useCurrent}
      </Button>
      <p className="text-sm text-muted-foreground">{t.location.currentHint}</p>
      {(state === 'denied' || state === 'unavailable') && <Notice alert>{t.location[state]}</Notice>}
    </div>
  )
}
