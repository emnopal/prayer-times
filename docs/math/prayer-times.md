# Prayer times

Code: `src/lib/prayer.ts`, `src/lib/methods.ts`

Read [The sun](sun.md) first. It explains how the app finds the time when the sun is at a given altitude.

## The six times

| Time | When it starts |
| --- | --- |
| Fajr | Before noon, when the sun is at $-(\text{Fajr angle})$ |
| Sunrise | Before noon, when the sun is at $a_0$ |
| Dhuhr | One minute after solar noon |
| Asr | After noon, when the shadow is long enough |
| Maghrib | At sunset, when the sun is at $a_0$, or at the Maghrib angle of the method |
| Isha | After noon, when the sun is at $-(\text{Isha angle})$, or a fixed number of minutes after Maghrib |

On Friday, the app shows Dhuhr with the name Jummah. The calculation is the same.

## Asr

At noon, an object with a height of 1 has a shadow with this length:

```math
s = \tan|\varphi - \delta|
```

Asr starts when the shadow is $s + k$:

- $k = 1$ for the Shafi'i, Maliki, Hanbali and Ja'fari madhabs.
- $k = 2$ for the Hanafi madhab.

The altitude of the sun at that time is:

```math
a_\text{Asr} = \arctan\frac{1}{k + \tan|\varphi - \delta|}
```

If the sun does not reach this altitude after noon, Asr starts at the same time as Dhuhr. This occurs only near the polar
circles in winter.

## Maghrib for the Ja'fari madhab

The app also uses this rule for the two Shia methods. Maghrib starts when the redness in the eastern sky goes away. The app uses the Maghrib angle of the method. If the method
does not have one, the app uses 4°.

## The methods

Each authority sets its own angles. Margins are minutes that the authority adds to the calculated time. The method for
each country is in `src/lib/methods.ts`.

| Method | Fajr | Isha | Maghrib | Margins in minutes |
| --- | --- | --- | --- | --- |
| Kemenag, Indonesia | 20° | 18° | Sunset | Fajr +2, Sunrise -2, Dhuhr +2, Asr +2, Maghrib +2, Isha +2 |
| JAKIM, Malaysia | 18° | 18° | Sunset | None |
| MUIS, Singapore | 20° | 18° | Sunset | None |
| Umm al-Qura, Saudi Arabia | 18.5° | 90 min (Ramadan: 120 min) | Sunset | None |
| General Authority of Survey, Egypt | 19.5° | 17.5° | Sunset | None |
| Diyanet, Türkiye | 18° | 17° | Sunset | Sunrise -7, Dhuhr +5, Asr +4, Maghrib +7 |
| Dubai, UAE | 18.2° | 18.2° | Sunset | Sunrise -3, Dhuhr +3, Asr +3, Maghrib +3 |
| Ministry of Awqaf, Kuwait | 18° | 17.5° | Sunset | None |
| Qatar | 18° | 90 min | Sunset | None |
| Gulf region | 19.5° | 90 min | Sunset | None |
| Ministry of Awqaf, Jordan | 18° | 18° | Sunset | Maghrib +5 |
| Ministry of Religious Affairs, Tunisia | 18° | 18° | Sunset | None |
| Ministry of Religious Affairs, Algeria | 18° | 17° | Sunset | None |
| Ministry of Habous, Morocco | 19° | 17° | Sunset | None |
| Muslim World League | 18° | 17° | Sunset | None |
| Muhammadiyah, Indonesia | 18° | 18° | Sunset | Fajr +2, Sunrise -2, Dhuhr +2, Asr +2, Maghrib +2, Isha +2 |
| University of Islamic Sciences, Karachi | 18° | 18° | Sunset | None |
| Islamic Society of North America | 15° | 15° | Sunset | None |
| Moonsighting Committee Worldwide | 18° | 18° | Sunset | Dhuhr +4, Maghrib +3 |
| Musulmans de France (UOIF) | 12° | 12° | Sunset | None |
| Islamic Community of Lisbon | 18° | 77 min | Sunset | Maghrib +3, Isha +3 |
| Spiritual Administration of Muslims of Russia | 16° | 15° | Sunset | None |
| Leva Institute, Qum | 16° | 14° | 4° | None |
| Institute of Geophysics, Tehran | 17.7° | 14° | 4.5° | None |

