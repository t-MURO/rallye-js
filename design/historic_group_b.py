"""Group B aerodynamics and period lamp/grille clusters."""

from math import cos, pi, sin

from historic_mesh import (
    X,
    Y,
    Z,
    box,
    cylinder,
    disc,
    grid,
    lathe,
    lettering,
    line,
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
    opening,
    panel,
    registration,
    spotlight,
    trim,
)
from mathutils import Vector as V


def four_lamps(c, h, r, spacing=0.186):
    for s in sides:
        for i in [0, 1]:
            x = s * (0.433 + i * spacing)
            spotlight(c, fascia(c, x, h, True, 0.037), Y, r * (1 if i else 0.926), 0.069)


def lancia_shield(c, h, hw, hh):
    for s in sides:
        q = [
            (s * x, z)
            for x, z in [
                (0.014, h - hh),
                (0.928 * hw, h - hh),
                (hw, h + 0.57 * hh),
                (0.956 * hw, h + hh),
                (0.017, h + hh),
            ]
        ]
        inset(c, q, True, 0.012, 0.013, c.chrome)
        for x in sample(0.036, hw - 0.035, 11):
            trim(c, c.gray, s * x, s * (x + 0.004), h - hh + 0.008, h + hh - 0.012, True, 0.015)
    panel(
        c,
        c.chrome,
        [
            (-0.037, h + 0.033),
            (0.037, h + 0.033),
            (0.026, h - 0.019),
            (0, h - 0.039),
            (-0.026, h - 0.019),
        ],
        True,
        0.026,
    )
    panel(
        c,
        c.a,
        [
            (-0.03, h + 0.027),
            (0.03, h + 0.027),
            (0.021, h - 0.016),
            (0, h - 0.031),
            (-0.021, h - 0.016),
        ],
        True,
        0.029,
    )
    badge(c, "LANCIA", c.white, 0, h + 0.011, 0.049, 0.011, True, 0.033)


def rear_engine(c, z):
    # A low transverse power pack is visible under the ventilated clamshell.
    y = max((c.ay + c.by) * 0.5, c.rear_edge + 0.433)
    box("Engine cradle", c.black, (0, y, z - 0.155), (1.392, 0.73, 0.331), 0.049)
    box("Cam box", c.gray, (0, y, z + 0.016), (0.598, 0.369, 0.111), 0.023)
    for s in sides:
        box(
            "Cam cover",
            c.vivid if c.slug == "037" else c.chrome,
            (s * 0.133, y, z + 0.081),
            (0.114, 0.334, 0.042),
            0.012,
        )
        for x in sample(0.094, 0.164, 4):
            box("Fins", c.gray, (x * s, y, z + 0.106), (0.012, 0.311, 0.018))
        for j in range(4):
            lead = [
                (0.024 * s, y - 0.12 + 0.08 * j, z + 0.088),
                (0.039 * s, y - 0.12 + 0.08 * j, z + 0.126),
                (0.073 * s, y - 0.117 + 0.08 * j, z + 0.114),
                (0.141 * s, y - 0.112 + 0.08 * j, z + 0.091),
            ]
            line("Plug lead", c.black, lead, 0.006)
        cylinder(
            "Cooling duct",
            c.gray,
            (s * 0.376, y - 0.173, z + 0.035),
            (s * 0.416, y + 0.29, z),
            0.066,
            12,
        )


def rear_lights(c, x0, x1, z0, z1):
    for s in sides:
        trim(c, c.black, x0 * s, x1 * s, z0, z1, False, 0.011)
        trim(c, c.red, (x0 + 0.012) * s, (x1 - 0.012) * s, z0 + 0.011, z1 - 0.011, False, 0.022)
        trim(c, c.yellow, (x1 - 0.093) * s, (x1 - 0.011) * s, z0 + 0.011, z1 - 0.011, False, 0.026)
        trim(c, c.lens, (x0 + 0.011) * s, (x0 + 0.061) * s, z0 + 0.013, z1 - 0.015, False, 0.026)
        for x in sample(x0 + 0.078, x1 - 0.105, 6):
            trim(c, c.vivid, s * x, s * (x + 0.003), z0 + 0.017, z1 - 0.017, False, 0.026)


