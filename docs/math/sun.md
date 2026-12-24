# The sun

Code: `src/lib/prayer.ts`, `src/lib/season.ts`

The formulas come from Meeus, *Astronomical Algorithms*. The NOAA Solar Calculator uses the same formulas.
[Time](time.md) explains $T$.

## Position of the sun

**1. Mean longitude and mean anomaly.** These are the positions if the orbit of the Earth is a circle:

```math
L = (280.46646 + 36000.76983\,T + 0.0003032\,T^2) \bmod 360
```

```math
M = 357.52911 + 35999.05029\,T - 0.0001537\,T^2
```

**2. Eccentricity.** This is how much the orbit is different from a circle:

```math
e = 0.016708634 - 0.000042037\,T - 0.0000001267\,T^2
```

**3. Equation of the centre.** This corrects the mean longitude for the real orbit:

```math
\begin{aligned}
C ={} & (1.914602 - 0.004817\,T - 0.000014\,T^2)\sin M \\
      & + (0.019993 - 0.000101\,T)\sin 2M + 0.000289\sin 3M
\end{aligned}
```

**4. Apparent longitude.** This includes two small effects, aberration and nutation:

```math
\Omega = 125.04 - 1934.136\,T
```

```math
\lambda = L + C - 0.00569 - 0.00478\sin\Omega
```

**5. Tilt of the axis of the Earth:**

```math
\varepsilon = 23.4392911 - 0.0130042\,T - 0.00000016\,T^2 + 0.000000504\,T^3 + 0.00256\cos\Omega
```

**6. Declination.** The sun is directly above this latitude:

```math
\delta = \arcsin(\sin\varepsilon \, \sin\lambda)
```

**7. Equation of time, in minutes.** Let $y = \tan^2(\varepsilon / 2)$:

```math
\begin{aligned}
E = 4 \cdot \frac{180}{\pi}\Big( & y\sin 2L - 2e\sin M + 4ey\sin M\cos 2L \\
  & - \tfrac{1}{2}y^2\sin 4L - \tfrac{5}{4}e^2\sin 2M \Big)
\end{aligned}
```

## Hour angle

The Earth turns 15° each hour. This is 1° in 4 minutes. Let $m$ be the minutes after 00:00 UTC:

```math
H = \left(\frac{m + E}{4} + L_g\right) \bmod 360 - 180
```

At solar noon, $H = 0$. In the morning, $H$ is negative. In the afternoon, $H$ is positive.

## Altitude and direction

The altitude is the angle above the horizon:

```math
a = \arcsin(\sin\varphi\sin\delta + \cos\varphi\cos\delta\cos H)
```

The azimuth is the compass direction. It starts at true north and goes clockwise:

```math
A = \left(\mathrm{atan2}(\sin H,\ \cos H\sin\varphi - \tan\delta\cos\varphi) + 180\right) \bmod 360
```

These values do not include the refraction of the air. "Climbing" on the screen means that the altitude one minute
later is larger.

## The place below the sun

The sun is directly above one point on the Earth. The latitude of this point is $\delta$. Its longitude is $-H_0$, where
$H_0$ is the hour angle at longitude 0°.

## Solar noon

At solar noon the hour angle is zero. The app starts at 12:00 local clock time and makes this correction three times:

```math
t \leftarrow t - \frac{H(t)}{15} \text{ hours}
```

## The time when the sun is at a given altitude

This is the most important formula in the app. Sunrise, sunset, Fajr, Asr and Isha all use it. For an altitude $a$:

```math
\cos H = \frac{\sin a - \sin\varphi\sin\delta}{\cos\varphi\cos\delta}
```

- Before noon, use $-H$. After noon, use $+H$.
- If $\cos H$ is less than -1 or more than 1, the sun does not reach this altitude on that day.

The declination and the equation of time change slowly during the day. Thus the app calculates them again at the time that
it found. It does this five times.

## Sunrise and sunset

At sunrise and sunset, the centre of the sun is below the horizon:

```math
a_0 = -(0.833 + 0.0347\sqrt{h})
```

- 0.833° is 34 arcminutes of refraction plus 16 arcminutes for the radius of the sun.
- $0.0347\sqrt{h}$ is how much lower the horizon is when you look from a height of $h$ metres.

| Elevation | $a_0$ |
| --- | --- |
| 0 m | -0.833° |
| 16 m | -0.972° |
| 3782 m | -2.967° |

The second part is correct only if the land around you is lower. For this reason you can set it to off in Settings. An
elevation below sea level counts as 0 m.

## Daylight

```math
\text{daylight} = t_\text{sunset} - t_\text{sunrise}
```

This uses the real sunrise and sunset, without the margins of a method. If the sun does not rise or does not set, the
app looks at the altitude at noon. If the noon altitude is more than $a_0$, the daylight is 24 hours. If not, it is 0.

## Seasons

**Four seasons.** The longitude $\lambda$ of the sun at the end of the day gives the season:

| $\lambda$ | North of the equator | South of the equator |
| --- | --- | --- |
| 0° to 90° | Spring | Autumn |
| 90° to 180° | Summer | Winter |
| 180° to 270° | Autumn | Spring |
| 270° to 360° | Winter | Summer |

**Rainy and dry seasons.** The app uses these between latitudes 23.44° south and 23.44° north. It does not use them in
dry countries such as Saudi Arabia. This is a general pattern, not a measurement:

| Place | May to October | November to April |
| --- | --- | --- |
| Indonesia | Dry | Rainy |
| Less than 5° from the equator | No main season | No main season |
| Other places north of the equator | Rainy | Dry |
| Other places south of the equator | Dry | Rainy |
