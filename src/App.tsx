import { useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'preact/compat'
import { CalendarSection } from './components/CalendarSection.tsx'
import { LocationDialog } from './components/LocationDialog.tsx'
import { Methods } from './components/Methods.tsx'
import { Qibla } from './components/Qibla.tsx'
import { SettingsDialog } from './components/SettingsDialog.tsx'
import { Today } from './components/Today.tsx'
import { customCity, defaultCity, type City } from './lib/cities.ts'
import { sunAltitude } from './lib/prayer.ts'
import { skyColour } from './lib/sky.ts'
import { useCities, useSpellings } from './hooks.ts'
import { calcOptions, methodId, useSettings } from './settings.ts'
import { TextContext, rich, textFor } from './text.tsx'

/** Each icon is a small version of what the page draws or explains. */
const PAGES = [
  // The sun on its path over the horizon.
  { hash: '#times', id: 'times', icon: <><path d="M2 19.5H22M3.5 15.5A8.6 8.6 0 0 1 7.6 9M16.4 9a8.6 8.6 0 0 1 4.1 6.5" strokeLinecap="round" /><circle cx={12} cy={8} r={4} fill="currentColor" stroke="none" /></> },
  // A month with one day chosen.
  { hash: '#calendar', id: 'calendar', icon: <><rect x={3} y={4} width={18} height={17} rx={3} /><path d="M3 9.5H21" /><rect x={12.5} y={13} width={5} height={5} rx={1} fill="currentColor" stroke="none" /></> },
  // The arrow of the compass.
  { hash: '#qibla', id: 'qibla', icon: <path d="M20 4L13.5 21L11 13L3 10.5Z" fill="currentColor" strokeLinejoin="round" /> },
  // The angle of the sun under the horizon, which is how the methods differ.
  { hash: '#methods', id: 'methods', icon: <><path d="M21.5 5H3L17 20" strokeLinecap="round" strokeLinejoin="round" /><path d="M14.5 5a11.5 11.5 0 0 1-3.6 8.4" /></> },
] as const
/** On phones the two buttons beside the name have only their icon, so that a long name keeps its room. */
const PIN = <><path d="M12 21.5C7.5 16.8 5 13.2 5 10a7 7 0 0 1 14 0c0 3.2-2.5 6.8-7 11.5Z" strokeLinejoin="round" /><circle cx={12} cy={10} r={2.5} fill="currentColor" stroke="none" /></>
const SLIDERS = <><path d="M3 7.5H21M3 16.5H21" strokeLinecap="round" /><circle cx={15.5} cy={7.5} r={3} fill="currentColor" stroke="none" /><circle cx={8.5} cy={16.5} r={3} fill="currentColor" stroke="none" /></>
/** More letters than this get a smaller size, so that all of a long name fits. */
const LONG_NAME = 18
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
  useSpellings(cities)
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
  useLayoutEffect(() => {
    document.title = join([pageLabel, city?.name])
  }, [pageLabel, city, join])

  if (isError)
    return (
      <main className="mx-auto my-[20vh] grid max-w-lg justify-items-start gap-4 p-4">
        <h1>{t.app.citiesFailed}</h1>
        <p>{t.app.citiesFailedHelp}</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>{t.app.reload}</button>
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
      {/* With a TableBox (data-fill) on the page, the table gets the height that is left and the page doesn't scroll. */}
      <div className="group/page mx-auto max-w-[72rem] px-3.5 pt-4 pb-8 bar:pb-24 sm:pt-6 has-[[data-fill]]:flex has-[[data-fill]]:min-h-dvh has-[[data-fill]]:flex-col sm:px-6">
        <div className="grid gap-3 xl:flex xl:items-start xl:gap-6">
          {/* The name takes the room that is left and wraps in it, so no name can move the buttons or the menu. */}
          <header className="flex min-w-0 items-start gap-3 sm:gap-4 xl:flex-1">
            <div className="min-h-15 min-w-0 flex-1 leading-tight">
              <h1 className={`line-clamp-3 sm:line-clamp-2 ${city.name.length > LONG_NAME ? 'text-xl sm:text-2xl' : ''}`}>{city.name}</h1>
              <p className="line-clamp-2 text-muted max-sm:text-sm">{text.area(city)}</p>
            </div>
            <div className="flex flex-none gap-2">
              {([['location', t.app.changeLocation, PIN], ['settings', t.app.settings, SLIDERS]] as const).map(([id, label, icon]) => (
                <button key={id} className="btn btn-soft max-sm:btn-square" onClick={() => setOpen(id)}>
                  <svg className="size-5 sm:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">{icon}</svg>
                  <span className="max-sm:sr-only">{label}</span>
                </button>
              ))}
            </div>
          </header>
          <nav className="flex gap-1 bar:fixed bar:inset-x-0 bar:bottom-0 bar:z-10 bar:gap-0 bar:border-t bar:border-base-300 bar:bg-base-100 bar:px-1 bar:pb-[env(safe-area-inset-bottom)]" aria-label={t.app.menu}>
            {PAGES.map((p) => (
              <a
                key={p.hash} href={p.hash} aria-current={p.hash === page ? 'page' : undefined}
                className="group/link flex min-h-control min-w-11 items-center justify-center gap-2 rounded-field px-3 font-medium whitespace-nowrap text-muted hover:text-base-content active:underline aria-[current=page]:font-semibold aria-[current=page]:text-base-content max-sm:flex-1 max-sm:flex-col max-sm:gap-0.5 max-sm:px-0 max-sm:py-2 max-sm:text-xs sm:hover:bg-base-300 sm:aria-[current=page]:bg-primary sm:aria-[current=page]:text-primary-content max-sm:focus-visible:-outline-offset-3!"
              >
                <span className="grid place-items-center rounded-full max-sm:h-7 max-sm:w-14 max-sm:group-hover/link:bg-base-300/50 max-sm:group-aria-[current=page]/link:bg-primary max-sm:group-aria-[current=page]/link:text-primary-content">
                  <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">{p.icon}</svg>
                </span>
                {t.pages[p.id]}
              </a>
            ))}
          </nav>
        </div>

        <main className="has-[[data-fill]]:flex has-[[data-fill]]:flex-1 has-[[data-fill]]:flex-col">
          {page === '#times' && <Today {...shared} method={method} />}
          {page === '#calendar' && <CalendarSection key={`${city.id} ${city.zone}`} {...shared} />}
          {page === '#qibla' && <Qibla city={city} hour12={settings.hour12} />}
          {page === '#methods' && <Methods city={city} calc={calc} hijri={hijri} settings={settings} update={update} />}
        </main>

        <footer className="mt-12 text-sm text-pretty text-muted group-has-[[data-fill]]/page:mt-5 sm:px-8 sm:group-has-[[data-fill]]/page:px-5">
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
    </TextContext>
  )
}