def aero037(c):
    # Low chin and four circular lights, separated from the split grille.
    lancia_shield(c, 0.523, 0.304, 0.075)
    four_lamps(c, 0.52, 0.094, 0.201)
    bumper(c, True, 0.383, 0.082, c.paint, 0.269, 0.037)
    bumper(c, True, 0.206, 0.063, c.paint, 0.276, 0.08)
    opening(c, -0.398, 0.398, 0.254, 0.347, True, 0.025, 4)
    for s in sides:
        trim(c, c.yellow, s * 0.549, s * 0.683, 0.267, 0.335, True, 0.014)
        for j in range(3):
            x = s * (0.442 + j * 0.029)
            trim(c, c.black, x, x + s * 0.017, 0.261, 0.322, True, 0.023)
        # A low canard, intake bezel and mudguard fasteners.
        badge(c, "PIRELLI", c.black, s * 0.528, 0.206, 0.268, 0.044, True, 0.093, 0.13)
        for corner in (-1, 1):
            for theta in sample(0.054, pi - 0.054, 8):
                y = corner * c.axle + (c.arch + 0.024) * cos(theta)
                z = c.r + (c.arch + 0.024) * sin(theta)
                disc("Fastener", c.gray, c.side(s, y, z, 0.012), 0.005, 0.006, s * X, 7)
        # Rear clip extends past the tail, wrapping around a mesh engine grille.
        x = 0.679 * s
        pts = [
            (x, -0.758, 0.855),
            (x, -1.132, 0.968),
            (x, -1.695, 1.036),
            (x, -1.947, 1.062),
            (x, -1.842, 0.797),
            (x, -1.303, 0.789),
        ]
        sheet("Rear buttress", c.paint, pts, depth=X * 0.042 * s)
        line(
            "Deck crease",
            c.black,
            [(x, -1.297, 0.858), (x, -1.528, 0.911), (x, -1.889, 1.022)],
            0.007,
        )
        for k in range(3):
            x = s * (0.408 + k * 0.065)
            line(
                "Engine vents",
                c.black,
                [
                    c.backlight(x / 0.735, t) - Y * 0.011 + Z * 0.009
                    for t in sample(0.109, 0.741, 8)
                ],
                0.013,
                5,
            )
        for z in sample(0.441, 0.557, 3):
            trim(c, c.gray, s * 0.477, s * 0.689, z, z + 0.012, False, 0.028)
    for t in (0.139, 0.205, 0.27):
        line(
            "Engine bay louvre",
            c.black,
            [c.backlight(u, t) - Y * 0.011 + Z * 0.009 for u in sample(-0.811, 0.811, 17)],
            0.009,
            5,
        )
    grid(
        "Rising rear lip",
        c.paint,
        [
            [(u * 0.778, y, z - 0.024 * u * u) for u in sample(-1, 1, 16)]
            for y, z in [
                (-1.363, 0.841),
                (-1.649, 0.897),
                (-1.857, 1.012),
                (-1.94, 1.076),
                (-1.957, 1.044),
                (-1.885, 0.809),
            ]
        ],
        Z - Y,
    )
    box("Gurney moulding", c.black, (0, -1.944, 1.061), (1.574, 0.036, 0.027), 0.009)
    lettering(
        "LANCIA",
        c.black,
        lambda i, j: (i, -1.944 - j * 0.302, 0.938 + j - 0.024 * (i / 0.778) ** 2),
        0.735,
        0.081,
        0.114,
    )
    trim(c, c.black, -0.732, 0.732, 0.261, 0.795, False, 0.008)
    rear_lights(c, 0.393, 0.723, 0.647, 0.78)
    opening(c, -0.353, 0.353, 0.605, 0.765, False, 0.021, 7)
    registration(c, "TO  W  037", 0.477)
    bumper(c, False, 0.371, 0.078, c.black, 0.187, 0.055)
    exhaust(c, -0.058, 0.257, 0.049, 2)
    rear_engine(c, 0.738)
    bonnet_vent(c, 0, 0.595, 1.302, 0.159, 5)
    for s in sides:
        # Box-section cooling scoop behind each door.
        y = -0.661
        p = c.side(s, y, 0.484, 0.011)
        sheet(
            "Side intake",
            c.black,
            [
                (p.x, y + 0.052, 0.345),
                (p.x, y + 0.071, 0.62),
                (p.x + s * 0.088, y - 0.119, 0.669),
                (p.x + s * 0.076, y - 0.178, 0.408),
            ],
            depth=X * 0.018 * s,
        )
        line(
            "Intake rim",
            c.paint,
            [
                (p.x + s * 0.006, y + 0.057, 0.333),
                (p.x + s * 0.092, y - 0.19, 0.398),
                (p.x + s * 0.101, y - 0.12, 0.667),
                (p.x + s * 0.003, y + 0.072, 0.624),
            ],
            0.013,
        )
        x = s * 0.743
        sheet(
            "Widened door sill",
            c.paint,
            [(x, -0.666, 0.167), (x, 0.754, 0.167), (x, 0.658, 0.218), (x, -0.593, 0.218)],
            depth=s * X * 0.068,
        )
        for j in range(3):
            y1 = -0.969 - j * 0.089
            line(
                "Clamshell vent",
                c.black,
                [c.side(s, y1 - 0.048, 0.783, 0.009), c.side(s, y1, 0.719, 0.009)],
                0.008,
            )


