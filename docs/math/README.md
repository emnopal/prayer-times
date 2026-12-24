# The math in this app

These pages explain each calculation that the app does. The app does all of them in your browser.

| Page | What it explains | Code |
| --- | --- | --- |
| [Time](time.md) | Unix time, time zones, day numbers, rounding | `src/lib/timezone.ts` |
| [The sun](sun.md) | Position of the sun, noon, sunrise, daylight, seasons | `src/lib/prayer.ts`, `src/lib/season.ts` |
| [Prayer times](prayer-times.md) | The six times, the methods, the madhabs, a full example | `src/lib/prayer.ts`, `src/lib/methods.ts` |
| [The moon](moon.md) | Position, phase, lit part, next full moon | `src/lib/moon.ts` |
| [Qibla](qibla.md) | Direction, distance, and how to use the sun | `src/lib/qibla.ts` |
| [Calendars](calendars.md) | Gregorian, Hijri and Persian dates | `src/lib/calendars.ts` |
| [Drawings](drawings.md) | The sun chart, the sky dials, the moon and the compass | `src/components/` |

## Symbols

| Symbol | Meaning | Unit |
| --- | --- | --- |
| $\varphi$ | Latitude. North is positive. | degrees |
| $L_g$ | Longitude. East is positive. | degrees |
| $h$ | Elevation above sea level | metres |
| $\delta$ | Declination: how far the sun or the moon is north of the equator | degrees |
| $H$ | Hour angle: how far the sun or the moon is past the north-south line | degrees |
| $a$ | Altitude: the angle above the horizon. Below the horizon it is negative. | degrees |
| $E$ | Equation of time: the difference between sundial time and clock time | minutes |
| $T$ | Time from 1 January 2000, 12:00 UTC | centuries of 36525 days |

All angles in the formulas are in degrees. The code changes them to radians for the sine, cosine and tangent.

$x \bmod n$ is always from 0 to less than $n$, also when $x$ is negative.

## How accurate the results are

The tests in `tests/unit/lib.test.ts` compare the results with other sources:

| Result | Compared with | Permitted difference |
| --- | --- | --- |
| Prayer times | The `adhan` package, 13 cities, one year | 2 minutes, or 3 minutes above latitude 60° |
| Angle of the sun at each prayer | The definition of the prayer | 0.15° |
| Moon phases | Published times | 20 minutes |
| Position of the moon | Example 47.a in Meeus | 0.1° |
| Persian dates | The calendar in the browser engine, 1900 to 2100 | None |
| Tabular Hijri dates | The calendar in the browser engine, one day each week, 1900 to 2099 | None |

The first comparison does not include Fajr and Isha on nights when the sun almost does not reach the necessary angle.
It also does not include Asr above latitude 60°. The second comparison examines these cases.

The real sky can be different. Hills, buildings, air temperature and air pressure change the time when you see the sun
rise or set. The app does not know them.

## Sources

- Jean Meeus, *Astronomical Algorithms*, second edition. The formulas for the sun and the moon.
- NOAA Solar Calculator. The same formulas for the sun, and the equation of time.
- K. M. Borkowski, "The Persian calendar for 3000 years", 1996. The Persian leap years.
- The `adhan` package. The seasonal limits of the Moonsighting Committee Worldwide.
- praytimes.org, aladhan.com and the `adhan` package. A check of the angles for each method.
- Unicode ICU, which is in each browser. The Umm al-Qura month lengths and the time zones.
- GeoNames. The coordinates and the elevation of each city.
