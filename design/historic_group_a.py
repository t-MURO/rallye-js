"""Homologation details for the Integrale, ST185 and Escort RS."""

from historic_group_b import four_lamps, lancia_shield, rear_lights
from historic_mesh import X, Y, Z, box, grid, lerp, line, sample, sheet, sides
from historic_trim import (
    badge,
    bonnet_vent,
    bumper,
    edge,
    exhaust,
    fascia,
    grille_badge,
    inset,
    opening,
    panel,
    registration,
    spotlight,
    trim,
)
from historic_wrc import stalks
from mathutils import Vector as V


def integrale(c):
    # Squared Evo arches, shallow roof spoiler and split chrome grille.
    trim(c, c.black, -0.738, 0.738, 0.535, 0.761, True, 0.009)
    four_lamps(c, 0.655, 0.083, 0.194)
    lancia_shield(c, 0.641, 0.341, 0.083)
    opening(c, -0.304, 0.304, 0.245, 0.361, True, 0.016, 5)
    bumper(c, True, 0.489, 0.109, c.paint, 0.205, 0.048)
    bumper(c, True, 0.219, 0.059, c.black, 0.235, 0.067)
    for s in sides:
        for i in range(3):
            x = s * (0.366 + 0.049 * i)
            trim(c, c.black, x, x + s * 0.024, 0.273, 0.397, True, 0.015)
        trim(c, c.black, 0.502 * s, 0.724 * s, 0.252, 0.397, True, 0.009)
        trim(c, c.lens, 0.515 * s, 0.631 * s, 0.284, 0.369, True, 0.014)
        trim(c, c.yellow, 0.642 * s, 0.709 * s, 0.278, 0.374, True, 0.014)
        bonnet_vent(c, s * 0.412, 0.199, 1.384, 0.273, 7)
        line(
            "Bonnet ridge",
            c.paint,
            [c.bonnet(s * 0.348, y, 0.005) for y in sample(0.993, 1.794, 13)],
            0.012,
        )
        for i in range(3):
            y = c.fore + 0.061 + i * 0.041
            line(
                "Scuttle vent",
                c.black,
                [c.bonnet(s * x, y, 0.004) for x in sample(0.13, 0.41, 7)],
                0.006,
            )
        # A compact vertical rear lamp stack sits beside the hatch.
        x0, x1 = 0.504 * s, 0.743 * s
        trim(c, c.black, x0, x1, 0.516, 0.859, False, 0.013)
        trim(c, c.red, 0.518 * s, 0.731 * s, 0.531, 0.836, False, 0.021)
        trim(c, c.yellow, 0.518 * s, 0.731 * s, 0.726, 0.839, False, 0.026)
        trim(c, c.lens, 0.523 * s, 0.589 * s, 0.544, 0.622, False, 0.026)
        for z in [0.628, 0.713, 0.779]:
            trim(c, c.black, x0, x1, z, z + 0.009, False, 0.031)
        edge(
            c,
            c.black,
            [(s * 0.492, 0.886), (s * 0.495, 0.507), (s * 0.354, 0.493)],
            False,
            0.009,
            0.005,
        )
        line(
            "Quarter crease",
            c.black,
            [c.side(s, y, 0.478, 0.013) for y in sample(-0.853, 0.774, 22)],
            0.006,
            6,
        )
    trim(c, c.black, -0.467, 0.467, 0.529, 0.703, False, 0.009)
    registration(c, "TO  92 HF", 0.619)
    badge(c, "LANCIA", c.black, -0.298, 0.768, 0.281, 0.054)
    badge(c, "DELTA HF", c.black, 0.297, 0.768, 0.314, 0.048)
    bumper(c, False, 0.434, 0.151, c.paint, 0.227, 0.072)
    bumper(c, False, 0.309, 0.116, c.black, 0.227, 0.053)
    exhaust(c, -0.435, 0.246, 0.046)
    for s in sides:
        p = c.backlight(s * 0.838, 0.864)
        x = p.x
        sheet(
            "Adjustable spoiler bracket",
            c.black,
            [
                p,
                (x, c.ay + 0.037, c.az - 0.036),
                (x, c.ay + 0.041, c.az + 0.033),
                (x, c.ay - 0.157, c.az + 0.042),
            ],
            depth=s * X * 0.033,
        )
    box(
        "Hatch spoiler",
        c.paint,
        (0, c.ay - 0.034, c.az + 0.054),
        (1.229, 0.229, 0.043),
        0.011,
        (-0.139, 0, 0),
    )
    line(
        "Spoiler trailing edge",
        c.black,
        [(-0.609, c.ay - 0.143, c.az + 0.069), (0.609, c.ay - 0.143, c.az + 0.069)],
        0.008,
    )


