import { expect, test } from 'bun:test'
import { skyColour } from '../../src/lib/sky.ts'

const channels = (altitude: number) => skyColour(altitude).match(/\d+/g)!.map(Number) as [number, number, number]

test('night is blue, the horizon is red and day is blue again', () => {
  const [nightRed, , nightBlue] = channels(-40)
  const [sunsetRed, , sunsetBlue] = channels(0)
  const [dayRed, , dayBlue] = channels(50)
  expect(nightBlue).toBeGreaterThan(nightRed)
  expect(sunsetRed).toBeGreaterThan(sunsetBlue)
  expect(dayBlue).toBeGreaterThan(dayRed)
  expect(dayBlue).toBeGreaterThan(nightBlue)
})

test('the colour changes smoothly, from straight below to straight above', () => {
  for (let altitude = -90; altitude < 90; altitude += 0.25) {
    const next = channels(altitude + 0.25)
    for (const [i, c] of channels(altitude).entries()) expect(Math.abs(c - next[i]!)).toBeLessThanOrEqual(5)
  }
})

test('white text is readable on every sky colour', () => {
  // Relative luminance and contrast as WCAG 2.1 defines them.
  const linear = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
  for (let altitude = -90; altitude <= 90; altitude += 0.25) {
    const [r, g, b] = channels(altitude)
    const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
    expect(1.05 / (luminance + 0.05), `at ${altitude} degrees`).toBeGreaterThanOrEqual(4.5)
  }
})
