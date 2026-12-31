import { Direction } from 'radix-ui'
import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { CalendarSection } from './components/CalendarSection.tsx'
import { LocationDialog } from './components/LocationDialog.tsx'
import { Methods } from './components/Methods.tsx'
import { Qibla } from './components/Qibla.tsx'
import { SettingsDialog } from './components/SettingsDialog.tsx'
import { Today } from './components/Today.tsx'
import { Button } from './components/ui/button.tsx'
import { customCity, defaultCity, type City } from './lib/cities.ts'
import { sunAltitude } from './lib/prayer.ts'
import { skyColour } from './lib/sky.ts'
import { useCities } from './queries.ts'
import { calcOptions, methodId, useSettings } from './settings.ts'
import { TextContext, rich, textFor } from './text.tsx'

const PAGES = [
  { hash: '#times', id: 'times' },
  { hash: '#calendar', id: 'calendar' },
  { hash: '#qibla', id: 'qibla' },
  { hash: '#methods', id: 'methods' },
] as const
const onHash = (notify: () => void) => {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}
function usePage() {
  const hash = useSyncExternalStore(onHash, () => location.hash)
  return (PAGES.find((p) => p.hash === hash) ?? PAGES[0]!).hash
}

/** Keeps --sky, which the Sun theme is built on, at the colour of the sky over the city now. */
function useSkyTheme(city: City | undefined, on: boolean) {
  useLayoutEffect(() => {
    if (!city || !on) return
    const { style } = document.documentElement
    // Set directly rather than through state, so the page doesn't render again for each tick.
    const paint = () => style.setProperty('--sky', skyColour(sunAltitude(Date.now(), city.lat, city.lon)))
    paint()
    const id = setInterval(paint, 1000)
    return () => {
      clearInterval(id)
      style.removeProperty('--sky')
    }
  }, [city, on])
}

export function App() {
  const [settings, update] = useSettings()
  const text = textFor(settings.language)
  const { t, fill, join } = text
  const [open, setOpen] = useState<'location' | 'settings' | null>(null)
  const page = usePage()
  const { data: cities, isError } = useCities()
  const { cityId, customPlace, useCustomPlace } = settings

  const city = useMemo(() => {
    if (!cities) return undefined
    if (useCustomPlace && customPlace) return customCity(cities, customPlace)
    return cities.find((c) => c.id === cityId) ?? defaultCity(cities)
  }, [cities, cityId, customPlace, useCustomPlace])
  useSkyTheme(city, settings.theme === 'sun')
  useLayoutEffect(() => {
    document.documentElement.lang = text.language
    document.documentElement.dir = t.language.direction
  }, [text, t])

  const pageLabel = t.pages[PAGES.find((p) => p.hash === page)!.id]
  useEffect(() => {
    document.title = join([pageLabel, city?.name])
  }, [pageLabel, city, join])

  if (isError)
    return (
      <main className="mx-auto my-[20vh] grid max-w-lg justify-items-start gap-4 p-4">
        <h1>{t.app.citiesFailed}</h1>
        <p>{t.app.citiesFailedHelp}</p>
        <Button onClick={() => location.reload()}>{t.app.reload}</Button>
      </main>
    )
  if (!city)
    return (
      <main className="mx-auto my-[20vh] grid max-w-lg gap-4 p-4" aria-busy="true">
        <h1>{t.app.title}</h1>
        <p role="status">{t.app.loadingCities}</p>
      </main>
    )

  const calc = calcOptions(settings, city.countryCode)
  const method = t.methodNames[methodId(settings, city.countryCode)]
  const hijri = { variant: settings.hijriVariant, offset: settings.hijriOffset }
  const close = () => setOpen(null)
  const shared = { city, calc, hijri, hour12: settings.hour12, atMaghrib: settings.hijriAtMaghrib, seasons: settings.seasons }

  return (
    <TextContext value={text}>
      <Direction.Provider dir={text.rtl ? 'rtl' : 'ltr'}>
        {/* With a TableBox (data-fill) on the page, the table gets the height that is left and the page doesn't scroll. */}
        <div className="group/page mx-auto max-w-[65rem] px-3.5 pt-5 pb-8 sm:pt-8 has-[[data-fill]]:flex has-[[data-fill]]:min-h-dvh has-[[data-fill]]:flex-col sm:px-6">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2.5 leading-tight max-sm:flex-[1_1_min-content]">
              <h1>{city.name}</h1>
              <p className="text-muted-foreground">{text.area(city)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="max-sm:px-2.5" onClick={() => setOpen('location')}>{t.app.changeLocation}</Button>
              <Button variant="outline" className="max-sm:px-2.5" onClick={() => setOpen('settings')}>{t.app.settings}</Button>
            </div>
          </header>
          {/* A line and not a filled block, so the menu doesn't look like the option rows on the pages. */}
          <nav className="mt-3 flex justify-between gap-1 border-b sm:mt-4 sm:justify-start sm:gap-8" aria-label={t.app.menu}>
            {PAGES.map((p) => (
              <a
                key={p.hash} href={p.hash} aria-current={p.hash === page ? 'page' : undefined}
                className="-mb-px flex min-h-12 min-w-control items-center justify-center border-b-3 border-transparent pt-0.5 font-display text-base font-medium whitespace-nowrap text-muted-foreground transition-colors hover:border-input hover:text-foreground active:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground max-[359px]:text-sm sm:text-lg"
              >
                {t.pages[p.id]}
              </a>
            ))}
          </nav>

          <main className="has-[[data-fill]]:flex has-[[data-fill]]:flex-1 has-[[data-fill]]:flex-col">
            {page === '#times' && <Today {...shared} method={method} />}
            {page === '#calendar' && <CalendarSection key={`${city.id} ${city.zone}`} {...shared} />}
            {page === '#qibla' && <Qibla city={city} hour12={settings.hour12} />}
            {page === '#methods' && <Methods city={city} calc={calc} hijri={hijri} settings={settings} update={update} />}
          </main>

          <footer className="mt-12 text-sm text-muted-foreground group-has-[[data-fill]]/page:mt-5">
            <p>{fill(t.app.footer, { method })}</p>
            <p>{rich(t.app.credits, { source: <bdi dir="ltr">GeoNames, CC BY 4.0</bdi> })}</p>
          </footer>

          {open === 'location' && (
            <LocationDialog
              current={city} isCustom={useCustomPlace} customPlace={customPlace} onClose={close}
              onPick={(c) => { update({ cityId: c.id, useCustomPlace: false }); close() }}
              onCustom={(p) => { update({ customPlace: p, useCustomPlace: true }); close() }}
            />
          )}
          {open === 'settings' && <SettingsDialog settings={settings} update={update} city={city} onClose={close} />}
        </div>
      </Direction.Provider>
    </TextContext>
  )
}
