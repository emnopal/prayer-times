# Drawings

Code: `src/components/`

The drawings use real positions from [The sun](sun.md) and [The moon](moon.md).

## Sun chart

The chart shows the altitude of the sun for one local day. The app calculates the altitude at 145 moments, with equal
time between them, and connects them with lines.

Let $w$ be the width of the chart. Its height is 220 pixels:

```math
x = \frac{t - t_\text{start}}{t_\text{end} - t_\text{start}}\,w, \qquad
y = \frac{a_\text{top} - a}{a_\text{top} - a_\text{bottom}} \times 220
```

- $a_\text{top}$ is the highest altitude of the day plus 24°. The app uses 12° if the highest altitude is less than 12°.
- $a_\text{bottom}$ is the lowest altitude of the day minus 8°. The app uses -24° if the lowest altitude is more than -24°.

**Sky colour.** The code has a list of altitudes with a colour for each one. Between two altitudes $a_1$ and $a_2$, the
app mixes the two colours in a straight line. It does this for red, green and blue:

```math
c = c_1 + (c_2 - c_1)\,\frac{a - a_1}{a_2 - a_1}
```

The list is in `src/lib/sky.ts`. The Sun theme uses the same formula with the altitude of the sun at this moment. It makes
the result darker, so that you can read the text. `src/styles.css` has the quantity of black for each part of the page.

## Sky dial

The circle is the sky. The edge is the horizon and the centre is directly above you. North is at the top. For an
altitude $a$ and a direction $A$, the distance from the centre is:

```math
r = 34\left(1 - \frac{a}{90}\right)
```

```math
x = r\cos(A - 90°), \qquad y = r\sin(A - 90°)
```

If the sun or the moon is below the horizon, the dot is on the edge and it is empty.

## Moon

The edge of the lit part is half of an ellipse. The disc has a radius of 10. The width of the half ellipse is:

```math
10\,|\cos\psi|
```

If $\cos\psi$ is positive, the moon is a crescent. If it is negative, more than half of the disc is lit. North of the
equator, a growing moon has its light on the right side. South of the equator, the app turns the drawing around.

## Compass

The qibla compass uses the same formulas for $x$ and $y$ as the sky dial, with the radius of the compass for $r$. North is
at the top. The needle turns by the qibla angle $q$.
