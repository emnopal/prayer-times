import { expect, test } from 'bun:test'
import { toJdn } from '../../src/lib/calendars.ts'
import { loadCities } from '../../src/lib/cities.ts'
import { LABELS } from '../../src/labels.ts'
import { METHODS, METHOD_IDS, type Method } from '../../src/lib/methods.ts'
import { PRAYERS, prayerTimes } from '../../src/lib/prayer.ts'
import { formatTime } from '../../src/lib/timezone.ts'

const folder = new URL('../../docs/math/', import.meta.url)
const page = (name: string) => Bun.file(new URL(name, folder)).text()

test('the method table in docs/math has the values that the app uses', async () => {
  const row = (m: Method) => {
    const isha = typeof m.isha === 'number' ? `${m.isha}°` : `${m.isha.minutes} min${m.isha.ramadan ? ` (Ramadan: ${m.isha.ramadan} min)` : ''}`
    const margins = PRAYERS.filter((p) => m.margins?.[p]).map((p) => `${LABELS[p].en} ${m.margins![p]! > 0 ? '+' : ''}${m.margins![p]}`)
    return `| ${m.name} | ${m.fajr}° | ${isha} | ${m.maghrib ? `${m.maghrib}°` : 'Sunset'} | ${margins.join(', ') || 'None'} |`
  }
  const table = (await page('prayer-times.md')).split('\n').filter((line) => /^\| .* \| [\d.]+° \| /.test(line) && !/^\| (Fajr|Sunrise|Asr|Sunset|Isha) /.test(line))
  expect(table).toEqual(METHOD_IDS.map((id) => row(METHODS[id])))
})

test('the Jakarta example in docs/math has the times that the app gives', async () => {
  const jakarta = (await loadCities()).find((c) => c.name === 'Jakarta')!
  const jdn = toJdn('gregorian', { year: 2026, month: 12, day: 24 }, { variant: 'umalqura', offset: 0 })
  const { times } = prayerTimes(jakarta, jdn, { method: METHODS.kemenag, madhab: 'shafii', highLatitude: 'angle', useElevation: true, adjust: {} })
  expect(await page('prayer-times.md')).toContain(`| ${PRAYERS.map((p) => formatTime(times[p], jakarta.zone, false)).join(' | ')} |`)
})

test('links between the pages lead somewhere', async () => {
  for (const name of new Bun.Glob('*.md').scanSync(Bun.fileURLToPath(folder)))
    for (const [, target] of (await page(name)).matchAll(/\]\(([\w-]+\.md)/g))
      expect(await Bun.file(new URL(target!, folder)).exists(), `${name} links to ${target}`).toBe(true)
})
