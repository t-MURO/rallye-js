"""2000–04 WRC hatch details. Lamp shapes are traced in unfolded coordinates:
negative V on the bumper, positive V sweeping rearward onto the bonnet."""

from math import sqrt

from historic_mesh import (
    X,
    Y,
    Z,
    box,
    cylinder,
    disc,
    grid,
    lerp,
    line,
    ramp,
    sample,
    sheet,
    sides,
)
from historic_trim import (
    badge,
    bonnet_vent,
    bumper,
    edge,
    exhaust,
    fascia,
    grille_badge,
    inset,
    panel,
    registration,
    trim,
)
from mathutils import Vector as V


def lens(c, s, shape):
    def point(x, v, depth):
        u = s * x / c.waist
        z = c.nose + 0.016 * (1 - u * u)
        if v < 0:
            return fascia(c, s * x, z + v, True, depth) + Z * depth * max(0, 1 + v / 0.034)
        return c.bonnet(u, c.front_edge - v, depth) + Y * depth * max(0, 1 - v / 0.038)

    def patch(m, pairs, depth):
        # Follow the bend at the nose. A single flat chip across this
        # crease would cut through the body at the front of the bonnet.
        rows = []
        for x, a, b in pairs:
            lip = max(a, min(b, 0))
            samples = sample(a, lip, 4)[:-1] + sample(lip, b, 5)
            rows.append([point(x, v, depth) for v in samples])
        grid("Swept lens", m, rows, Y + Z)

    shape = [
        v
        for p, q in zip(shape, shape[1:])
        for v in (p, tuple(lerp(x, y, 0.5) for x, y in zip(p, q)))
    ] + [shape[-1]]
    patch(c.black, shape, 0.010)
    glass = [(x, a + 0.09 * (b - a), b - 0.085 * (b - a)) for x, a, b in shape]
    patch(c.gray, glass, 0.016)
    # Twin indented lamp bowls with a separate amber indicator segment.
    for index, (lo, hi) in enumerate(((0.042, 0.366), (0.39, 0.797), (0.821, 0.977))):
        x0 = shape[0][0]
        dx = shape[-1][0] - x0
        pairs = []
        for t in sample(lo, hi, 6):
            x = x0 + t * dx
            a = ramp([(u, v) for u, v, w in glass], x)
            b = ramp([(u, w) for u, v, w in glass], x)
            f = (t - lo) / (hi - lo)
            r = 0.34 * sqrt(max(0, 1 - (2 * f - 1) ** 2))
            pairs.append((x, lerp(a, b, 0.42 - r), lerp(a, b, 0.42 + r)))
        if index == 2:
            patch(c.yellow, pairs, 0.024)
            continue
        patch(c.chrome, pairs, 0.023)

        def aperture(x, a, b):
            r = (b - a) * 0.389
            center = (a + b) * 0.5
            return x, center - r, center + r

        bowls = [aperture(*section) for section in pairs]
        patch(c.reflector, bowls, 0.029)
        for x, a, b in bowls[2:5]:
            line("Lens prism", c.white, [point(x, v, 0.031) for v in sample(a, b, 6)], 0.0025, 4)
    for endpoint in (1, 2):
        line("Lamp gasket", c.black, [point(row[0], row[endpoint], 0.014) for row in shape], 0.006)


def stalks(c):
    for i in sides:
        a = c.canopy(0.26 * i, 0.225, 0.002)
        cylinder("Aerial base", c.black, a, a + Z * 0.047, 0.013, 8, 0.009)
        cylinder("Aerial whip", c.black, a, a + V((i * 0.018, -0.133, 0.352)), 0.004, 6, 0.001)
    for s in sides:
        x = 0.50 * s
        y = c.front_edge - 0.291
        a = c.bonnet(x / c.waist, y, 0.012)
        disc("Hood pin", c.chrome, a, 0.018, 0.012, Z, 10)
        line("Pin clip", c.black, [a + V((0.006 * i, i * 0.018, 0.008)) for i in sides], 0.0025, 4)


def scoop(c, m, w, l):
    y = c.hy - 0.203
    z = c.top
    rows = []
    for t, height in [(0, 0.058), (0.03, 0.066), (0.26, 0.066), (0.67, 0.042), (1, 0.005)]:
        row = []
        for u, v in [
            (-1, -0.068),
            (-0.97, 0.56),
            (-0.91, 0.91),
            (-0.74, 1),
            (0.74, 1),
            (0.91, 0.91),
            (0.97, 0.56),
            (1, -0.068),
        ]:
            row.append((u * w * 0.5 * (1 - 0.18 * t), y - t * l, z + (height * v if v > 0 else v)))
        rows.append(row)
    grid("Ram air roof duct", m, rows, Z)
    sheet("Intake mouth", c.black, rows[0], Y)
    for s in sides:
        box("Duct partition", c.gray, (s * w * 0.198, y, z + 0.014), (0.009, 0.008, 0.077))


