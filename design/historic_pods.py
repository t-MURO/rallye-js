"""Removable night-stage equipment. The Stratos has its own fixed lamp bank."""

from math import pi, sin

from historic_mesh import (
    X,
    Y,
    Z,
    box,
    cylinder,
    disc,
    grid,
    group,
    lerp,
    line,
    sample,
    sheet,
    sides,
)
from historic_trim import fascia, spotlight
from mathutils import Vector as V


def bracket(c):
    # The split 037 arrangement keeps the radiator grille's centre open.
    for s in sides:
        root = fascia(c, s * 0.308, 0.385, True, 0.042)
        upper = V((0.237 * s, c.front + 0.133, 0.544))
        lower = V((0.343 * s, c.front + 0.144, 0.321))
        box("Quick release foot", c.gray, root, (0.102, 0.067, 0.078), 0.008)
        for i, p in enumerate((upper, lower)):
            aim = V((s * (0.047 if not i else 0.171), 1, -0.024 if i else 0)).normalized()
            r = 0.102 if not i else 0.092
            base = p - aim * 0.095
            cylinder("Lamp stay", c.chrome, root, base, 0.018, 8)
            disc("Rubber boot", c.black, base, r * 0.717, 0.025, aim, 14)
            spotlight(c, p, aim, r, 0.106)
        line(
            "Lamp loom",
            c.black,
            [root, root - X * (s * 0.064) - Z * 0.026, upper - Y * 0.106],
            0.006,
        )


def raised_lights(c):
    # The ST185 also raises its rectangular headlamp units at night.
    for s in sides:

        def flap(u, t, offset=0):
            p = c.bonnet(s * u, c.front_edge - lerp(0.062, 0.336, t))
            return p + Z * (0.017 + 0.141 * (1 - t) + offset)

        for u in [0.483, 0.919]:
            sheet(
                "Retractor side",
                c.black,
                [flap(u, 0), flap(u, 1), flap(u, 1, -0.022), flap(u, 0, -0.157)],
                s * X,
            )
        grid(
            "Raised lid",
            c.paint,
            [[flap(u, t) for u in sample(0.483, 0.919, 9)] for t in sample(0, 1, 6)],
            Z,
        )
        for ink, shift in [(c.a, 0), (c.b, 0.162)]:
            grid(
                "Lid flash",
                ink,
                [
                    [
                        flap(
                            min(
                                0.919,
                                u
                                + shift
                                + 0.141
                                * sin((c.front_edge - lerp(0.062, 0.336, t) - c.fore) * pi * 0.861),
                            ),
                            t,
                            0.005,
                        )
                        for u in sample(0.557, 0.682, 4)
                    ]
                    for t in sample(0, 1, 8)
                ],
                Z,
            )

        def panel(m, u0, u1, z0, z1, offset):
            grid(
                "Pop-up unit",
                m,
                [[flap(u, 0, z) + Y * offset for u in sample(u0, u1, 7)] for z in [z0, z1]],
                Y,
            )

        panel(c.black, 0.483, 0.919, -0.163, 0, 0.001)
        panel(c.chrome, 0.511, 0.887, -0.136, -0.019, 0.005)
        panel(c.reflector, 0.524, 0.876, -0.127, -0.028, 0.009)
        for u in sample(0.553, 0.851, 7):
            panel(c.white, u, u + 0.006, -0.119, -0.035, 0.012)


def pod(c):
    if c.slug == "stratos":
        return
    group("LightPod")
    if c.slug == "037":
        bracket(c)
        return
    if c.slug == "celica":
        raised_lights(c)
    # Lamp radius, height relative to the leading edge, overhang, fairing
    # length, outer beam drop and the colour of the moulded fibreglass.
    r, lift, reach, length, drop, m = {
        "205": (0.091, 0.018, 0.104, 0.254, 0.006, c.paint),
        "rs200": (0.102, 0.063, 0.078, 0.297, 0.032, c.paint),
        "s4": (0.094, 0.074, 0.077, 0.251, 0.014, c.paint),
        "integrale": (0.098, 0.048, 0.083, 0.301, 0.009, c.paint),
        "celica": (0.073, 0.041, 0.096, 0.264, 0.021, c.paint),
        "escort": (0.095, 0.062, 0.092, 0.259, 0.032, c.a),
        "206": (0.089, 0.069, 0.032, 0.311, 0.047, c.paint),
        "focus": (0.091, 0.056, 0.046, 0.319, 0.035, c.paint),
        "xsara": (0.092, 0.066, 0.029, 0.299, 0.051, c.paint),
    }[c.slug]
    half = r * 4.43
    center = c.nose + lift

    def nose(u):
        z = center - drop * u * u
        x = half * u
        return V(
            (
                x,
                c.front_edge
                + (c.front - c.front_edge) * c.depth_fraction(x / c.waist)
                + reach
                - 0.047 * u * u,
                z,
            )
        )

    rows = []
    for u in sample(-1, 1, 30):
        front = nose(u)
        foot = c.bonnet(u * half / c.waist, c.front_edge - length * (1 - 0.32 * u * u))
        shoulder = 0.039 * abs(u) ** 10
        high = front.z + r + 0.017 - shoulder
        rows.append(
            [
                front - Y * (reach + 0.043) - Z * (r + 0.026),
                front - Y * 0.016 - Z * (r + 0.019 - shoulder),
                front - Z * (r + 0.004 - shoulder),
                front + Z * (r + 0.004 - shoulder),
                V((front.x, front.y - 0.027, high)),
                V((front.x, front.y - 0.103, high + 0.002)),
                V((front.x, lerp(front.y, foot.y, 0.71), lerp(high, foot.z, 0.51) + 0.009)),
                foot - Z * 0.012,
            ]
        )
    grid("Laminated light fairing", m, rows, Y + Z)
    for s in sides:
        sheet("Pod end return", m, rows[0 if s < 0 else -1], X * s)
    for i in [-3, -1, 1, 3]:
        x = i * r * 1.059
        p = nose(x / half)
        aim = V((i * 0.048, 1, -0.027 if abs(i) > 1 else 0)).normalized()
        spotlight(c, p + Y * 0.018, aim, r, 0.061)
    line("Pod lip", c.black, [row[1] for row in rows], 0.005, 5)
    for s in sides:
        a = rows[-3 if s > 0 else 2][5]
        disc("Pod pin", c.chrome, a, 0.012, 0.007, Z, 8)
    if c.slug in ("206", "focus", "xsara"):
        for s in sides:
            p = fascia(c, 0.604 * s, 0.339, True, 0.062)
            aim = V((s * 0.221, 1, -0.053)).normalized()
            spotlight(c, p, aim, 0.062, 0.086)