def peugeot(c):
    # Ribbed thin grille, rectangular lamps and Group B Evo 2 splitter.
    for z in sample(0.55, 0.706, 5):
        trim(c, c.black, -0.349, 0.349, z, z + 0.021, True, 0.009)
    for s in sides:
        q = [(0.324, 0.526), (0.709, 0.517), (0.723, 0.729), (0.366, 0.726)]
        inset(c, [(s * x, z) for x, z in q], True, 0.011, 0.009)
        panel(
            c,
            c.chrome,
            [(s * x, z) for x, z in [(0.36, 0.558), (0.61, 0.55), (0.636, 0.697), (0.392, 0.696)]],
            True,
            0.019,
        )
        for t in (0.605, 0.649):
            trim(c, c.white, s * 0.398, s * 0.611, t, t + 0.012, True, 0.025)
        for x in sample(0.394, 0.609, 10):
            trim(c, c.reflector, x * s, (x + 0.011) * s, 0.571, 0.685, True, 0.024)
        trim(c, c.yellow, 0.641 * s, 0.705 * s, 0.538, 0.711, True, 0.023)
        trim(c, c.lens, 0.651 * s, 0.687 * s, 0.582, 0.591, True, 0.027)
        sheet(
            "Front winglet",
            c.black,
            [
                (s * 0.739, 1.491, 0.661),
                (s * 0.913, 1.822, 0.503),
                (s * 0.853, 1.982, 0.473),
                (s * 0.695, 1.873, 0.487),
            ],
            depth=Z * 0.014,
        )
        trim(c, c.black, s * 0.519, s * 0.707, 0.299, 0.383, True, 0.021)
        # Folded flank on the Evo 2, opening into a deep rear brake duct.
        lower = c.side(s, -0.627, 0.292, 0.009)
        upper = c.side(s, -0.814, 0.488, 0.018)
        sheet(
            "Brake duct",
            c.black,
            [lower, upper, c.side(s, -0.78, 0.306, 0.026)],
            depth=X * s * 0.018,
        )
        line(
            "Box arch crease",
            c.black,
            [c.side(s, y, c.height(y) - 0.091, 0.011) for y in sample(0.768, 1.633, 14)],
            0.0035,
        )
        # A broad inverted scoop feeds the engine from both rear quarters.
        p0 = c.side(s, -0.583, 0.514, 0.006)
        p1 = c.side(s, -0.937, 0.826, 0.027)
        mouth = [p0, c.side(s, -0.586, 0.841, 0.004), p1, c.side(s, -0.809, 0.497, 0.031)]
        sheet("Side scoop", c.black, mouth, depth=X * s * 0.018)
        line("Scoop lip", c.paint, [p0, p1 + Z * 0.012, c.side(s, -0.908, 0.741, 0.053)], 0.017)
        for t in sample(0.15, 0.83, 4):
            line(
                "Scoop splitter",
                c.gray,
                [
                    mouth[0].lerp(mouth[1], t) + s * X * 0.026,
                    mouth[3].lerp(mouth[2], t) + s * X * 0.022,
                ],
                0.008,
            )
        q = [
            c.sideglass(u, t, s) + s * X * 0.009
            for u, t in [(0.034, 0.083), (0.143, 0.732), (0.324, 0.816), (0.294, 0.107)]
        ]
        sheet("Vertical cooling port", c.black, q, depth=(s * 0.018, 0, 0))
        for j in range(5):
            p = c.sideglass(0.19 + 0.019 * j, 0.241, s) + s * X * 0.04
            cylinder("Vent louvre", c.gray, p, p + V((-0.046 * s, 0.066, 0.153)), 0.007, 6)
    grille_badge(c, "205", 0.637, 0.812)
    for s in sides:
        badge(c, "MICHELIN", c.black, s * 0.522, 0.479, 0.341, 0.049, True, 0.074, 0.11)
    badge(c, "PEUGEOT TALBOT SPORT", c.black, 0, 0.209, 0.743, 0.042, True, 0.113, 0.09)
    bumper(c, True, 0.476, 0.106, c.paint, 0.249, 0.066)
    opening(c, -0.501, 0.501, 0.262, 0.391, True, 0.03, 4)
    bumper(c, True, 0.207, 0.092, c.paint, 0.201, 0.106)
    trim(c, c.black, -0.721, 0.721, 0.635, 0.804, False, 0.009)
    rear_lights(c, 0.493, 0.731, 0.622, 0.806)
    opening(c, -0.467, 0.467, 0.617, 0.794, False, 0.016, 5)
    badge(c, "PEUGEOT", c.black, -0.477, 0.858, 0.32, 0.053)
    badge(c, "205 turbo 16", c.black, 0.394, 0.852, 0.389, 0.053)
    registration(c, "205  T  16", 0.506)
    bumper(c, False, 0.351, 0.143, c.paint, 0.174, 0.06)
    badge(c, "MICHELIN", c.black, 0.489, 0.357, 0.293, 0.051, False, 0.067, 0.11)
    badge(c, "MICHELIN", c.black, -0.489, 0.357, 0.293, 0.051, False, 0.067, 0.11)
    bumper(c, False, 0.263, 0.039, c.black, 0.182, 0.062)
    exhaust(c, -0.506, 0.283, 0.053)
    rear_engine(c, 0.793)
    from historic_wrc import roof_wing

    roof_wing(c, 0.563, 0.081, 0.778, 0.078, c.black)
    for s in sides:
        x = 0.641 * s
        sheet(
            "Evo wing support",
            c.black,
            [
                (s * 0.585, -1.215, c.az - 0.069),
                (x, -1.324, c.az + 0.112),
                (x, -1.841, c.az + 0.106),
                (s * 0.661, -1.518, 1.13),
            ],
            depth=X * 0.026 * s,
        )
    for y in (1.11, 1.177, 1.243):
        line(
            "Radiator exit",
            c.black,
            [c.bonnet(u, y, 0.009) for u in sample(-0.395, 0.395, 9)],
            0.012,
        )


