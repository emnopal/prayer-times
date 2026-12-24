# Calendars

Code: `src/lib/calendars.ts`

Each calendar changes its dates to a Julian Day Number (JDN) and back. [Time](time.md) explains the JDN. To change a date
from one calendar to another, the app goes through the JDN. The brackets $\lfloor x \rfloor$ mean "round down".

## Gregorian

**From a date to a JDN.** The year starts in March, so that the leap day is the last day. Let $a = 1$ for January and
February, and $a = 0$ for the other months:

```math
y = \text{year} + 4800 - a, \qquad m = \text{month} + 12a - 3
```

```math
\text{JDN} = \text{day} + \left\lfloor\frac{153m + 2}{5}\right\rfloor + 365y
+ \left\lfloor\frac{y}{4}\right\rfloor - \left\lfloor\frac{y}{100}\right\rfloor + \left\lfloor\frac{y}{400}\right\rfloor - 32045
```

**From a JDN to a date.** The app does the same steps in the opposite sequence. 400 years have 146097 days. 4 years have
1461 days. 5 months from March have 153 days.

```math
n = \text{JDN} + 32044, \quad b = \left\lfloor\frac{4n + 3}{146097}\right\rfloor, \quad
c = n - \left\lfloor\frac{146097b}{4}\right\rfloor
```

```math
d = \left\lfloor\frac{4c + 3}{1461}\right\rfloor, \quad e = c - \left\lfloor\frac{1461d}{4}\right\rfloor, \quad
m = \left\lfloor\frac{5e + 2}{153}\right\rfloor
```

```math
\text{day} = e - \left\lfloor\frac{153m + 2}{5}\right\rfloor + 1, \quad
\text{month} = m + 3 - 12\left\lfloor\frac{m}{10}\right\rfloor, \quad
\text{year} = 100b + d - 4800 + \left\lfloor\frac{m}{10}\right\rfloor
```

The app also uses the Gregorian rules for dates before the year 1582.

## Hijri, tabular

This calendar uses a fixed rule. In each 30 years, 11 years are leap years. A usual year has 354 days and a leap year has
355 days. The first day, 1 Muharram of the year 1, is JDN 1948440:

```math
\text{JDN} = \text{day} + \lceil 29.5(\text{month} - 1)\rceil + 354(\text{year} - 1)
+ \left\lfloor\frac{3 + 11\,\text{year}}{30}\right\rfloor + 1948440 - 1
```

The brackets $\lceil x \rceil$ mean "round up". For the opposite direction, 30 years have 10631 days:

```math
\text{year} = \left\lfloor\frac{30(\text{JDN} - 1948440) + 10646}{10631}\right\rfloor
```

```math
\text{month} = \min\left(12,\ \left\lceil\frac{\text{JDN} - \text{JDN}_\text{1 Muharram} - 29}{29.5}\right\rceil + 1\right)
```

## Hijri, Umm al-Qura

Saudi Arabia publishes the length of each month. No formula gives these lengths. The browser contains the table, and the
app reads it for the years 1300 to 1600 AH. For other years, the app uses the tabular calendar.

The browser changes a day to a Hijri date. For the opposite direction, the app does these steps:

1. Use the tabular calendar to make a first guess.
2. Ask the browser which Hijri date the guess gives.
3. Add the difference in days. For the difference in months, use 29.53 days for each month.
4. Do steps 2 and 3 again until the difference is zero. Do them a maximum of four times.

## Your Hijri settings

- **Shift the Hijri date:** the app adds your number of days to the JDN before it finds the Hijri date.
- **Start the new Hijri day at Maghrib:** after Maghrib, the app uses the Hijri date of the next JDN.

In the far north, Maghrib can be after midnight in summer. Thus after midnight, the app also examines the Maghrib of the
day before.

## Persian

The year starts at the March equinox. The first six months have 31 days. The next five months have 30 days. The last
month has 29 days, or 30 days in a leap year.

Most of the time, the leap years follow a cycle of 33 years with 8 leap years. In some years the cycle starts again. The
app has a table of these years from K. M. Borkowski. The table is correct for the years 1 to 3177.

**The first day of the year.** The table has the years $b_0, b_1, b_2, \dots$. Let $b_j$ be the last one that is
not after the year. The number of leap days $\ell$ starts at -14. For each full period before $b_j$, with length $p$, add:

```math
8\left\lfloor\frac{p}{33}\right\rfloor + \left\lfloor\frac{p \bmod 33}{4}\right\rfloor
```

For the current period, let $n = \text{year} - b_j$, and add:

```math
8\left\lfloor\frac{n}{33}\right\rfloor + \left\lfloor\frac{(n \bmod 33) + 3}{4}\right\rfloor
```

If the current period has a length $p$ with $p \bmod 33 = 4$, and $p - n = 4$, add 1 more.

Then compare this with the Gregorian leap days. Let $g = \text{year} + 621$:

```math
\ell_g = \left\lfloor\frac{g}{4}\right\rfloor
- \left\lfloor\frac{3\left(\lfloor g/100 \rfloor + 1\right)}{4}\right\rfloor - 150
```

The Persian year starts on this day of March in the Gregorian year $g$:

```math
20 + \ell - \ell_g
```

**The other days.** Let $k$ be the number of days after the first day of the year:

- If $k < 186$: the month is $\lfloor k / 31 \rfloor + 1$ and the day is $(k \bmod 31) + 1$.
- If not: the month is $\lfloor (k - 186) / 30 \rfloor + 7$ and the day is $((k - 186) \bmod 30) + 1$.

## Dates that you can open

The calendar page goes from 1 Muharram 1 AH (JDN 1948440) to 31 December 2999 (JDN 2816787).

## Example: 24 December 2026

| Calendar | Date |
| --- | --- |
| JDN | 2461399 |
| Gregorian | Thursday 24 December 2026 |
| Hijri, Umm al-Qura | 15 Rajab 1448 AH |
| Persian | 3 Dey 1405 SH |