def roof_wing(c, depth, lift, half, slope, m, plates=True):
    # The brackets sit against the glass, following the local liftgate angle.
    y = c.ay + 0.014
    z = c.az
    for s in sides:
        x = (c.roof - 0.066) * s
        base = c.backlight(x / c.roof, 0.736)
        bracket = [
            (x, base.y, base.z - 0.025),
            (x, y + 0.035, z - 0.033),
            (x, y + 0.038, z + lift),
            (x, y - depth * 0.612, z + lift + slope * 0.5),
        ]
        sheet("Hatch spoiler stay", m, bracket, depth=X * 0.04 * s)
        if plates:
            outline = [
                (half * s, y + 0.024, z + lift + 0.013),
                (half * s, y - depth * 0.959, z + lift + slope + 0.076),
                (half * s, y - depth * 1.047, z + lift + slope - 0.031),
                (half * s, y - depth * 0.605, z + lift - 0.087),
            ]
            sheet("Aero endplate", m, outline, depth=X * 0.018 * s)
    rows = []
    for t, h in [
        (0, 0),
        (0.066, 0.022),
        (0.32, 0.021),
        (0.805, 0.006),
        (1, 0.005),
        (1, -0.019),
        (0.354, -0.029),
        (0.05, -0.021),
        (0, 0),
    ]:
        rows.append(
            [
                (u * half, y - t * depth - 0.054 * u * u, z + lift + slope * t - 0.031 * u * u + h)
                for u in sample(-1, 1, 14)
            ]
        )
    grid("Rear aerofoil", m, rows, Z)
    line("Trailing edge", c.black, rows[4], 0.009, 6)


def modern(c):
    k = c.slug
    stalks(c)
    if k == "206":
        peugeot(c)
    elif k == "focus":
        focus(c)
    else:
        xsara(c)


def peugeot(c):
    scoop(c, c.paint, 0.441, 0.277)
    roof_wing(c, 0.307, 0.107, 0.657, 0.044, c.paint, False)
    bumper(c, True, 0.215, 0.059, c.paint, 0.192, 0.086)
    bumper(c, True, 0.484, 0.039, c.a, 0.161, 0.044)
    # The 206 has a smooth, open lower mouth, tiny upper slot and long,
    # narrow teardrop lamps which wrap onto the wings.
    mouth = [
        (-0.555, 0.426),
        (-0.427, 0.409),
        (-0.278, 0.399),
        (0, 0.393),
        (0.278, 0.399),
        (0.427, 0.409),
        (0.555, 0.426),
        (0.485, 0.333),
        (0.409, 0.299),
        (0.275, 0.276),
        (0, 0.271),
        (-0.275, 0.276),
        (-0.409, 0.299),
        (-0.485, 0.333),
    ]
    inset(c, mouth, True, 0.016, 0.009, c.gray)
    for z in [0.298, 0.331, 0.364]:
        trim(
            c,
            c.gray,
            -0.308 - (z - 0.298) * 1.594,
            0.308 + (z - 0.298) * 1.594,
            z,
            z + 0.003,
            True,
            0.022,
        )
    inset(
        c,
        [
            (-0.372, 0.644),
            (-0.224, 0.626),
            (0, 0.614),
            (0.224, 0.626),
            (0.372, 0.644),
            (0.315, 0.577),
            (0, 0.55),
            (-0.315, 0.577),
        ],
        True,
        0.009,
        0.006,
    )
    grille_badge(c, "206", 0.597, 0.712)
    for s in sides:
        lens(
            c,
            s,
            [
                (0.288, -0.082, -0.078),
                (0.348, -0.127, -0.044),
                (0.409, -0.149, 0.015),
                (0.532, -0.125, 0.114),
                (0.644, -0.057, 0.278),
                (0.708, 0.062, 0.357),
                (0.731, 0.259, 0.356),
            ],
        )
        bonnet_vent(c, 0.277 * s, 0.209, c.fore + 0.332, 0.203, 7)
        trim(c, c.black, 0.527 * s, 0.700 * s, 0.271, 0.313, True, 0.012)
        plate = [
            (0.391, 0.911),
            (0.629, 0.929),
            (0.738, 0.872),
            (0.733, 0.743),
            (0.666, 0.700),
            (0.522, 0.749),
            (0.448, 0.817),
        ]
        q = [(s * x, z) for x, z in plate]
        inset(c, q, False, 0.011, 0.008)
        panel(c, c.red, [(s * x, z) for x, z in plate], False, 0.017)
        panel(
            c,
            c.lens,
            [
                (s * x, z)
                for x, z in [
                    (0.436, 0.866),
                    (0.641, 0.883),
                    (0.708, 0.851),
                    (0.696, 0.812),
                    (0.488, 0.819),
                ]
            ],
            False,
            0.024,
        )
        trim(c, c.yellow, s * 0.634, s * 0.709, 0.772, 0.812, False, 0.025)
        edge(
            c,
            c.black,
            [(s * 0.374, 0.931), (s * 0.392, 0.789), (s * 0.446, 0.645), (s * 0.497, 0.538)],
            False,
            0.009,
            0.004,
        )
    bumper(c, False, 0.452, 0.151, c.paint, 0.188, 0.052)
    badge(c, "clarion", c.b, -0.427, 0.463, 0.249, 0.048, False, 0.059, 0.11)
    badge(c, "clarion", c.b, 0.427, 0.463, 0.249, 0.048, False, 0.059, 0.11)
    bumper(c, False, 0.274, 0.087, c.a, 0.183, 0.076)
    registration(c, "206 WRC", 0.632)
    badge(c, "PEUGEOT", c.black, -0.253, 0.793, 0.251, 0.037)
    badge(c, "206", c.black, 0.28, 0.795, 0.125, 0.043)
    exhaust(c, -0.489, 0.232, 0.057)