def ford(c):
    # Flush round headlights set high in individual GRP pods.
    for s in sides:
        x = s * 0.581
        p = c.bonnet(x / c.waist, c.front_edge - 0.11, 0.034)
        axis = V((s * 0.106, 0.905, 0.417)).normalized()
        lathe(
            "Blended headlamp fairing",
            c.paint,
            p,
            axis,
            [(-0.213, 0.138), (-0.136, 0.165), (-0.062, 0.156), (0.019, 0.132), (0.036, 0.122)],
            28,
        )
        spotlight(c, p + axis * 0.04, axis, 0.116, 0.106)
        spotlight(c, fascia(c, x * 0.79, 0.317, True, 0.077), Y, 0.081)
        trim(c, c.yellow, s * 0.554, s * 0.711, 0.388, 0.447, True, 0.022)
        trim(c, c.black, s * 0.562, s * 0.732, 0.269, 0.318, True, 0.026)
        # The RS200's wing rolls into the shoulders of the rear clip.
        grid(
            "Spoiler return",
            c.paint,
            [
                [((x0 + t * (x1 - x0)) * s, y, z) for t in sample(0, 1, 5)]
                for y, z, x0, x1 in [
                    (-1.099, 0.875, 0.599, 0.830),
                    (-1.433, 0.964, 0.527, 0.816),
                    (-1.621, 1.033, 0.509, 0.79),
                    (-1.809, 1.117, 0.515, 0.799),
                    (-1.932, 1.123, 0.573, 0.768),
                    (-1.911, 0.864, 0.625, 0.831),
                ]
            ],
            Z - Y,
        )
        sheet(
            "Outer wing buttress",
            c.paint,
            [
                (s * 0.759, -1.078, 0.839),
                (s * 0.761, -1.758, 1.102),
                (s * 0.757, -1.934, 1.117),
                (s * 0.745, -1.916, 0.831),
            ],
            depth=X * 0.019 * s,
        )
        for z in (0.356, 0.392):
            line(
                "Rubber side strip",
                c.black,
                [c.side(s, y, z, 0.013) for y in sample(-0.807, 0.805, 24)],
                0.006,
            )
    grille_badge(c, "Ford", 0.554, 0.824)
    for s in sides:
        edge(
            c,
            c.black,
            [(s * 0.13, 0.453), (s * 0.49, 0.449), (s * 0.718, 0.452)],
            True,
            0.019,
            0.005,
        )
    opening(c, -0.379, 0.379, 0.232, 0.389, True, 0.016, 3)
    bumper(c, True, 0.483, 0.033, c.black, 0.243, 0.041)
    bumper(c, True, 0.216, 0.063, c.paint, 0.23, 0.061)
    bonnet_vent(c, 0, 0.641, 1.377, 0.204, 5)
    box(
        "Raised intake rim",
        c.paint,
        (0, 1.286, c.height(1.286) + 0.074),
        (0.681, 0.102, 0.056),
        0.018,
    )
    grid(
        "Integrated wing",
        c.paint,
        [
            [(x, y, z - 0.021 * x * x) for x in sample(-0.684, 0.684, 17)]
            for y, z in [
                (-1.641, 1.039),
                (-1.753, 1.098),
                (-1.914, 1.137),
                (-1.953, 1.101),
                (-1.924, 1.041),
                (-1.641, 1.022),
            ]
        ],
        -Y + Z,
    )
    line(
        "Wing lip",
        c.gray,
        [(-0.750, -1.936, 1.123), (0, -1.949, 1.128), (0.750, -1.936, 1.123)],
        0.009,
    )
    for s in sides:
        # Air channels merge into the rear quarters at the ends of the roof.
        rows = []
        for y, z, x, w in [
            (-0.449, 1.278, 0.475, 0.095),
            (-0.652, 1.334, 0.553, 0.119),
            (-0.841, 1.271, 0.588, 0.123),
            (-1.074, 1.143, 0.643, 0.130),
            (-1.492, 0.873, 0.677, 0.127),
        ]:
            rows.append(
                [
                    (s * (x + w * u), y, z + dz)
                    for u, dz in [
                        (-1, -0.114),
                        (-1, -0.022),
                        (-0.7, 0),
                        (0.66, 0),
                        (0.944, -0.026),
                        (0.989, -0.157),
                    ]
                ]
            )
        grid("Roof intake", c.paint, rows, Z)
        sheet("Intake mouth", c.black, rows[0], Y)
    trim(c, c.black, -0.734, 0.734, 0.577, 0.789, False, 0.012)
    rear_lights(c, 0.333, 0.729, 0.593, 0.763)
    registration(c, "B 200 RS", 0.682, 0.466, 0.131, c.yellow)
    bumper(c, False, 0.531, 0.067, c.black, 0.193, 0.038)
    for x in (-0.441, 0, 0.441):
        opening(c, x - 0.194, x + 0.194, 0.276, 0.452, False, 0.018, 3)
    bumper(c, False, 0.235, 0.079, c.paint, 0.182, 0.054)
    badge(c, "RS 200", c.a, -0.439, 0.811, 0.247, 0.043)
    exhaust(c, -0.462, 0.221, 0.044, 2)
    rear_engine(c, 0.810)


