"""Period-inspired competition vinyl, projected onto the authored bodywork."""

from math import cos, pi, sin, sqrt, tau

from historic_mesh import (
    X,
    Y,
    Z,
    box,
    clip,
    cylinder,
    group,
    label,
    lerp,
    lettering,
    line,
    material,
    mesh,
    sample,
    sides,
    tile,
)


def side_decal(c, s, m, poly, lift=0.005):
    pts = []
    faces = []
    lo, hi = min(y for y, z in poly), max(y for y, z in poly)
    for a, b in zip(c.ys, c.ys[1:]):
        if b <= lo or a >= hi or b - a < 1e-6:
            continue
        part = clip(clip(poly, lambda y, z: y - a), lambda y, z: b - y)
        if not part:
            continue

        # Clip against the very triangles used by the flanks. A straight
        # quad over a flared wheel arch would let the paint poke through.
        def apply(polygon, distance, project):
            cut = clip(polygon, distance)
            if len(cut) < 3:
                return
            start = len(pts)
            for y, z in cut:
                t = (y - a) / (b - a)
                pts.append((s * (project(t, z) + lift), y, z))
            faces.append(tuple(range(start, len(pts))))

        for j in range(len(c.segmentation) - 1):
            (xa, za), (ua, ha) = c.skinrows[a][j : j + 2]
            (xb, zb), (ub, hb) = c.skinrows[b][j : j + 2]
            cut = clip(part, lambda y, z: z - lerp(za, zb, (y - a) / (b - a)))
            cut = clip(cut, lambda y, z: lerp(ha, hb, (y - a) / (b - a)) - z)
            if len(cut) < 3:
                continue
            apply(
                cut,
                lambda y, z: z - lerp(za, hb, (y - a) / (b - a)),
                lambda t, z: lerp(ua, ub, t) - (lerp(ha, hb, t) - z) * (ua - xa) / (ha - za),
            )
            apply(
                cut,
                lambda y, z: lerp(za, hb, (y - a) / (b - a)) - z,
                lambda t, z: lerp(xa, xb, t) + (z - lerp(za, zb, t)) * (ub - xb) / (hb - zb),
            )
    if pts:
        # Weld adjoining clipped pieces so the reflection follows the curve
        # of the panel without the triangles reading as separate stickers.
        lookup = {}
        welded = []
        for face in faces:
            ids = [lookup.setdefault(tuple(round(v, 6) for v in pts[j]), len(lookup)) for j in face]
            ids = list(dict.fromkeys(ids))
            if len(ids) > 2:
                welded.append(ids)
        if welded:
            mesh("Contour stripe", m, list(lookup), welded, True, s * X)


def side_word(c, s, body, m, y, z, w, h, d=0.012, shear=0.1):
    lettering(body, m, lambda i, j: c.graphic(s, y + i * s, z + j, d), w, h, shear)


def bonnet_word(c, body, m, y, w, h):
    lettering(body, m, lambda i, j: c.bonnet(-i / c.waist, y - j, 0.012), w, h, 0.14)


def livery(c):
    if c.curve:
        modern_livery(c)
    else:
        classic_livery(c)
    windows(c)


