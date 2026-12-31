import type { City } from '../lib/cities.ts'
import { useText } from '../text.tsx'

/** The place that a page is about, as its main heading. It has the full width, because a name can be long. */
export function Place({ city, className = '' }: { city: City; className?: string }) {
  const { t, fill, area } = useText()
  return (
    <div className={`min-w-0 ${className}`}>
      <h1 className="max-sm:text-2xl">{city.name}</h1>
      <p className="flex flex-wrap gap-x-4 text-muted max-sm:text-sm">
        <span>{area(city)}</span>
        {/* In plain digits, so they can be copied into a map. */}
        <bdi dir="ltr">{city.lat.toFixed(4)}, {city.lon.toFixed(4)}</bdi>
        <span>{t.today.elevation} {fill(t.units.metres, { metres: city.elevation })}</span>
      </p>
    </div>
  )
}