def celica(c):
    # ST185 has flush pop-up headlamp lids and a full-width eyebrow panel.
    for s in sides:
        pts = [
            (0.471, 0.057),
            (0.503, 0.298),
            (0.788, 0.384),
            (0.922, 0.322),
            (0.926, 0.061),
            (0.471, 0.057),
        ]

        def pt(u, t):
            return c.bonnet(u * s, c.front_edge - t, 0.008)

        path = []
        for (u0, t0), (u1, t1) in zip(pts, pts[1:]):
            path.extend(pt(lerp(u0, u1, q), lerp(t0, t1, q)) for q in sample(0, 1, 6)[:-1])
        line("Pop-up lid", c.black, path + [path[0]], 0.004)
        edge(
            c,
            c.gray,
            [(s * 0.175, 0.593), (s * 0.444, 0.601), (s * 0.713, 0.622)],
            True,
            0.019,
            0.009,
        )
        trim(c, c.lens, s * 0.476, s * 0.62, 0.534, 0.596, True, 0.022)
        trim(c, c.yellow, s * 0.624, s * 0.739, 0.528, 0.603, True, 0.022)
        spotlight(c, fascia(c, s * 0.587, 0.306, True, 0.045), Y, 0.069)
    trim(c, c.black, -0.721, 0.721, 0.518, 0.632, True, 0.011)
    grille_badge(c, "TOYOTA", 0.58, 1.081)
    bumper(c, True, 0.467, 0.061, c.paint, 0.251, 0.049)
    bumper(c, True, 0.214, 0.067, c.paint, 0.205, 0.082)
    inset(
        c,
        [
            (-0.492, 0.414),
            (0.492, 0.414),
            (0.446, 0.276),
            (0.325, 0.251),
            (-0.325, 0.251),
            (-0.446, 0.276),
        ],
        True,
        0.017,
        0.012,
    )
    for x in sample(-0.373, 0.373, 9):
        trim(c, c.gray, x - 0.006, x + 0.006, 0.266, 0.398, True, 0.022)
    # The Carlos Sainz bonnet has a wide recessed heat extractor, with
    # a raised trailing lip and a separate small alternator cooling snorkel.
    rows = []
    for y, width, lift in [
        (1.112, 0.276, 0.012),
        (1.244, 0.298, 0.012),
        (1.358, 0.353, 0.016),
        (1.531, 0.381, 0.016),
    ]:
        rows.append([c.bonnet(u, y, lift) for u in sample(-width, width, 12)])
    grid("ST185 extractor", c.black, rows, Z)
    for r in range(6):
        z = 1.166 + 0.056 * r
        line(
            "Outlet vane", c.gray, [c.bonnet(u, z, 0.023) for u in sample(-0.264, 0.264, 8)], 0.009
        )
    line("Extractor lip", c.paint, [p + Z * 0.009 for p in rows[-1]], 0.021, 8)
    air = c.bonnet(0.413, 1.318, 0.023)
    box("Cooling snorkel", c.paint, air, (0.127, 0.211, 0.066), 0.024)
    box("Air duct", c.black, air + Y * 0.099, (0.104, 0.017, 0.039), 0.006)
    # An unbroken smoked rear panel curves from lamp to lamp.
    trim(c, c.black, -0.747, 0.747, 0.598, 0.833, False, 0.013)
    for s in sides:
        panel(
            c,
            c.red,
            [
                (s * x, z)
                for x, z in [(0.275, 0.818), (0.734, 0.811), (0.718, 0.628), (0.314, 0.646)]
            ],
            False,
            0.021,
        )
        trim(c, c.yellow, 0.606 * s, 0.724 * s, 0.717, 0.8, False, 0.027)
        trim(c, c.lens, 0.313 * s, 0.401 * s, 0.659, 0.716, False, 0.027)
        for z in (0.731, 0.764):
            trim(c, c.black, s * 0.297, s * 0.707, z, z + 0.004, False, 0.032)
        x = s * 0.631
        sheet(
            "Liftback spoiler end",
            c.paint,
            [
                (x, -1.521, 0.91),
                (x, -1.89, 1.048),
                (x, -2.131, 1.031),
                (x, -2.083, 0.886),
                (x, -1.71, 0.844),
            ],
            depth=X * s * 0.044,
        )
        line(
            "Hatch seam", c.black, [c.backlight(0.822 * s, t) for t in sample(0, 0.993, 11)], 0.004
        )
    badge(c, "CELICA", c.white, 0, 0.718, 0.443, 0.071, False, 0.025, 0.11)
    grid(
        "Liftback aerofoil",
        c.paint,
        [
            [
                (x, y - 0.134 * (1 - x * x / 0.684**2), z - 0.029 * (x / 0.684) ** 2)
                for x in sample(-0.684, 0.684, 19)
            ]
            for y, z in [
                (-1.831, 1.028),
                (-1.865, 1.061),
                (-2.01, 1.073),
                (-2.027, 1.047),
                (-1.916, 1.031),
                (-1.831, 1.028),
            ]
        ],
        Z,
    )
    registration(c, "K AM 599", 0.502)
    bumper(c, False, 0.367, 0.115, c.paint, 0.186, 0.06)
    bumper(c, False, 0.237, 0.066, c.black, 0.191, 0.063)
    exhaust(c, 0.433, 0.209, 0.064)