def delta(c):
    lancia_shield(c, 0.674, 0.318, 0.083)
    four_lamps(c, 0.664, 0.093, 0.198)
    opening(c, -0.404, 0.404, 0.281, 0.466, True, 0.023, 7)
    bumper(c, True, 0.516, 0.071, c.paint, 0.202, 0.067)
    bumper(c, True, 0.221, 0.075, c.paint, 0.284, 0.119)
    for s in sides:
        trim(c, c.yellow, s * 0.586, s * 0.714, 0.416, 0.471, True, 0.021)
        for i in range(5):
            x = s * (0.464 + i * 0.049)
            trim(c, c.black, x, x + s * 0.024, 0.273, 0.377, True, 0.015)
        # Large side-mounted intercooler ducts and high roof scoops.
        a = c.side(s, -0.527, 0.519, 0.007)
        b = c.side(s, -0.545, 0.853, 0.011)
        x = s * 0.931
        front = [a, b, V((x, -0.682, 0.895)), V((x, -0.697, 0.459))]
        sheet("Intercooler intake", c.black, front, depth=s * X * 0.011)
        side = [front[2], V((s * 0.95, -1.523, 0.902)), V((s * 0.941, -1.102, 0.734)), front[3]]
        sheet("Intercooler pod", c.paint, side, depth=s * X * 0.024)
        for t in sample(0.165, 0.861, 6):
            line(
                "Intercooler vanes",
                c.gray,
                [a.lerp(b, t) + X * 0.019 * s, front[3].lerp(front[2], t) + X * 0.019 * s],
                0.007,
            )
        points = [
            c.sideglass(u, t, s) + X * s * 0.018
            for u, t in [(0.033, 0.035), (0.059, 0.964), (0.246, 0.882), (0.311, 0.099)]
        ]
        sheet("Upper intake", c.black, points, depth=(s * 0.025, 0, 0))
        for t in sample(0.1, 0.94, 6):
            line(
                "Inlet rib",
                c.gray,
                [
                    points[0].lerp(points[1], t) + X * s * 0.032,
                    points[3].lerp(points[2], t) + X * s * 0.032,
                ],
                0.006,
            )
    bonnet_vent(c, -0.224, 0.251, 1.326, 0.238, 5)
    bonnet_vent(c, 0.224, 0.251, 1.326, 0.238, 5)
    # Vertical vents and open rear dust screens on the engine clamshell.
    trim(c, c.black, -0.754, 0.754, 0.245, 0.852, False, 0.016)
    rear_lights(c, 0.489, 0.745, 0.686, 0.856)
    for s in sides:
        opening(c, s * 0.304, s * 0.703, 0.39, 0.631, False, 0.021, 7)
    opening(c, -0.461, 0.461, 0.68, 0.827, False, 0.026, 5)
    registration(c, "TO  S  040", 0.537)
    bumper(c, False, 0.31, 0.079, c.gray, 0.177, 0.045)
    badge(c, "LANCIA", c.black, -0.478, 0.892, 0.318, 0.051)
    badge(c, "DELTA S4", c.black, 0.487, 0.891, 0.299, 0.052)
    exhaust(c, 0.409, 0.272, 0.066)
    rear_engine(c, 0.807)
    from historic_wrc import roof_wing

    roof_wing(c, 0.389, 0.063, 0.719, 0.056, c.paint, False)
    for t in sample(0.078, 0.917, 10):
        line(
            "Rear slat",
            c.black,
            [c.backlight(u, t) - Y * 0.013 + Z * 0.013 for u in sample(-0.913, 0.913, 14)],
            0.014,
            6,
        )
    for s in sides:
        box(
            "Roof intake cheek",
            c.paint,
            (s * 0.461, c.ay + 0.263, c.top + 0.021),
            (0.241, 0.484, 0.089),
            0.024,
        )
        box(
            "Roof inlet",
            c.black,
            (s * 0.461, c.ay + 0.509, c.top + 0.014),
            (0.197, 0.021, 0.065),
            0.012,
        )


def group_b(c):
    from historic_wrc import stalks

    stalks(c)
    {"037": aero037, "205": peugeot, "rs200": ford, "s4": delta}[c.slug](c)