def windows(c):
    group("Glass decals")
    for x in (-0.48, 0.43):
        a = c.screen(x - 0.232, 0.016)
        b = c.screen(x + 0.154, 0.083)
        cylinder("Wiper arm", c.gray, a + Y * 0.018, b + Y * 0.018, 0.0065, 6)
        line(
            "Wiper blade",
            c.black,
            [
                c.screen(u, 0.083 + (u - x) * 0.015) + Y * 0.019
                for u in sample(x - 0.255, x + 0.389, 8)
            ],
            0.0085,
            6,
        )
    name = {
        "stratos": "LANCIA   HF",
        "037": "MARTINI   RACING",
        "205": "PEUGEOT TALBOT SPORT",
        "s4": "LANCIA  MARTINI",
        "integrale": "LANCIA  MARTINI",
        "rs200": "FORD  MOTORSPORT",
        "celica": "TOYOTA  TEAM  EUROPE",
        "escort": "FORD  MOTORSPORT",
        "206": "PEUGEOT  SPORT",
        "focus": "FORD   RACING",
        "xsara": "CITROËN   SPORT",
    }[c.slug]
    tile(
        "Sun visor",
        c.a,
        lambda u, t: c.screen(u, t) + Y * 0.006,
        -0.932,
        0.932,
        0.836,
        0.997,
        Y + Z,
        21,
        3,
    )
    lettering(name, c.white, lambda i, j: c.screen(-i, 0.912 + j) + Y * 0.012, 1.492, 0.091, 0.11)
    if c.slug in ("s4", "205", "037", "stratos", "rs200"):
        return
    number_ink = material("Competition numbers", "f9c644")
    number_ink.use_backface_culling = True
    for s in sides:

        def mark(x, y):
            return c.sideglass(0.255 + x * s, 0.44 + y, s) + s * X * 0.012

        lettering(str(c.number), number_ink, mark, 0.055 if c.number < 10 else 0.091, 0.219, 0.12)


def plate(c, s, y, z, w=0.474, h=0.377):
    def rect(m, a, b, dep):
        side_decal(
            c, s, m, [(y - w * 0.5, a), (y + w * 0.5, a), (y + w * 0.5, b), (y - w * 0.5, b)], dep
        )

    rect(c.black, z - h * 0.5 - 0.009, z + h * 0.5 + 0.009, 0.012)
    rect(c.white, z - h * 0.5, z + h * 0.5 - 0.055, 0.015)
    side_word(c, s, "RALLYE  JS", c.white, y, z + h * 0.5 - 0.023, 0.342, 0.035, 0.021, 0.09)
    side_word(
        c,
        s,
        str(c.number),
        c.black,
        y,
        z - 0.029,
        0.308 if c.number > 9 else 0.175,
        0.239,
        0.022,
        0.06,
    )


