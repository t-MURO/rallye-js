"""Revolved competition tyres, brake hardware, and cast wheel inserts."""

from math import cos, sin

from historic_mesh import (
    X,
    Y,
    Z,
    arc,
    box,
    disc,
    group,
    lathe,
    lettering,
    line,
    mesh,
    sheet,
    sides,
)
from mathutils import Vector as V


def wheels(c):
    for s in sides:
        for axle in sides:
            wide = c.slug in ("stratos", "037", "s4") and axle == -1
            r = c.r
            p = V((s * c.spec["track"] / 2, axle * c.axle, r))
            group("Tire" + ("F" if axle > 0 else "R") + ("L" if s < 0 else "R"), p)
            axis = X * s
            w = 0.124 if wide else 0.101 if c.spec["year"] < 1993 else 0.109
            bore = 0.184 if c.slug == "stratos" else 0.203 if c.spec["year"] < 1994 else 0.219

            def offset(d):
                return p + d * axis

            def wheel(name, m, section, n=36):
                return lathe(name, m, p, axis, section, n)

            wheel(
                "Carcass",
                c.rubber,
                [
                    (-w, bore),
                    (-w - 0.007, bore + 0.038),
                    (-w, r - 0.026),
                    (-w + 0.021, r - 0.005),
                    (-w + 0.039, r),
                    (w - 0.039, r),
                    (w - 0.021, r - 0.005),
                    (w, r - 0.026),
                    (w + 0.007, bore + 0.038),
                    (w, bore),
                ],
            )
            for d in (-0.039, 0.039):
                wheel("Tread groove", c.black, [(d - 0.005, r + 0.0007), (d + 0.005, r + 0.0007)])
            # Scallops on the tyre shoulders and paired cuts across the tread.
            pts = []
            faces = []
            for a in arc(34):
                for b in sides:
                    i = len(pts)
                    for ax, t, rad in [
                        (-0.004, 0, 0.0013),
                        (0.066, 0.065, -0.001),
                        (0.101, 0.122, -0.024),
                        (0.101, 0.147, -0.024),
                        (0.066, 0.103, -0.001),
                        (-0.004, 0.044, 0.0013),
                    ]:
                        pts.append(offset(ax * b) + (Y * cos(a + t) + Z * sin(a + t)) * (r + rad))
                    faces.append(tuple(range(i, i + 6)))
            mesh("Chevron tread", c.black, pts, faces)
            wheel(
                "Raised lettering band",
                c.black,
                [(w + 0.006, r - 0.061), (w + 0.009, r - 0.054), (w + 0.007, r - 0.042)],
            )
            wheel(
                "Cast barrel",
                c.rim,
                [
                    (-w, bore),
                    (-w, bore + 0.006),
                    (w - 0.004, bore + 0.006),
                    (w + 0.005, bore + 0.001),
                    (w + 0.003, bore - 0.009),
                    (w - 0.008, bore - 0.013),
                    (w - 0.036, bore - 0.013),
                ],
            )
            wheel(
                "Rotor",
                c.gray,
                [
                    (w - 0.064, 0.051),
                    (w - 0.064, bore - 0.037),
                    (w - 0.049, bore - 0.037),
                    (w - 0.049, 0.051),
                ],
            )
            wheel(
                "Braking surface", c.chrome, [(w - 0.048, bore - 0.040), (w - 0.048, bore - 0.068)]
            )
            box(
                "Caliper",
                c.vivid if c.spec["year"] >= 1997 else c.gray,
                offset(w - 0.041) + Y * (bore - 0.063),
                (0.049, 0.051, 0.114),
                0.009,
            )
            disc("Wheel centre", c.rim, offset(w - 0.025), 0.067, 0.049, axis, 18)
            disc("Centre cap", c.black, offset(w + 0.002), 0.027, 0.007, axis, 14)
            disc("Axle nut", c.chrome, offset(w + 0.008), 0.017, 0.008, axis, 6)
            for a in arc(4 if c.slug in ("205", "206", "xsara") else 5):
                pos = offset(w + 0.001) + (Y * cos(a) + Z * sin(a)) * 0.043
                disc("Fastener well", c.black, pos, 0.011, 0.003, axis, 8)
                disc("Wheel nut", c.chrome, pos + axis * 0.004, 0.007, 0.008, axis, 6)
            # Raised sidewall print follows the carcass and rotates with
            # the hub. An exposed spot of colour identifies each valve.
            brand = (
                "PIRELLI"
                if c.slug in ("stratos", "037", "s4", "integrale", "focus", "rs200")
                else "MICHELIN"
            )
            ink = c.yellow if brand == "PIRELLI" else c.white
            letter_radius = r - 0.044

            def sidewall(i, j):
                a = i / letter_radius
                return offset(w + 0.0105) + (Y * (s * sin(a)) + Z * cos(a)) * (letter_radius + j)

            lettering(brand, ink, sidewall, 0.191, 0.021, 0.137)
            disc("Valve", c.black, offset(w + 0.011) + Z * (bore - 0.012), 0.005, 0.014, axis, 6)
            if c.slug in ("205", "rs200"):
                # Perforated white wheels with a dished, spun outer rim.
                wheel(
                    "Ventilated insert",
                    c.rim,
                    [(w - 0.019, 0.053), (w - 0.014, 0.086), (w - 0.011, bore - 0.012)],
                )
                count = 8 if c.slug == "205" else 12
                for a in arc(count):
                    e = Y * cos(a) + Z * sin(a)
                    f = Y * sin(a) - Z * cos(a)
                    w0 = 0.020 if c.slug == "205" else 0.014
                    slot = [
                        offset(w - 0.009) + e * (bore - 0.052 + 0.032 * cos(t)) + f * (w0 * sin(t))
                        for t in arc(10)
                    ]
                    sheet("Vent aperture", c.black, slot, axis)
                continue
            for a in arc(c.spokes):
                radial = Y * cos(a) + Z * sin(a)
                tangent = Y * sin(a) - Z * cos(a)
                if c.slug in ("stratos", "037", "s4"):
                    # The older cast five-spoke rims have deep dish and a
                    # pronounced triangular boss at each end of the spoke.
                    pts = [
                        (0.045, -0.034),
                        (0.091, -0.038),
                        (bore - 0.014, -0.051),
                        (bore - 0.008, 0),
                        (bore - 0.014, 0.051),
                        (0.091, 0.038),
                        (0.045, 0.034),
                    ]
                    depth = 0.021 if wide else 0.009
                else:
                    width = 0.010 if c.spokes > 10 else 0.014 if c.spokes > 6 else 0.024
                    pts = [
                        (0.051, -width),
                        (0.139, -width * 0.88),
                        (bore - 0.012, -width * 1.5),
                        (bore - 0.012, width * 1.5),
                        (0.139, width * 0.88),
                        (0.051, width),
                    ]
                    depth = 0.006
                sheet(
                    "Cast spoke",
                    c.rim,
                    [offset(w - depth) + radial * i + tangent * j for i, j in pts],
                    depth=-axis * 0.029,
                )
                if c.slug in ("stratos", "037", "s4"):
                    line(
                        "Pressed rib",
                        c.rim,
                        [
                            offset(w - depth) + radial * 0.062,
                            offset(w + 0.004) + radial * 0.114,
                            offset(w - depth) + radial * (bore - 0.019),
                        ],
                        0.008,
                        6,
                    )