- The Diyanet margins already include elevation. For this method the app does not add elevation again.
- The Muhammadiyah margins are an assumption. They are the same as the Kemenag margins.

## Short nights

Far from the equator, the summer night can be too short for the Fajr angle or the Isha angle. The app sets a limit on the
time between Fajr and sunrise, and between sunset and Isha:

```math
\text{limit} = \text{night} \times p, \qquad \text{night} = 24\,\text{h} - (t_\text{sunset} - t_\text{sunrise})
```

| Setting | $p$ |
| --- | --- |
| Share of the night, by angle | $\text{angle} / 60$ |
| One seventh of the night | $1/7$ |
| Middle of the night | $1/2$ |

```math
\text{Fajr} = \max(t_\text{angle},\ t_\text{sunrise} - \text{limit})
```

```math
\text{Isha} = \min(t_\text{angle},\ t_\text{sunset} + \text{limit})
```

If the sun does not reach the angle, the limit gives the time. The limit has no effect when Isha is a number of minutes
after Maghrib. Isha is never before Maghrib.

## The Moonsighting Committee limit

This method has its own limit, in minutes. It depends on the latitude and the season. Four values come first:

```math
v(c) = 75 + \frac{c}{55}\,|\varphi|
```

| Value | $c$ for Fajr | $c$ for Isha |
| --- | --- | --- |
| $A$ | 28.65 | 25.6 |
| $B$ | 19.44 | 2.05 |
| $C$ | 32.74 | -9.21 |
| $D$ | 48.1 | 6.14 |

Then the app finds the number of days from the winter solstice. Let $n$ be the day of the year:

- North of the equator: $(n + 10) \bmod 365$
- South of the equator: $(n - 172) \bmod 365$

The limit goes in a straight line between these points:

| Day | 0 | 91 | 137 | 183 | 229 | 275 | 366 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Limit | $A$ | $B$ | $C$ | $D$ | $C$ | $B$ | $A$ |

At latitude 55° or more, the app compares this limit with one seventh of the night and uses the smaller one.

## Days without a sunrise or a sunset

Near the poles, the sun does not rise or does not set on some days. For these days, the app uses latitude 48.5° north or
south, with the same longitude. The screen tells you that the times are an estimate.

## Margins, corrections and rounding

```math
\text{time} = \mathrm{round}\left(t + \text{margin of the method} + \text{your correction}\right)
```

The app rounds to the nearest minute. After this step, Asr is never before Dhuhr, and Isha is never before Maghrib.

## Other times

| Time | Formula |
| --- | --- |
| Imsak | Fajr - 10 minutes |
| Middle of the night | $t_n + N / 2$ |
| Start of the last third | $t_n + 2N / 3$ |

- $t_n$ is the start of the night. It is Maghrib. For the Ja'fari madhab and the Shia methods, it is sunset.
- $N$ is the time from $t_n$ to the next Fajr. The app uses the Fajr time of today plus 24 hours. In most places, the
  Fajr time changes by only a small number of minutes from one day to the next.

## Example: Jakarta, 24 December 2026

The latitude is -6.2146°, the longitude is 106.8451°, the elevation is 16 m, and the time zone is UTC+7. The method is
Kemenag and the madhab is Shafi'i.

**Noon.** At noon, $\delta = -23.416°$ and $E = 0.583$ minutes. The minutes after 00:00 are:

```math
720 - 4 \times 106.8451 + 7 \times 60 - 0.583 = 712.04 \quad\Rightarrow\quad 11{:}52{:}02
```

**The other times.** Each row uses $\delta$ and $E$ for its own moment:

| Time | Altitude | $\cos H$ | $H$ | Calculated |
| --- | --- | --- | --- | --- |
| Fajr | -20° | -0.4221 | 114.968° | 04:12:00 |
| Sunrise | -0.972° | -0.0658 | 93.771° | 05:36:50 |
| Asr | 37.366° | 0.6181 | 51.821° | 15:19:23 |
| Sunset | -0.972° | -0.0657 | 93.769° | 18:07:15 |
| Isha | -18° | -0.3859 | 112.698° | 19:22:59 |

**The result.** Add the margins and round. For Dhuhr, also add one minute:

| Fajr | Sunrise | Dhuhr | Asr | Maghrib | Isha |
| --- | --- | --- | --- | --- | --- |
| 04:14 | 05:35 | 11:55 | 15:21 | 18:09 | 19:25 |