def focus(c):
    scoop(c, c.paint, 0.546, 0.309)
    roof_wing(c, 0.364, 0.088, 0.664, 0.016, c.a)
    bumper(c, True, 0.247, 0.111, c.a, 0.175, 0.064)
    bumper(c, True, 0.447, 0.053, c.paint, 0.154, 0.038)
    inset(c, [(-0.377, 0.712), (0.377, 0.712), (0.284, 0.567), (-0.284, 0.567)], True, 0.014, 0.013)
    grille_badge(c, "Ford", 0.656, 1.094)
    inset(c, [(-0.479, 0.428), (0.479, 0.428), (0.415, 0.281), (-0.415, 0.281)], True, 0.018, 0.012)
    for s in sides:
        lens(
            c,
            s,
            [
                (0.30, -0.126, -0.094),
                (0.363, -0.163, 0.006),
                (0.473, -0.155, 0.109),
                (0.602, -0.121, 0.254),
                (0.707, -0.075, 0.289),
                (0.748, 0.008, 0.231),
            ],
        )
        bonnet_vent(c, 0.359 * s, 0.168, c.fore + 0.365, 0.316, 6)
        inset(
            c,
            [
                (s * x, z)
                for x, z in [(0.505, 0.411), (0.705, 0.424), (0.697, 0.279), (0.493, 0.302)]
            ],
        )
        trim(c, c.yellow, 0.538 * s, 0.694 * s, 0.462, 0.493, True, 0.016)

        # Mk I Focus lights sit up the hatch pillars, not across the hatch.
        def point(u, t):
            return c.backlight(s * u, t) + V((s * 0.005, -0.018, 0.011))

        grid(
            "Hatch pillar lamp",
            c.red,
            [[point(0.725 + 0.164 * t, t), point(1, t)] for t in sample(0.03, 0.911, 12)],
            -Y + Z,
        )
        grid(
            "Indicator lens",
            c.yellow,
            [
                [point(0.77 + 0.079 * t, t) - Y * 0.004, point(0.984, t) - Y * 0.004]
                for t in (0.235, 0.341)
            ],
            -Y + Z,
        )
        line(
            "Hatch shoulder",
            c.black,
            [point(0.726 + 0.164 * t, t) for t in sample(0, 0.945, 12)],
            0.009,
            6,
        )
        edge(
            c,
            c.black,
            [(s * 0.528, 0.964), (s * 0.541, 0.863), (s * 0.488, 0.616), (s * 0.421, 0.551)],
            False,
            0.008,
            0.004,
        )
        trim(c, c.red, s * 0.541, s * 0.709, 0.373, 0.415, False, 0.021)
    bumper(c, False, 0.513, 0.121, c.paint, 0.192, 0.06)
    bumper(c, False, 0.281, 0.107, c.a, 0.248, 0.076)
    trim(c, c.black, -0.381, 0.381, 0.839, 0.879, False, 0.009)
    registration(c, "EK 02 WRC", 0.731, substrate=c.yellow)
    badge(c, "FOCUS", c.a, -0.351, 0.919, 0.241, 0.046)
    badge(c, "RS", c.a, 0.361, 0.915, 0.103, 0.057)
    badge(c, "Ford", c.a, 0.005, 0.914, 0.177, 0.052)
    for s in sides:
        badge(c, "PIRELLI", c.a, 0.463 * s, 0.497, 0.301, 0.061, False, 0.067, 0.11)
    exhaust(c, 0.455, 0.241, 0.048, 2)


