# Time

Code: `src/lib/timezone.ts`, `src/lib/calendars.ts`

## Unix time

The app keeps each moment as Unix time. This is the number of milliseconds from 1 January 1970, 00:00 UTC. The screen
shows it in seconds:

```math
\text{Unix time} = \left\lfloor \frac{\text{milliseconds}}{1000} \right\rfloor
```

## Julian Day Number

The app gives each day a number, the Julian Day Number (JDN). It is a count of days. It is not a date in the Julian
calendar. Each calendar changes its dates to a JDN and back.

- 1 January 1970 is JDN 2440588.
- 24 December 2026 is JDN 2461399.

The day of the week comes directly from the JDN. 0 is Sunday:

```math
\text{weekday} = (\text{JDN} + 1) \bmod 7
```

## Centuries from the year 2000

The formulas for the sun and the moon use the time $T$, in centuries:

```math
T = \frac{\dfrac{\text{milliseconds}}{86\,400\,000} + 2440587.5 - 2451545}{36525}
```

The formulas in the book use dynamical time. The app uses UTC. In this century the difference is approximately one
minute. The sun moves less than 0.001° in this time.

## Time zones

The browser contains the time zone database. It gives the local date and time for a moment. The app also needs the
opposite: the moment when a local clock shows a given time. To find it, the app does these steps:

1. Use the necessary local time as if it is UTC. This is the first guess.
2. Ask the browser which local time the guess gives.
3. Add the difference between the necessary time and that local time to the guess.
4. Do steps 2 and 3 again until the difference is zero. Do them a maximum of three times.

This is also correct on days when the clocks change. Such a day has 23 or 25 hours.

The offset from UTC is the local time minus the UTC time, in minutes. The app shows it as `UTC+7` or `UTC+5:30`.

## Rounding

- Prayer times: to the nearest minute.
- Durations: to the nearest minute, for example `12 h 30 min`.
- Countdown: up to the next full second. Thus it shows zero only when the time comes.
