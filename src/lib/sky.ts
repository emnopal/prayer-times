/**
 * Sky colour for a given sun altitude, interpolated between these stops. The gradient is data:
 * it shows when night, twilight and day fall. Every stop is dark enough for white text (4.5:1).
 */
const SKY: [number, number, number, number][] = [
  [-90, 17, 22, 52], [-18, 27, 35, 80], [-10, 70, 58, 122], [-4, 140, 70, 104],
  [0, 168, 78, 52], [5, 128, 94, 94], [14, 50, 108, 154], [40, 38, 104, 164], [90, 28, 92, 154],
]

/** Used by the sun chart, and by the Sun theme for the whole page. */
export function skyColour(altitude: number) {
  const i = Math.max(1, SKY.findIndex((s) => s[0] >= altitude))
  const a = SKY[i - 1]!
  const b = SKY[i]!
  const t = (altitude - a[0]) / (b[0] - a[0])
  const mix = (k: 1 | 2 | 3) => Math.round(a[k] + (b[k] - a[k]) * t)
  return `rgb(${mix(1)} ${mix(2)} ${mix(3)})`
}