def xsara(c):
    scoop(c, c.paint, 0.389, 0.262)
    roof_wing(c, 0.362, 0.137, 0.711, 0.069, c.a)
    bumper(c, True, 0.356, 0.282, c.a, 0.194, 0.035)
    bumper(c, True, 0.214, 0.049, c.black, 0.163, 0.077)
    grille = [
        (-0.419, 0.665),
        (0.419, 0.665),
        (0.342, 0.572),
        (0.23, 0.554),
        (-0.23, 0.554),
        (-0.342, 0.572),
    ]
    inset(c, grille, True, 0.011, 0.008)
    for z in (0.585, 0.621):
        edge(
            c,
            c.chrome,
            [(-0.137, z - 0.014), (0, z + 0.042), (0.137, z - 0.014)],
            True,
            0.026,
            0.013,
        )
    inset(c, [(-0.423, 0.411), (0.423, 0.411), (0.444, 0.254), (-0.444, 0.254)], True, 0.046, 0.008)
    for s in sides:
        lens(
            c,
            s,
            [
                (0.351, -0.071, -0.056),
                (0.421, -0.161, 0.057),
                (0.481, -0.190, 0.129),
                (0.573, -0.194, 0.153),
                (0.664, -0.127, 0.142),
                (0.717, -0.062, 0.083),
                (0.738, -0.012, 0.013),
            ],
        )
        bonnet_vent(c, 0.405 * s, 0.121, c.fore + 0.304, 0.264, 5)
        inset(
            c,
            [
                (s * x, z)
                for x, z in [(0.486, 0.401), (0.687, 0.393), (0.699, 0.288), (0.485, 0.273)]
            ],
            True,
            0.052,
            0.009,
            c.black,
        )
        edge(c, c.yellow, [(s * 0.432, 0.463), (s * 0.699, 0.462)], True, 0.061, 0.009)
        t = [
            (0.332, 0.913),
            (0.686, 0.917),
            (0.759, 0.843),
            (0.719, 0.726),
            (0.505, 0.694),
            (0.417, 0.775),
        ]
        panel(c, c.red, [(s * x, z) for x, z in t], False, 0.017)
        edge(c, c.black, [(s * x, z) for x, z in t + [t[0]]], False, 0.019, 0.008)
        panel(
            c,
            c.lens,
            [
                (s * x, z)
                for x, z in [(0.482, 0.819), (0.703, 0.854), (0.688, 0.797), (0.56, 0.764)]
            ],
            False,
            0.025,
        )
        trim(c, c.yellow, 0.627 * s, 0.699 * s, 0.848, 0.884, False, 0.026)
        edge(
            c,
            c.black,
            [(s * 0.337, 0.915), (s * 0.407, 0.713), (s * 0.364, 0.532)],
            False,
            0.009,
            0.003,
        )
    bumper(c, False, 0.381, 0.264, c.a, 0.234, 0.067)
    bumper(c, False, 0.234, 0.072, c.black, 0.232, 0.081)
    registration(c, "04 WRC 92", 0.655, substrate=c.yellow)
    for z in [0.81, 0.853]:
        edge(c, c.chrome, [(-0.095, z), (0, z + 0.045), (0.095, z)], False, 0.019, 0.010)
    badge(c, "XSARA", c.white, 0.246, 0.812, 0.164, 0.037)
    badge(c, "TOTAL", c.white, 0, 0.391, 0.476, 0.089, False, 0.072, 0.16)
    for s in sides:
        badge(c, "MICHELIN", c.b, 0.489 * s, 0.382, 0.317, 0.044, False, 0.074, 0.11)
    exhaust(c, 0.438, 0.25, 0.057)
