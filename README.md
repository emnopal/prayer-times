# Prayer times

This app shows the Islamic prayer times for 31,849 cities. You can also enter your own coordinates.

The app does all calculations in your browser. It does not have a backend. It does not call an API.

## What the app shows

- **Prayer times:** the times for today, the time to the next prayer, and the positions of the sun and the moon.
- **Calendar:** the Gregorian, Hijri and Persian dates, with the prayer times for each day. The timetable
  shows a full month.
- **Qibla:** the direction and the distance to the Kaaba.
- **Methods:** the times for today from 24 calculation methods.

## Start the app

[Bun](https://bun.sh) is necessary for the tests and for the city data script. You can use `npm` for the other commands.

1. Install the packages:

   ```sh
   bun install
   ```

2. Start the app:

   ```sh
   bun run dev
   ```

3. Open http://localhost:5173 in your browser.

## Other commands

| Command | Result |
| --- | --- |
| `bun run check` | Does all the checks and all the tests. |
| `bun test` | Does the unit tests and the integration tests. |
| `bun run test:e2e` | Makes the app and does the end-to-end tests in Chrome. Chrome must be installed. |
| `bun run audit` | Finds packages with high or critical security problems. An internet connection is necessary. |
| `bun run lint` | Finds usual mistakes in the code. |
| `bun run typecheck` | Finds type errors in the code. |
| `bun run build` | Makes the static files in `dist/`. |
| `bun run preview` | Lets you see the files from `dist/` in your browser. |
| `bun run build:cities <folder>` | Makes a new city list. |

## Automatic checks

- **Before each commit:** a Git hook does the lint check, the type check, the build, the unit tests and the integration
  tests. If a check fails, Git does not make the commit.
- **Before each push:** a second Git hook does the end-to-end tests. If a test fails, Git does not push.
- **On GitHub:** the CI workflow first looks for packages with known security problems. If a problem is high or critical,
  the workflow stops. Then it does all the checks above again. It starts for each pull request and for each push to `main`.
- **Each week:** Dependabot opens pull requests to update the packages.

The command `bun install` sets up the hooks.

If you change the code, obey the rules in [AGENTS.md](AGENTS.md). They are for people and for AI agents.

## Change the language

1. Open **Settings**.
2. Select a language in **Language**.

The app has English, Indonesian, Malay, Arabic, Persian and Turkish. English is the default. Arabic and Persian go from
right to left and have their own digits. The names of cities and regions are always in Latin letters, because the city
list does not contain other names. You can search for a country in the language of the app or in English.

All the text is in one file for each language. To correct a translation or to add a language, read
[Translations](src/locales/README.md). It is not necessary to know how to program.

## Use your current location

1. Open **Change location**. On a phone, this is the button with the pin.
2. Select **Use my current location**.
3. Let the browser use your location.

The browser finds the location, not the app. The browser can use an online service of its maker to do this. The app saves
the location only on your device. The location does not change when you travel. Do these steps again at the new place.

The browser gives a location only if the page address starts with `https://` or is `localhost`. The location replaces
the coordinates that you entered before. The app gets the elevation, the time zone and the usual method from the nearest
city in the list. You can change the elevation and the time zone in **Enter coordinates**.

## Change the settings

Open **Settings** (on a phone, the button with the sliders) to change the language, the madhab, the calculation method, the dates, the theme or the clock.

If the times are different from the times of your mosque, do these steps:

1. Open **Settings**.
2. Select the madhab and the calculation method that your mosque uses.
3. If the times are still different, open **Times differ from your mosque?**.
4. Enter the number of minutes to add to each prayer time.

The bottom of the window shows the new times immediately.

These are the themes:

- **Device** uses the light theme or the dark theme of your device.
- **Sun** follows the sun at your location. The page has the colour of the sky from the sun chart: blue in the day, red
  at sunrise and sunset, and dark blue at night. The colour changes while the app is open.
- **Light**, **Dark** and **AMOLED** do not change. AMOLED has a black background.

The large panel on the **Prayer times** page and on the **Qibla** page has the colour of the sky at your location now. It
is the same in all themes. The part below the line of the horizon is darker.

## Export a timetable

1. Open **Calendar** and select **Timetable**.
2. Select the calendar, the month and the year.
3. Select **Export CSV**.

The browser saves a CSV file. You can open it in Excel, Google Sheets or LibreOffice. The file uses your location, your
language and your settings. The digits are always Latin, because a spreadsheet cannot calculate with other digits.

## How the app calculates

This is a summary. For all the formulas, with examples and sources, read [The math in this app](docs/math/README.md).

### Methods and madhabs

The method sets the sun angles for Fajr and Isha. The madhab sets the time for Asr. Asr is later for the Hanafi madhab.

The Ja'fari madhab has a later Maghrib. For this madhab, the app calculates the middle of the night from sunset to Fajr.

The app uses an 18° Fajr angle for Muhammadiyah. The source is Munas Tarjih XXXI (2020). The app also uses a margin of
2 minutes. This margin is an assumption. It is the same as the Kemenag margin.

### Jummah

The app uses the name Jummah for Friday. On this day, the app also uses the name Jummah for the Dhuhr prayer. The time
is the usual Dhuhr time. Your mosque can start the prayer later. The timetable
shows all the days of a month in one column, thus this column always has the name Dhuhr.

### Elevation

At a high elevation, the sun rises earlier and sets later. The app uses this sun altitude, in degrees, for sunrise and
Maghrib:

`-(0.833 + 0.0347 × √elevation in metres)`

This formula is correct only if the land around the city is lower than the city. If the city is on a plateau or in a
valley, set **Allow for elevation** to off.

### Your own coordinates

The elevation is optional. If you do not enter an elevation, the app uses 1 m.

The app gets the time zone and the usual method from the nearest city in the list. You can change the time zone.

### Hijri calendar

The app uses the Umm al-Qura calendar for the years 1300 to 1600 AH. The browser contains the month lengths for these
years. For other years, the app uses the tabular calendar, which has a fixed rule.

In some countries, a moon sighting sets the start of the month. If your local date is different, use
**Shift the Hijri date** in Settings.

A new Hijri day starts at Maghrib. You can change this to midnight in Settings. Each day in the calendar shows the
Hijri date for the daytime.

### Persian calendar

This is the solar calendar of Iran. The app shows SH after the year. The year starts at the March equinox. The app
finds the leap years with the table by K. M. Borkowski.

### Seasons

The equinoxes and the solstices set the dates of spring, summer, autumn and winter.

In the tropics, the app shows a rainy season or a dry season. This is the usual pattern. It is not a weather forecast.
You can change the type of season in Settings.

### Places far from the equator

On some days, the sun does not rise or does not set. For these days, the app uses the times for latitude 48.5°. The app
shows a message when it does this.

## Where to find the code

| Part | File |
| --- | --- |
| Sun position and prayer times | `src/lib/prayer.ts` |
| Moon phases and moon position | `src/lib/moon.ts` |
| Seasons | `src/lib/season.ts` |
| Qibla direction and distance | `src/lib/qibla.ts` |
| Methods, madhabs and the usual method for each country | `src/lib/methods.ts` |
| Calendars | `src/lib/calendars.ts` |
| Time zones | `src/lib/timezone.ts` |
| City search | `src/lib/cities.ts` |
| City list, and other spellings of the names | `src/data/cities.json`, `src/data/spellings.json` |
| The city list and the calculations for the pages | `src/hooks.ts` |
| Settings | `src/settings.ts` |
| Text in each language | `src/locales/` |
| Language choice, numbers, dates and names | `src/text.tsx` |
| CSV export | `src/lib/csv.ts` |
| Sky colours for the sun chart and the Sun theme | `src/lib/sky.ts` |
| Colours and themes (Tailwind CSS and daisyUI) | `src/styles.css` |
| Shared controls | `src/components/ui.tsx` |
| Unit tests and integration tests | `tests/` |
| End-to-end tests | `e2e/` |

## Update the city data

1. Make a new folder.
2. Download these files from https://download.geonames.org/export/dump/ into the folder:
   - `cities15000.zip`
   - `countryInfo.txt`
   - `admin1CodesASCII.txt`
3. Extract `cities15000.zip` into the same folder.
4. Run this command. Replace `<folder>` with the path of your folder:

   ```sh
   bun run build:cities <folder>
   ```

The city data is from GeoNames. The license is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
