# Qibla

Code: `src/lib/qibla.ts`

The app uses these coordinates for the Kaaba: $\varphi_K = 21.4225°$, $L_K = 39.8262°$. The calculation uses a sphere for
the shape of the Earth.

## Direction

The qibla is the start of the shortest path to the Kaaba. Let $\Delta = L_K - L_g$:

```math
q = \mathrm{atan2}(\sin\Delta,\ \cos\varphi\tan\varphi_K - \sin\varphi\cos\Delta) \bmod 360
```

The result starts at true north and goes clockwise. A magnetic compass points to magnetic north, which is different.

The name of the direction, for example "north-west", is the nearest of eight directions. Each one covers 45°.

## Distance

This is the haversine formula. The radius of the Earth is $R = 6371.0088$ km:

```math
u = \sin^2\frac{\varphi_K - \varphi}{2} + \cos\varphi\cos\varphi_K\sin^2\frac{\Delta}{2}
```

```math
\text{distance} = 2R\arcsin\sqrt{u}
```

The app uses the same formula to find the city that is nearest to your own coordinates. If the distance to the Kaaba is
less than 0.5 km, the app does not show a direction.

## How to use the sun

Two times each day can help you:

- The sun is in the direction $q$. Then the sun shows the qibla.
- The sun is in the direction $q + 180°$. Then your shadow points to the qibla.

To find these times, the app does these steps for each minute of the day:

1. Calculate the difference between the direction of the sun and the target, from -180° to 180°.
2. Calculate the same difference one minute later.
3. If the sign changes, the sun goes through the target in that minute.
4. Find the exact moment with a straight line between the two values:

```math
t = t_1 + 1\,\text{min} \times \frac{|d_1|}{|d_1 - d_2|}
```

The app ignores a time in these conditions:

- The altitude of the sun is 80° or more. The direction changes too quickly there.
- The altitude of the sun is 3° or less. The shadow is not clear.

## Example: Jakarta

The latitude is -6.2146° and the longitude is 106.8451°. Thus $\Delta = -67.0189°$.

```math
\sin\Delta = -0.92063, \qquad \cos\varphi\tan\varphi_K - \sin\varphi\cos\Delta = 0.43231
```

```math
q = \mathrm{atan2}(-0.92063,\ 0.43231) \bmod 360 = 295.15°
```

The distance is 7920 km.
