# The moon

Code: `src/lib/moon.ts`

The formulas come from Meeus, *Astronomical Algorithms*, chapter 47. The book has many small terms. The app uses only the
largest terms: 16 for the longitude and 10 for the latitude. [Time](time.md) explains $T$.

## Four angles

| Angle | Formula |
| --- | --- |
| $D$: from the sun to the moon (mean) | $297.8501921 + 445267.1114034 T$ |
| $M$: mean anomaly of the sun | $357.5291092 + 35999.0502909 T$ |
| $M'$: mean anomaly of the moon | $134.9633964 + 477198.8675055 T$ |
| $F$: from the point where the orbit crosses the path of the sun | $93.272095 + 483202.0175233 T$ |

## Longitude and latitude

Each term is a number multiplied by the sine of a sum of the four angles:

```math
\Sigma = \sum_i k_i \sin(d_i D + m_i M + m'_i M' + f_i F)
```

```math
\lambda_m = \left(218.3164477 + 481267.88123421\,T + \Sigma_\text{longitude}\right) \bmod 360
```

```math
\beta = \Sigma_\text{latitude}
```

The largest terms are:

```math
\Sigma_\text{longitude} = 6.288774\sin M' + 1.274027\sin(2D - M') + 0.658314\sin 2D + \dots
```

```math
\Sigma_\text{latitude} = 5.128122\sin F + 0.280602\sin(M' + F) + 0.277693\sin(M' - F) + \dots
```

All the terms are in the tables `LONGITUDE` and `LATITUDE` in the code.

## The place below the moon

First, change the longitude and the latitude to declination and right ascension, with
$\varepsilon = 23.4392911 - 0.0130042 T$:

```math
\delta = \arcsin(\sin\beta\cos\varepsilon + \cos\beta\sin\varepsilon\sin\lambda_m)
```

```math
\alpha = \mathrm{atan2}(\sin\lambda_m\cos\varepsilon - \tan\beta\sin\varepsilon,\ \cos\lambda_m)
```

Then find how far the Earth has turned. Let $d$ be the number of days from 1 January 2000, 12:00 UTC:

```math
\theta = 280.46061837 + 360.98564736629\,d
```

The moon is directly above latitude $\delta$ and longitude $\alpha - \theta$.

## Altitude and direction

The hour angle is $H = L_g - (\alpha - \theta)$. The formulas for the altitude and the direction are the same as for
[the sun](sun.md#altitude-and-direction).

The moon is near the Earth. Thus it looks lower from the surface than from the centre of the Earth. The parallax $\pi_m$
corrects this:

```math
\begin{aligned}
\pi_m ={} & 0.950724 + 0.051818\cos M' + 0.009531\cos(2D - M') \\
          & + 0.007843\cos 2D + 0.002824\cos 2M'
\end{aligned}
```

```math
a_\text{seen} = a - \pi_m\cos a
```

## Phase

The elongation is the angle from the sun to the moon:

```math
\psi = (\lambda_m - \lambda_\text{sun}) \bmod 360
```

| $\psi$ | Phase |
| --- | --- |
| 0° | New moon |
| 0° to 90° | Waxing crescent |
| 90° | First quarter (half moon) |
| 90° to 180° | Waxing gibbous |
| 180° | Full moon |
| 180° to 270° | Waning gibbous |
| 270° | Last quarter (half moon) |
| 270° to 360° | Waning crescent |

The app calculates $\psi$ at the start and at the end of each local day. If $\psi$ goes through 0°, 90°, 180° or 270°
on that day, the day gets the name of that phase. If not, the day gets the name of the part between.

## The lit part

```math
k = \frac{1 - \cos\psi}{2}
```

$k$ is 0 at new moon, 0.5 at a half moon and 1 at full moon.

## The next new moon or full moon

On average, $\psi$ grows by 12.190749° each day. The app uses this to find the time when $\psi$ is equal to a target:

1. Make a first guess: $t = \text{now} + \dfrac{(\text{target} - \psi) \bmod 360}{12.190749}$ days.
2. Calculate $\psi$ at $t$.
3. Correct the time: $t \leftarrow t + \dfrac{\text{target} - \psi}{12.190749}$ days. The difference is from -180° to 180°.
4. Do steps 2 and 3 six times.

## Example: 24 December 2026, 03:00 UTC

| Value | Result |
| --- | --- |
| Longitude of the moon | 93.153° |
| Longitude of the sun | 272.299° |
| Elongation | 180.853° |
| Lit part | 99.99% |

The elongation is a little more than 180°. Thus the full moon was a short time before.