def modern_livery(c):
    k = c.slug

    def hood(m, x0, x1, y0, y1, d=0.006):
        tile("Bonnet colour", m, lambda u, y: c.bonnet(u, y, d), x0, x1, y0, y1, Z, 8, 16)

    def roof(m, x0, x1, t0, t1, d=0.005):
        tile("Roof colours", m, lambda u, t: c.canopy(u, t, d), x0, x1, t0, t1, Z, 7, 9)

    for s in sides:

        def vinyl(m, pts, d=0.007):
            side_decal(c, s, m, pts, d)

        if k == "206":
            # 2000 silver works car, red chequer motif and large outlined 206.
            vinyl(
                c.a,
                [(-1.899, 0.165), (0.842, 0.165), (0.852, 0.283), (-0.574, 0.334), (-1.732, 0.743)],
            )
            vinyl(
                c.a,
                [
                    (-1.822, 0.801),
                    (-1.751, 0.879),
                    (-0.912, 0.833),
                    (-0.544, 0.667),
                    (-0.899, 0.695),
                    (-1.129, 0.781),
                ],
            )
            vinyl(
                c.b,
                [(-1.832, 0.164), (0.777, 0.164), (0.762, 0.217), (-0.854, 0.252), (-1.832, 0.599)],
                0.011,
            )
            for i in range(3):
                y = -0.783 + i * 0.126
                vinyl(c.a, [(y, 0.672), (y + 0.068, 0.674), (y + 0.108, 0.716), (y + 0.034, 0.711)])
            side_word(c, s, "206", c.b, -0.569, 0.522, 0.428, 0.159, 0.014, 0.19)
            side_word(c, s, "clarion", c.b, 0.122, 0.367, 0.404, 0.056, 0.013, 0.08)
            side_word(c, s, "MICHELIN", c.white, 0.127, 0.254, 0.456, 0.038, 0.015)
            plate(c, s, 0.163, 0.596, 0.456, 0.344)
        elif k == "focus":
            # Diagonal blue quarter panel, flat white number field and
            # Martini flashes on the shoulders of the 2002 works Focus.
            vinyl(
                c.a,
                [
                    (-2.01, 0.161),
                    (0.966, 0.161),
                    (0.934, 0.303),
                    (-0.217, 0.334),
                    (-0.659, 0.856),
                    (-1.967, 0.951),
                ],
            )
            for j, (m, width) in enumerate([(c.sky, 0.056), (c.white, 0.022), (c.b, 0.077)]):
                shift = (0.0, 0.068, 0.107)[j]
                vinyl(
                    m,
                    [
                        (-0.863 - shift, 0.884),
                        (-0.861 - shift - width, 0.884),
                        (-0.302 - shift - width, 0.358),
                        (-0.298 - shift, 0.358),
                    ],
                    0.012,
                )
            vinyl(
                c.a, [(0.731, 0.176), (2.07, 0.175), (2.07, 0.501), (1.603, 0.533), (1.357, 0.428)]
            )
            vinyl(c.b, [(0.757, 0.269), (0.916, 0.291), (0.748, 0.758), (0.678, 0.791)], 0.012)
            side_word(c, s, "FORD", c.white, -1.301, 0.797, 0.405, 0.074, 0.018, 0.17)
            side_word(c, s, "FOCUS", c.white, -0.346, 0.258, 0.356, 0.049, 0.015, 0.15)
            side_word(c, s, "PIRELLI", c.yellow, 0.347, 0.261, 0.331, 0.056, 0.015, 0.13)
            plate(c, s, 0.192, 0.588, 0.457, 0.377)
            for m, u0, u1 in [(c.a, 0.48, 0.609), (c.sky, 0.615, 0.674), (c.b, 0.686, 0.772)]:
                hood(m, s * u0, s * u1, c.fore + 0.019, c.front_edge - 0.333)
                roof(m, s * u0, s * u1, 0.021, 0.964)
        else:
            vinyl(
                c.a,
                [
                    (-1.956, 0.161),
                    (1.947, 0.161),
                    (1.953, 0.432),
                    (0.983, 0.292),
                    (-0.286, 0.331),
                    (-0.932, 0.731),
                    (-1.885, 0.841),
                ],
            )
            vinyl(
                c.b,
                [
                    (-1.967, 0.771),
                    (-0.936, 0.671),
                    (-0.291, 0.307),
                    (0.704, 0.288),
                    (0.727, 0.33),
                    (-0.275, 0.36),
                    (-0.911, 0.746),
                    (-1.922, 0.881),
                ],
                0.011,
            )
            vinyl(c.white, [(-0.473, 0.7), (-0.303, 0.521), (-0.264, 0.521), (-0.431, 0.7)], 0.009)
            side_word(c, s, "TOTAL", c.white, -0.352, 0.519, 0.396, 0.077, 0.017)
            side_word(c, s, "CITROËN", c.white, 0.134, 0.246, 0.555, 0.077, 0.016, 0.1)
            plate(c, s, 0.204, 0.596, 0.446, 0.369)
            hood(c.a, 0.59 * s, 0.79 * s, c.fore + 0.008, c.front_edge - 0.3)
    if k == "206":
        # The works 2000 car ran Esso before the following year's Total deal.
        tile(
            "Esso oval",
            c.white,
            lambda u, t: c.bonnet(0.429 * u, 1.509 + 0.144 * t * sqrt(max(0.0, 1 - u * u)), 0.007),
            -1,
            1,
            -1,
            1,
            Z,
            18,
            6,
        )
        line(
            "Oval border",
            c.a,
            [c.bonnet(0.434 * cos(t), 1.509 + 0.149 * sin(t), 0.012) for t in sample(0, tau, 28)],
            0.008,
        )
        bonnet_word(c, "Esso", c.a, 1.51, 0.419, 0.158)
        bonnet_word(c, "PEUGEOT", c.b, 1.722, 0.556, 0.071)
        roof(c.a, -0.897, 0.897, 0.404, 0.487)
    elif k == "focus":
        hood(c.a, -0.274, 0.274, c.fore + 0.049, c.front_edge - 0.128)
        bonnet_word(c, "Ford", c.white, 1.491, 0.331, 0.133)
        bonnet_word(c, "FOCUS", c.white, 1.655, 0.343, 0.066)
        roof(c.a, -0.432, 0.432, 0.115, 0.47)
        lettering("MARTINI", c.white, lambda i, j: c.canopy(-i, 0.294 - j, 0.012), 0.713, 0.122)
    else:
        bonnet_word(c, "TOTAL", c.white, 1.574, 0.691, 0.184)
        for t in [0.0, 0.081]:
            line(
                "Bonnet chevron",
                c.chrome,
                [c.bonnet(u, 1.14 + t + abs(u) * 0.545, 0.013) for u in sample(-0.237, 0.237, 12)],
                0.018,
                6,
            )
        roof(c.white, -0.853, 0.853, 0.098, 0.96)
        lettering("CITROËN", c.a, lambda i, j: c.canopy(-i, 0.455 - j, 0.012), 1.19, 0.17)