def escort(c):
    # Narrow oval centre grille and smooth wraparound light boxes.
    inset(
        c,
        [
            (-0.372, 0.67),
            (-0.285, 0.696),
            (0.285, 0.696),
            (0.372, 0.67),
            (0.3, 0.595),
            (-0.3, 0.595),
        ],
        True,
        0.012,
        0.008,
    )
    grille_badge(c, "Ford", 0.645, 1.143)
    for s in sides:
        q = [
            (s * x, z)
            for x, z in [
                (0.309, 0.578),
                (0.359, 0.697),
                (0.709, 0.721),
                (0.733, 0.689),
                (0.708, 0.542),
            ]
        ]
        inset(c, q, True, 0.011, 0.007)
        panel(
            c,
            c.chrome,
            [
                (s * x, z)
                for x, z in [(0.325, 0.584), (0.369, 0.681), (0.621, 0.699), (0.633, 0.565)]
            ],
            True,
            0.021,
        )
        for j in range(2):
            x = s * (0.414 + 0.147 * j)
            spotlight(c, fascia(c, x, 0.631, True, 0.037), Y, 0.061, 0.019)
        trim(c, c.yellow, s * 0.659, s * 0.707, 0.563, 0.692, True, 0.016)
        trim(c, c.black, s * 0.474, s * 0.711, 0.30, 0.409, True, 0.012)
        trim(c, c.lens, s * 0.489, s * 0.627, 0.318, 0.389, True, 0.019)
        trim(c, c.yellow, s * 0.63, s * 0.702, 0.318, 0.389, True, 0.019)
        # The Escort's pair of triangular, ribbed bonnet extractors.
        for j in range(9):
            y = 1.074 + j * 0.046
            line(
                "Bonnet gill",
                c.black,
                [c.bonnet(s * u, y, 0.007) for u in sample(0.353, 0.655 - 0.019 * j, 5)],
                0.009,
            )
    bumper(c, True, 0.49, 0.079, c.a, 0.228, 0.045)
    opening(c, -0.447, 0.447, 0.265, 0.429, True, 0.021, 5)
    bumper(c, True, 0.213, 0.082, c.paint, 0.226, 0.103)
    rear_lights(c, 0.361, 0.749, 0.627, 0.842)
    registration(c, "L 94 FMC", 0.692, substrate=c.yellow)
    badge(c, "Escort", c.a, -0.285, 0.554, 0.243, 0.058)
    badge(c, "RS", c.a, 0.32, 0.554, 0.111, 0.067)
    bumper(c, False, 0.461, 0.068, c.a, 0.18, 0.062)
    bumper(c, False, 0.336, 0.163, c.paint, 0.188, 0.051)
    exhaust(c, -0.499, 0.232, 0.053)
    # Two distinct aero surfaces with the trademark curved whale-tail
    # uprights growing out of the C-pillars, plus a short lower shelf.
    for s in sides:
        x = 0.603 * s
        outline = [
            (x, -1.139, 1.281),
            (x, -1.347, 1.177),
            (x, -1.604, 1.181),
            (x, -1.791, 1.221),
            (x, -1.987, 1.236),
            (x, -1.804, 1.101),
            (x, -1.683, 0.965),
            (x, -1.621, 0.893),
            (x, -1.516, 0.908),
            (x, -1.327, 1.052),
        ]
        sheet("Whale tail stay", c.paint, outline, depth=X * 0.064 * s)
        line("Wing shoulder", c.paint, [V(p) + X * 0.027 * s for p in outline[:5]], 0.032, 8)
        line(
            "Rear panel gap",
            c.black,
            [c.boot(s * 0.413, y, 0.004) for y in sample(c.back, c.rear_edge, 10)],
            0.004,
        )
    for y, z, w, h in [(-1.892, 1.251, 0.706, 0.149), (-1.958, 0.996, 0.735, 0.123)]:
        rows = []
        for t, lift in [
            (-1, 0),
            (-0.88, 0.028),
            (0.83, 0.025),
            (1, 0.011),
            (0.86, -0.018),
            (-0.8, -0.028),
            (-1, 0),
        ]:
            rows.append(
                [
                    (u * w, y - t * h + 0.081 * u * u, z + lift + 0.018 * t - 0.013 * u * u)
                    for u in sample(-1, 1, 18)
                ]
            )
        grid("Whale tail aerofoil", c.paint, rows, Z)
        line("Wing lip", c.gray, rows[3], 0.007)


def group_a(c):
    stalks(c)
    {"integrale": integrale, "celica": celica, "escort": escort}[c.slug](c)