def classic_livery(c):
    k = c.slug

    def hood(m, u0, u1, start, end, d=0.006):
        tile("Bonnet colour", m, lambda u, y: c.bonnet(u, y, d), u0, u1, start, end, Z, 6, 17)

    def roof(m, u0, u1, start, end):
        tile("Canopy flash", m, lambda u, t: c.canopy(u, t, 0.006), u0, u1, start, end, Z, 6, 9)

    def oval(m, x, y, w, h, d):
        tile(
            "Oval",
            m,
            lambda i, j: c.bonnet(
                (x + i * w * 0.5) / c.waist, y + 0.5 * j * h * sqrt(max(0, 1 - i * i)), d
            ),
            -1,
            1,
            -1,
            1,
            Z,
            19,
            6,
        )

    def bar(m, y, w, h, d):
        tile(
            "Sponsor panel",
            m,
            lambda i, j: c.bonnet(i / c.waist, j, d),
            -w * 0.5,
            w * 0.5,
            y - h * 0.5,
            y + h * 0.5,
            Z,
            8,
            7,
        )

    for s in sides:

        def band(m, y0, y1, z0, z1, h, d=0.007):
            side_decal(c, s, m, [(y0, z0), (y1, z1), (y1, z1 + h), (y0, z0 + h)], d)

        def block(m, y, z, w, h, d=0.007):
            band(m, y - w * 0.5, y + w * 0.5, z - h * 0.5, z - h * 0.5, h, d)

        def word(txt, m, y, z, w, h, d=0.013):
            side_word(c, s, txt, m, y, z, w, h, d)

        def sticker(txt, m, ink, y, z, w, h):
            block(m, y, z, w, h, 0.014)
            word(txt, ink, y, z, w * 0.865, h * 0.62, 0.018)

        def racing_number(y, z, w, h):
            block(c.white, y, z, w, h, 0.014)
            if c.number == 1:
                path = [
                    (-0.069, 0.061),
                    (-0.012, 0.12),
                    (0.036, 0.12),
                    (0.036, -0.119),
                    (-0.017, -0.119),
                    (-0.017, 0.067),
                    (-0.05, 0.034),
                ]
                side_decal(c, s, c.black, [(y + i * s, z + j) for i, j in path], 0.018)
            else:
                side_word(
                    c,
                    s,
                    str(c.number),
                    c.black,
                    y,
                    z,
                    0.281 if c.number > 9 else 0.162,
                    h * 0.754,
                    0.018,
                    0,
                )

        if k == "stratos":
            band(c.a, -0.713, 0.689, 0.178, 0.168, 0.184)
            band(c.b, -0.676, 0.662, 0.364, 0.351, 0.049)
            side_decal(
                c,
                s,
                c.a,
                [
                    (-0.61, 0.192),
                    (-0.688, 0.192),
                    (-1.655, 0.638),
                    (-1.655, 0.755),
                    (-1.008, 0.754),
                    (-0.61, 0.364),
                ],
            )
            side_decal(
                c, s, c.b, [(-0.609, 0.38), (-0.624, 0.425), (-0.952, 0.752), (-1.031, 0.752)]
            )
            for lo, hi in [(-0.675, -0.076), (0.401, 0.675)]:
                line(
                    "Rubbing strip",
                    c.black,
                    [c.side(s, y, 0.452, 0.008) for y in sample(lo, hi, 8)],
                    0.011,
                    6,
                )
            for color, x0, x1 in [(c.a, 0.310, 0.729), (c.b, 0.748, 0.897)]:
                tile(
                    "Rear flash",
                    color,
                    lambda u, y: c.boot(u * s, y, 0.005),
                    x0,
                    x1,
                    c.rear_edge + 0.113,
                    -0.788,
                    Z,
                    5,
                    12,
                )
            word("LANCIA", c.white, -0.013, 0.269, 0.585, 0.087)
            sticker("PIRELLI", c.b, c.white, -0.262, 0.543, 0.26, 0.061)
            sticker("HF", c.black, c.white, 0.525, 0.551, 0.113, 0.081)
            racing_number(0.162, 0.554, 0.433, 0.291)
        elif k in ("s4", "integrale", "037"):
            # Hand-cut red/navy/sky flashes. On the 037 they follow the
            # waist line, the Delta keeps its recognisable rising rear sash.
            if k == "037":
                for m, d, w in [
                    (c.a, 0.0, 0.036),
                    (c.sky, 0.044, 0.031),
                    (c.b, 0.082, 0.067),
                    (c.sky, 0.157, 0.031),
                    (c.a, 0.196, 0.035),
                ]:
                    band(m, -1.892, -0.518, 0.531 + d, 0.487 + d, w)
                    band(m, -0.518, 1.608, 0.487 + d, 0.565 + d, w)
                for m, u0, u1 in [
                    (c.a, 0.488, 0.54),
                    (c.sky, 0.557, 0.623),
                    (c.b, 0.637, 0.834),
                    (c.sky, 0.851, 0.903),
                    (c.a, 0.922, 0.978),
                ]:
                    hood(m, u0 * s, u1 * s, c.fore + 0.005, c.front_edge - 0.018)
                sticker("PIRELLI", c.black, c.white, 0.412, 0.303, 0.333, 0.089)
                sticker("HF", c.b, c.white, -0.362, 0.327, 0.122, 0.103)
                racing_number(0.041, 0.52, 0.377, 0.349)
            elif k == "s4":
                for m, d, w in [
                    (c.a, 0, 0.051),
                    (c.sky, 0.061, 0.041),
                    (c.b, 0.108, 0.103),
                    (c.sky, 0.219, 0.039),
                    (c.a, 0.272, 0.05),
                ]:
                    band(m, -1.931, -0.697, 0.68 + d, 0.161 + d, w)
                    band(m, -0.697, -0.49, 0.161 + d, 0.165 + d, w)
                    band(m, 0.681, 1.794, 0.594 + d, 0.51 + d, w)
                for m, u0, u1 in [
                    (c.a, 0.503, 0.552),
                    (c.sky, 0.564, 0.633),
                    (c.b, 0.647, 0.854),
                    (c.sky, 0.861, 0.905),
                    (c.a, 0.921, 0.988),
                ]:
                    hood(m, u0 * s, u1 * s, c.fore + 0.019, c.front_edge - 0.033)
                sticker("MARTINI", c.a, c.white, -0.342, 0.629, 0.335, 0.106)
                sticker("PIRELLI", c.black, c.white, -0.336, 0.45, 0.242, 0.051)
                sticker("HF", c.b, c.white, -0.368, 0.304, 0.094, 0.069)
                racing_number(0.161, 0.582, 0.488, 0.359)
                word("LANCIA", c.a, 0.169, 0.321, 0.494, 0.073)
            else:
                for m, d, w in [
                    (c.a, 0, 0.056),
                    (c.sky, 0.062, 0.047),
                    (c.b, 0.117, 0.086),
                    (c.sky, 0.211, 0.047),
                    (c.a, 0.265, 0.054),
                ]:
                    band(m, -1.923, -0.729, 0.706 + d, 0.169 + d, w)
                    band(m, -0.729, 0.496, 0.169 + d, 0.177 + d, w)
                    band(m, 0.496, 1.604, 0.177 + d, 0.694 + d, w)
                for m, u0, u1 in [
                    (c.a, 0.695, 0.742),
                    (c.sky, 0.751, 0.795),
                    (c.b, 0.81, 0.904),
                    (c.a, 0.923, 0.974),
                ]:
                    hood(m, u0 * s, u1 * s, c.fore + 0.022, c.front_edge - 0.021)
                sticker("MARTINI", c.a, c.white, -0.593, 0.65, 0.477, 0.12)
                sticker("HF", c.b, c.white, 0.534, 0.67, 0.129, 0.083)
                sticker("MICHELIN", c.a, c.white, 0.163, 0.327, 0.348, 0.061)
                racing_number(0.153, 0.656, 0.415, 0.315)
        elif k == "205":
            for j, m in enumerate([c.a, c.sky, c.yellow, c.b]):
                band(m, -1.834, -0.424, 0.592 + j * 0.059, 0.173 + j * 0.059, 0.056)
                band(m, -0.424, 0.815, 0.173 + j * 0.059, 0.173 + j * 0.059, 0.056)
                band(m, 0.813, 1.689, 0.419 + j * 0.069, 0.687 + j * 0.069, 0.065)
            hood(c.a, 0.108 * s, 0.251 * s, c.fore + 0.066, 1.37)
            hood(c.sky, 0.256 * s, 0.354 * s, c.fore + 0.066, 1.37)
            hood(c.b, 0.368 * s, 0.493 * s, c.fore + 0.066, 1.37)
            sticker("MICHELIN", c.a, c.white, 0.059, 0.275, 0.468, 0.071)
            sticker("Shell", c.yellow, c.b, -0.353, 0.653, 0.23, 0.09)
            sticker("PIONEER", c.b, c.white, -0.361, 0.538, 0.242, 0.057)
            racing_number(0.161, 0.601, 0.426, 0.357)
            word("P T S", c.black, -1.261, 0.769, 0.207, 0.034)
        elif k == "rs200":
            # 1986 factory tricolour runs off the rear shoulders, leaving
            # the oval Ford insignia on a clean white door and bonnet.
            for j, m in enumerate([c.a, c.b, c.sky]):
                side_decal(
                    c,
                    s,
                    m,
                    [
                        (-1.894, 0.603 + j * 0.086),
                        (-1.894, 0.681 + j * 0.086),
                        (-0.816 + j * 0.106, 0.681 + j * 0.086),
                        (-0.541 + j * 0.106, 0.417),
                        (-0.655 + j * 0.106, 0.417),
                        (-0.907 + j * 0.106, 0.603 + j * 0.086),
                    ],
                )
            band(c.a, -0.421, 0.769, 0.189, 0.189, 0.104)
            sticker("FORD", c.a, c.white, 0.127, 0.241, 0.439, 0.081)
            sticker("PIRELLI", c.black, c.white, -0.465, 0.591, 0.201, 0.054)
            sticker("Shell", c.yellow, c.vivid, 0.54, 0.622, 0.201, 0.077)
            racing_number(0.069, 0.593, 0.426, 0.337)
        elif k == "celica":
            # Arcing Castrol sweeps, red and green on pearl white.
            for m, shift in [(c.a, 0), (c.b, 0.162)]:
                band(m, -2.14, -0.691, 0.701 - shift, 0.308 - shift, 0.126)
                band(m, -0.691, 0.381, 0.308 - shift, 0.42 - shift, 0.126)
                band(m, 0.381, 1.263, 0.42 - shift, 0.847 - shift, 0.126)
                band(m, 1.26, 2.184, 0.847 - shift, 0.417 - shift, 0.126)
                tile(
                    "Castrol sweep",
                    m,
                    lambda u, y: c.bonnet(
                        (u + 0.141 * sin((y - c.fore) * pi * 0.861)) * s, y, 0.006
                    ),
                    0.557 + shift,
                    0.682 + shift,
                    c.fore + 0.003,
                    c.front_edge - 0.025,
                    Z,
                    5,
                    28,
                )
            word("Castrol", c.b, -0.361, 0.581, 0.401, 0.103)
            sticker("MICHELIN", c.a, c.white, 0.172, 0.252, 0.32, 0.052)
            racing_number(0.152, 0.575, 0.406, 0.334)
        else:
            # Escort RS 1994 works white/blue scheme.
            band(c.a, -2.031, -0.709, 0.41, 0.183, 0.394)
            band(c.a, -0.709, 0.723, 0.181, 0.189, 0.093)
            band(c.a, 0.711, 1.919, 0.183, 0.381, 0.222)
            band(c.b, -2.031, -0.709, 0.811, 0.58, 0.033, 0.011)
            band(c.b, 0.711, 1.919, 0.416, 0.607, 0.031, 0.011)
            for j, m in enumerate([c.sky, c.a, c.b]):
                y = -0.574 + 0.061 * j
                side_decal(
                    c, s, m, [(y, 0.256), (y + 0.04, 0.256), (y - 0.206, 0.629), (y - 0.246, 0.629)]
                )
            sticker("Mobil 1", c.white, c.a, -0.317, 0.599, 0.329, 0.096)
            sticker("MICHELIN", c.a, c.white, 0.12, 0.231, 0.498, 0.054)
            word("FORD", c.white, -1.716, 0.669, 0.269, 0.051)
            racing_number(0.162, 0.593, 0.462, 0.346)
            hood(c.a, 0.735 * s, 0.965 * s, c.fore + 0.016, c.front_edge - 0.048)
            hood(c.b, 0.667 * s, 0.713 * s, c.fore + 0.016, c.front_edge - 0.048)
    if k == "stratos":
        hood(c.a, -0.584, 0.584, c.fore + 0.037, c.front_edge - 0.037)
        roof(c.b, -0.846, 0.846, 0.039, 0.946)
        lettering(
            "LANCIA",
            c.white,
            lambda i, j: c.canopy(-i / c.roof, 0.546 - j / 0.68, 0.011),
            0.696,
            0.162,
        )
        box("Rear script panel", c.black, (0, c.rear - 0.014, 0.718), (0.826, 0.035, 0.086), 0.012)
        label("STRATOS  HF", c.white, (0, c.rear - 0.036, 0.718), 0.714, 0.053, X, Z, 0.16)
        bonnet_word(c, "ALITALIA", c.white, 1.192, 0.726, 0.147)
    elif k in ("s4", "integrale", "037"):
        y = {"s4": 1.704, "integrale": 1.419, "037": 1.656}[k]
        oval(c.b, 0, y, 0.404, 0.365, 0.006)
        bar(c.a, y, 0.755, 0.147, 0.009)
        bonnet_word(c, "MARTINI", c.white, y, 0.688, 0.102)
        lettering("LANCIA", c.a, lambda i, j: c.canopy(-i, 0.594 - j, 0.01), 1.024, 0.119)
    elif k == "205":
        bonnet_word(c, "Shell", c.black, 1.601, 0.632, 0.19)
        lettering("PEUGEOT", c.a, lambda i, j: c.canopy(-i, 0.628 - j, 0.011), 1.197, 0.105)
    elif k == "rs200":
        oval(c.a, 0, 1.672, 0.416, 0.161, 0.008)
        bonnet_word(c, "Ford", c.white, 1.672, 0.302, 0.106)
        lettering("RS 200", c.a, lambda i, j: c.canopy(-i, 0.671 - j, 0.007), 0.89, 0.123)
    elif k == "celica":
        bonnet_word(c, "Castrol", c.b, 1.744, 0.629, 0.137)
        lettering("TOYOTA", c.b, lambda i, j: c.canopy(-i, 0.574 - j, 0.008), 1.01, 0.167)
    elif k == "escort":
        bonnet_word(c, "Mobil 1", c.a, 1.732, 0.714, 0.144)
        oval(c.a, 0, 1.244, 0.382, 0.172, 0.008)
        bonnet_word(c, "Ford", c.white, 1.244, 0.294, 0.105)
