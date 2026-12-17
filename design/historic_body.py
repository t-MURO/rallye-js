"""Station-built body shells, wheel openings and glazed cabins.

The door skin rolls over to a narrower central bonnet and deck section.
Each model has its own longitudinal profile and glass rake. Coordinates in
the station table below are metres, measured about the axle midpoint.
"""

from bisect import bisect_right
from math import cos, pi, sin

from historic_mesh import (
    X,
    Y,
    Z,
    arc,
    box,
    cylinder,
    disc,
    grid,
    group,
    lerp,
    line,
    material,
    ramp,
    sample,
    sheet,
    sides,
    tile,
)
from mathutils import Euler
from mathutils import Vector as V

# Front y, nose z, tail z, base of rear glass (y, z), bow of the
# windscreen, side overhang and sill height.
PROFILES = {
    "stratos": (1.931, 0.506, 0.803, (-0.765, 0.801), 0.287, 0.025, 0.145),
    "037": (2.062, 0.622, 0.824, (-1.287, 0.867), 0.082, 0.013, 0.152),
    "205": (1.973, 0.762, 0.911, (-1.751, 0.914), 0.051, 0.022, 0.162),
    "rs200": (2.039, 0.602, 0.883, (-1.489, 0.894), 0.154, 0.019, 0.166),
    "s4": (2.027, 0.761, 0.948, (-1.809, 0.981), 0.061, 0.014, 0.151),
    "integrale": (2.016, 0.769, 0.892, (-1.734, 0.902), 0.043, 0.017, 0.158),
    "celica": (2.213, 0.648, 0.873, (-1.704, 0.915), 0.141, 0.031, 0.156),
    "escort": (2.115, 0.735, 0.913, (-1.643, 0.935), 0.093, 0.025, 0.157),
    "206": (2.045, 0.662, 0.907, (-1.817, 0.967), 0.167, 0.022, 0.158),
    "focus": (2.083, 0.711, 0.971, (-1.889, 1.003), 0.105, 0.036, 0.155),
    "xsara": (2.084, 0.689, 0.937, (-1.709, 0.967), 0.121, 0.023, 0.152),
}

# Main enamel, two vinyl colours, wheel enamel, entry number, alloy pattern.
TEAMS = {
    "stratos": ("f5f2e7", "047443", "da231f", "dfb24c", 14, 5),
    "037": ("f6f5ee", "19284a", "d72132", "f0eee3", 1, 5),
    "205": ("f8f6e8", "2768a4", "eb262b", "f2f1e9", 2, 5),
    "rs200": ("f3f5f1", "22599e", "7eb1d1", "edebe2", 4, 8),
    "s4": ("f7f6f0", "1a2e57", "d22035", "e8e7e1", 6, 5),
    "integrale": ("f8f7ed", "1b315b", "cf192c", "f8f5eb", 4, 8),
    "celica": ("f9f8ee", "078342", "db1d22", "e9e9dc", 3, 6),
    "escort": ("faf9f2", "20499d", "ec201b", "edeee7", 5, 9),
    "206": ("c8cbd0", "d31923", "2e3946", "e1e3df", 15, 10),
    "focus": ("fbf9ed", "172f69", "da1e39", "ebeae5", 5, 14),
    "xsara": ("db1623", "164588", "ffe02c", "ebece6", 3, 12),
}


class Shell:
    def __init__(self, spec):
        self.spec = spec
        self.slug = spec["slug"]
        self.sport = self.slug in ("stratos", "037", "rs200", "celica")
        self.boxed = self.slug in ("037", "205", "s4", "integrale", "escort")
        self.round = spec["index"] >= 10 or self.slug == "rs200"
        self.axle = spec["wheelbase"] / 2
        self.r = spec["tire"]
        self.w = spec["width"] / 2
        self.waist = spec["belt"]
        self.roof = spec["roof"]
        self.top = spec["height"]
        self.fy, self.fz = spec["cowl"]
        self.hy, self.hz = spec["header"]
        self.ay, self.az = spec["aft"]
        self.front, self.nose, self.tail, (self.by, self.bz), self.bow, self.puff, self.skirt = (
            PROFILES[self.slug]
        )
        self.rear = self.front - spec["length"]
        self.fore = self.fy - self.bow
        self.back = self.by + 0.048
        self.high = self.hy - self.bow * 0.6
        self.low = self.ay + 0.038
        self.arch = self.r + (0.049 if self.round else 0.055)
        self.curve = self.slug in ("206", "focus", "xsara")
        roundness = {
            "rs200": 0.173,
            "celica": 0.202,
            "escort": 0.122,
            "206": 0.216,
            "focus": 0.186,
            "xsara": 0.219,
        }
        self.front_edge = self.front - roundness.get(self.slug, 0.062)
        self.haunch = {
            "206": 0.094,
            "focus": 0.068,
            "xsara": 0.074,
            "celica": 0.065,
            "rs200": 0.105,
            "stratos": 0.063,
            "205": 0.058,
            "037": 0.061,
        }.get(self.slug, 0.043)
        self.rear_edge = self.rear + (0.132 if self.curve else 0.093 if self.round else 0.044)
        # Nose and rear panels run across the gap between the inner shoulders.
        f = self.front_edge
        r = self.rear_edge
        self.segmentation = [0, 0.10, 0.31, 0.52, 0.73, 0.89, 1]
        self.stations = [
            (r, self.tail),
            (lerp(r, self.back, 0.33), lerp(self.tail, self.bz, 0.55) + 0.014),
            (self.back, self.bz),
            (self.fore, self.fz),
        ]
        if self.curve:
            # The short WRC forebodies slope much more than the Group A shells.
            # Keep enough crown for the gravel tyre and a generous wheel lip.
            profile = {
                "206": [
                    (0.0, 0.008),
                    (0.18, 0.018),
                    (0.37, 0.026),
                    (0.53, 0.039),
                    (0.68, 0.059),
                    (0.79, 0.077),
                    (0.89, 0.107),
                    (0.96, 0.143),
                ],
                "focus": [
                    (0.0, 0.008),
                    (0.21, 0.024),
                    (0.46, 0.036),
                    (0.68, 0.055),
                    (0.79, 0.067),
                    (0.91, 0.094),
                    (0.97, 0.126),
                ],
                "xsara": [
                    (0.0, 0.003),
                    (0.16, 0.018),
                    (0.36, 0.039),
                    (0.60, 0.065),
                    (0.74, 0.081),
                    (0.87, 0.105),
                    (0.95, 0.133),
                ],
            }[self.slug]
            for t, drop in profile[1:]:
                self.stations.append(
                    (lerp(self.fore, f, t), self.fz - drop * (self.fz - self.nose) / 0.181)
                )
            self.stations.append((f, self.nose))
        else:
            # Distinct pressed-metal profiles between scuttle and nose.
            # Entries are normalized Y and height at the shoulder break.
            fronts = {
                "stratos": [
                    (0.182, 0.746),
                    (0.389, 0.731),
                    (0.59, 0.676),
                    (0.82, 0.572),
                    (0.96, 0.519),
                ],
                "037": [(0.182, 0.805), (0.352, 0.795), (0.613, 0.748), (0.882, 0.674)],
                "205": [(0.158, 0.862), (0.438, 0.848), (0.682, 0.817), (0.914, 0.787)],
                "rs200": [
                    (0.142, 0.846),
                    (0.292, 0.835),
                    (0.543, 0.787),
                    (0.713, 0.737),
                    (0.877, 0.673),
                    (0.966, 0.632),
                ],
                "s4": [(0.241, 0.888), (0.607, 0.849), (0.877, 0.793)],
                "integrale": [(0.205, 0.844), (0.473, 0.819), (0.711, 0.798), (0.948, 0.784)],
                "celica": [
                    (0.188, 0.828),
                    (0.373, 0.816),
                    (0.56, 0.79),
                    (0.677, 0.764),
                    (0.806, 0.733),
                    (0.921, 0.689),
                ],
                "escort": [
                    (0.19, 0.883),
                    (0.476, 0.853),
                    (0.732, 0.815),
                    (0.895, 0.78),
                    (0.969, 0.757),
                ],
            }[self.slug]
            self.stations += [(lerp(self.fore, f, t), z) for t, z in fronts] + [(f, self.nose)]
        self.stations.sort()
        self.stations = [(y, z) for y, z in self.stations if r <= y <= f]
        main, first, second, alloy, self.number, self.spokes = TEAMS[self.slug]
        self.sky = material("Competition sky", "339fd0")
        self.paint = material(
            "Competition enamel", main, 0.27, 0.39 if self.slug == "206" else 0.17
        )
        self.a = material("Team stripe", first, 0.31, 0.15)
        self.b = material("Team accent", second, 0.29, 0.12)
        self.rim = material("Magnesium alloy", alloy, 0.29, 0.42)
        self.white = material("Ivory vinyl", "f7f6ef", 0.34)
        self.black = material("Satin black", "111318", 0.55, 0.09)
        self.rubber = material("Racing rubber", "1a1b1e", 0.86, 0)
        self.gray = material("Graphite trim", "363a41", 0.43, 0.34)
        self.chrome = material("Polished reflector", "bdc6cb", 0.21, 0.69)
        self.lens = material("Lamp lens", "eeeade", 0.17, 0.35, 1, 0.15)
        self.reflector = material("Lamp reflector", "fff0cd", 0.16, 0.41, 1, 0.12)
        self.yellow = material("Amber lens", "ff961b", 0.25, 0.17, 1, 0.18)
        self.red = material("BrakeLens", "c5181c", 0.19, 0.18, 1, 0.13)
        self.glass = material("Glazing", "324961", 0.13, 0.14, 0.48)
        self.mirror = material("Mirror silver", "89a4b8", 0.22, 0.55)
        self.vivid = material("Safety red", "dc2521", 0.24, 0.15)

    def height(self, y):
        z = ramp(self.stations, y)
        if self.back < y < self.fore:
            # A bowed waist beneath the Coupé side glass, or a straight
            # folded shoulder on the Giugiaro hatchbacks.
            t = (y - self.back) / (self.fore - self.back)
            drop = {
                "stratos": 0.031,
                "037": 0.009,
                "205": 0.004,
                "rs200": 0.032,
                "s4": 0.0,
                "integrale": 0.0,
                "celica": 0.049,
                "escort": 0.015,
                "206": 0.044,
                "focus": 0.017,
                "xsara": 0.035,
            }[self.slug]
            z -= drop * sin(t * pi)
        return z

    def depth_fraction(self, u):
        # Exponent controls how the bonnet and bumpers turn into the wings.
        power = {
            "037": 1.32,
            "205": 1.14,
            "s4": 1.38,
            "integrale": 1.22,
            "stratos": 0.92,
            "celica": 0.73,
            "rs200": 0.63,
            "escort": 0.83,
            "206": 0.61,
            "focus": 0.8,
            "xsara": 0.65,
        }[self.slug]
        return max(0.0, 1 - u * u) ** power

    def width(self, y, z):
        k = self.slug
        d = abs(abs(y) - self.axle)
        end = min(1.0, max(0.0, max(y - self.front_edge + 0.24, self.rear_edge + 0.24 - y) / 0.24))
        base = self.waist + self.puff
        roll = 0.021 * ((z - 0.53) / 0.41) ** 2
        if self.boxed:
            # Square blister edges on the 037 and Delta S4, short and
            # sharply returned overfenders on the 205 and road-based Delta.
            crease, corner, blend, lip = {
                "037": (0.402, 0.477, 0.581, 0.68),
                "205": (0.289, 0.387, 0.479, 0.33),
                "s4": (0.329, 0.407, 0.519, 0.41),
                "integrale": (0.297, 0.376, 0.506, 0.29),
                "escort": (0.251, 0.342, 0.567, 0.22),
            }[k]
            flare = ramp(
                [(0, 0.987), (crease, 1), (corner, 0.957), (blend, 0.054), (blend + 0.05, 0)], d
            )
            if y > self.axle and k in ("037", "205", "s4"):
                flare = max(flare, lip)
            if y < -self.axle and k in ("037", "s4"):
                flare = max(flare, 0.64)
            upper = ramp(
                [
                    (0, 0.48),
                    (0.207, 0.63),
                    (0.345, 0.916),
                    (0.576, 1),
                    (0.669, 0.98),
                    (0.731, 0.914),
                    (0.861, 0.43),
                ],
                z,
            )
            if k == "037":
                upper = ramp(
                    [(0.16, 0.71), (0.319, 0.92), (0.5, 1), (0.716, 0.998), (0.814, 0.86)], z
                )
            roll *= 0.47 if k in ("037", "s4") else 0.71
        else:
            # The later pressed flares roll into the shoulder as well as
            # swelling around the wheel. The 206 has especially full cheeks.
            feather = {
                "stratos": 0.639,
                "rs200": 0.805,
                "celica": 0.808,
                "206": 0.637,
                "focus": 0.603,
                "xsara": 0.718,
            }[k]
            flare = max(0, 1 - (d / feather) ** 2) ** (1.09 if k == "206" else 1.49)
            upper = 0.75 + 0.25 * cos((z - 0.533) * 5.97)
            if k == "stratos" and y > 0:
                flare *= 0.722
            if k == "206":
                flare = max(flare, 0.82 * max(0, 1 - (d / 0.531) ** 4))
                upper = 0.68 + 0.32 * cos((z - 0.521) * 5.44)
            if k in ("rs200", "celica"):
                roll = 0.032 * ((z - 0.467) / 0.405) ** 2
        # The painted width excludes the 12 mm arch bead. Rounded cars
        # taper at the very end rather than using a square bumper return.
        width = base - roll + flare * upper * (self.w - base + 0.008)
        if k in ("rs200", "celica", "206", "xsara"):
            width = lerp(width, self.waist + 0.008, end**3.25)
        if k == "stratos":
            width += 0.014 * max(0, 1 - abs(y + 0.465) / 0.47)
        return max(width, self.waist + 0.008)

    def side(self, s, y, z, d=0):
        return V((s * (self.width(y, z) + d), y, z))

    def graphic(self, s, y, z, d):
        # The sheet metal is sampled at a finite number of stations. Project
        # artwork onto that loft, including the flat faces of box arches.
        i = min(len(self.ys) - 2, max(0, bisect_right(self.ys, y) - 1))
        a, b = self.ys[i : i + 2]
        t = (y - a) / (b - a)
        ea, eb = self.opening(a), self.opening(b)
        za, zb = self.skinrows[a][-1][1], self.skinrows[b][-1][1]
        l, h = lerp(ea, eb, t), lerp(za, zb, t)
        if z > h or z < l:
            return self.side(s, y, z, d)
        v = (z - l) / (h - l)
        j = min(len(self.segmentation) - 2, max(0, bisect_right(self.segmentation, v) - 1))
        t0, t1 = self.segmentation[j : j + 2]

        def width(u):
            return lerp(self.width(a, lerp(ea, za, u)), self.width(b, lerp(eb, zb, u)), t)

        x = lerp(width(t0), width(t1), (v - t0) / (t1 - t0))
        return V((s * (x + d), y, z))

    def sill(self, y):
        return (
            self.skirt + max(0.0, max(y - self.front_edge + 0.26, self.rear_edge + 0.24 - y)) * 0.2
        )

    def opening(self, y):
        d = abs(abs(y) - self.axle)
        return ramp(
            [
                (0, self.r + self.arch),
                *[
                    (self.arch * sin(t), self.r + self.arch * cos(t))
                    for t in sample(0.12, pi / 2, 14)
                ],
                (self.arch + 0.021, self.sill(y)),
            ],
            d,
        )

    def shell(self):
        group("Coachwork")
        a = self.axle
        stations = sorted(
            set(
                [
                    self.rear_edge,
                    self.front_edge,
                    self.fore,
                    self.back,
                    0,
                    *sample(self.rear_edge, self.front_edge, 40),
                    *[y for y, z in self.stations],
                    *[s * (a + d) for s in sides for d in [0, 0.495, -0.495, 0.595, -0.595]],
                    *[
                        s * a + k * self.arch * sin(t)
                        for s in sides
                        for k in sides
                        for t in sample(0.12, pi / 2, 14)
                    ],
                    *[s * a + k * (self.arch + 0.021) for s in sides for k in sides],
                ]
            )
        )
        ys = []
        for y in stations:
            if self.rear_edge <= y <= self.front_edge and (not ys or y - ys[-1] > 1e-6):
                ys.append(y)
        self.ys = ys
        ys[-1] = self.front_edge
        self.skinrows = {}
        for y in ys:
            e = self.opening(y)
            h = max(e + 0.014, self.height(y) - self.haunch)
            self.skinrows[y] = [
                (self.width(y, lerp(e, h, t)), lerp(e, h, t)) for t in self.segmentation
            ]
        for s in sides:
            skin = []
            shoulder = []
            for y in ys:
                h = self.height(y)
                wall = self.skinrows[y][-1][1]
                skin.append([(s * x, y, z) for x, z in self.skinrows[y]])
                x = self.width(y, wall)
                shoulder.append(self.top_edge(s, y, wall, h, x))
            grid("Rolled quarter and door skins", self.paint, skin, s * X, triangulate=True)
            grid("Shoulder return", self.paint, shoulder, s * X + Z)
            for axle in [-a, a]:
                opening = [y for y in ys if abs(y - axle) <= self.arch + 0.0211]
                arch = []
                liner = []
                bead = []
                for y in opening:
                    h = self.opening(y)
                    p = self.side(s, y, h)
                    rad = V((0, y - axle, max(0.0, h - self.r))).normalized()
                    outer = p + s * X * 0.009
                    arch.append(
                        [
                            p - s * X * 0.037,
                            outer,
                            outer + s * X * 0.004 + rad * 0.021,
                            p + rad * 0.039 - s * X * 0.004,
                        ]
                    )
                    liner.append([p - s * X * 0.015, V((s * (self.waist - 0.19), y, h - 0.004))])
                    bead.append(outer + rad * 0.003)
                grid("Flared wheel arch", self.paint, arch, s * X)
                grid("Dark wheel well", self.rubber, liner, -Z)
                line("Arch beading", self.black, bead, 0.004)
                sheet("Inner wheel housing", self.black, [r[-1] for r in liner], s * X)
                flap = self.vivid if self.slug == "205" else self.black
                box(
                    "Mud flap",
                    flap,
                    (s * (self.spec["track"] / 2), axle - self.arch - 0.032, 0.173),
                    (0.207, 0.018, 0.235),
                    0.006,
                    (-0.057, 0, 0),
                )
            length = a - self.arch - 0.03
            box(
                "Lower sill",
                self.black,
                (s * (self.waist + 0.003), 0, self.skirt + 0.008),
                (0.093, 2 * length, 0.041),
                0.008,
            )
            if self.curve:
                line(
                    "Rolled rocker",
                    self.paint,
                    [
                        self.side(s, y, self.skirt + 0.043, 0.002)
                        for y in sample(-length, length, 22)
                    ],
                    0.023,
                    8,
                )
            # Use the same flared surfaces for the black or painted mouldings.
            if self.slug in ("037", "205", "integrale", "s4", "escort"):
                for axle in (-a, a):
                    g = []
                    for u in sample(-0.389, 0.389, 17):
                        y = axle + u
                        h = self.height(y) - self.haunch
                        z = max(self.opening(y) + 0.026, h - 0.038)
                        g.append(self.side(s, y, z, 0.004))
                    line("Pressed arch edge", self.paint, g, 0.005, 5)
            # Narrow panel gaps track the actual curvature, including the sill.
            doorfront = min(self.fore - 0.07, 0.617)
            doorback = (
                -0.280
                if self.slug == "integrale"
                else -0.496
                if self.slug in ("205", "s4", "rs200")
                else -0.551
            )
            self.door = (doorback, doorfront)
            points = []
            for y0, y1, z0, z1 in [
                (doorfront, doorfront, 1, 0.1),
                (doorfront, doorfront - 0.127, 0.1, 0),
                (doorfront - 0.127, doorback + 0.065, 0, 0),
                (doorback + 0.065, doorback, 0, 0.135),
                (doorback, doorback, 0.135, 1),
            ]:
                for t in sample(0, 1, 7)[:-1]:
                    y = lerp(y0, y1, t)
                    z = lerp(self.skirt + 0.072, self.height(y) - 0.048, lerp(z0, z1, t))
                    points.append(self.side(s, y, z, 0.011))
            line("Door shut", self.black, points, 0.0027, 4)
            if self.slug == "integrale":
                arc_seam = [
                    (-1.165, 0.86),
                    (-1.101, 0.755),
                    (-0.987, 0.71),
                    (-0.855, 0.58),
                    (-0.770, 0.391),
                    (-0.734, 0.243),
                    (-0.686, 0.230),
                    (-0.284, 0.230),
                ]
                line(
                    "Rear door edge",
                    self.black,
                    [self.side(s, y, z, 0.009) for y, z in arc_seam],
                    0.0034,
                )
                box(
                    "Rear door handle",
                    self.black,
                    self.side(s, -0.979, 0.812, 0.009),
                    (0.021, 0.126, 0.032),
                    0.007,
                )
            self.door_handle(s, doorback)
        box(
            "Undertray",
            self.black,
            (0, 0.02, self.skirt + 0.021),
            ((self.waist - 0.175) * 2, self.spec["length"] - 0.331, 0.039),
        )
        self.deck(True)
        self.deck(False)
        self.windows()
        self.mirrors()

    def door_handle(self, s, doorback):
        # The flush paddle catches sit just below the straight beltline.
        # Later shells have a separate, curved pull above a thumb recess.
        y = doorback + 0.098
        p = self.side(s, y, self.height(y) - max(0.106, self.haunch + 0.026), 0.012)
        if self.curve or self.slug in ("celica", "escort"):
            depth = 0.008
            perimeter = [p + V((s * depth, 0.078 * cos(t), 0.027 * sin(t))) for t in arc(16)]
            sheet("Pull recess", self.gray, perimeter, s * X)
            handle = [
                p + V((s * (0.029 - 0.022 * t * t), t * 0.074, 0.006 + 0.005 * (1 - t * t)))
                for t in sample(-1, 1, 7)
            ]
            line(
                "Body colour pull",
                self.paint if self.slug != "focus" else self.black,
                handle,
                0.012,
                8,
            )
            disc(
                "Door lock", self.chrome, p + V((s * 0.014, -0.089, -0.002)), 0.009, 0.009, s * X, 8
            )
        elif self.slug in ("037", "stratos"):
            box("Door release", self.black, p, (0.017, 0.079, 0.031), 0.005)
            box(
                "Metal pull",
                self.chrome,
                p + s * X * 0.011 + Z * 0.005,
                (0.007, 0.069, 0.009),
                0.002,
            )
        else:
            box("Recessed handle", self.black, p, (0.017, 0.132, 0.036), 0.008)
            box(
                "Door catch", self.gray, p + s * X * 0.011 + Z * 0.006, (0.009, 0.095, 0.013), 0.003
            )
            disc(
                "Door lock", self.chrome, p + V((s * 0.007, -0.048, -0.028)), 0.008, 0.007, s * X, 8
            )

    def top_edge(self, s, y, wall, h, x):
        if self.slug in ("rs200", "celica", "206", "focus", "xsara"):
            profile = [
                (0, 0),
                (0.026, 0.27),
                (0.106, 0.534),
                (0.267, 0.762),
                (0.474, 0.919),
                (0.764, 0.983),
                (1, 1),
            ]
        elif self.slug == "037":
            profile = [(0, 0), (0.018, 0.754), (0.087, 0.985), (0.71, 1.1), (1, 1)]
        elif self.slug == "205":
            profile = [(0, 0), (0.033, 0.657), (0.125, 0.873), (0.708, 0.921), (1, 1)]
        elif self.slug == "stratos":
            profile = [(0, 0), (0.018, 0.44), (0.174, 0.863), (0.534, 0.935), (1, 1)]
        else:
            profile = [(0, 0), (0.063, 0.411), (0.282, 0.81), (0.687, 0.904), (1, 1)]
        return [(s * lerp(x, self.waist, u), y, lerp(wall, h, v)) for u, v in profile]

    def deck(self, front):
        s = 1 if front else -1
        edge = self.front_edge if front else self.rear_edge
        limit = self.fore if front else self.back
        end = self.front if front else self.rear
        bow = self.bow if front else -0.048

        def deck_point(u, y, lift=0):
            t = (y - limit) / (edge - limit)
            bulge = 1 - u * u
            vy = y + bow * (1 - t) ** 3 * bulge + (end - edge) * t**3 * self.depth_fraction(u)
            h = self.height(y) + bulge * (0.016 + 0.015 * sin(pi * t))
            return V((u * self.waist, vy, h + lift))

        if front:
            self.bonnet = deck_point
        else:
            self.boot = deck_point
        ys = [y for y in self.ys if (y - limit) * s >= -1e-6]
        grid(
            "Bonnet" if front else "Engine cover",
            self.paint,
            [[deck_point(u, y) for u in sample(-1, 1, 22)] for y in ys],
            Z,
        )
        h = self.height(edge)
        # Chamfered ends wrap around into the fender caps.
        outline = []
        for sign in sides:
            x, wall = self.skinrows[edge][-1]
            outline.append(self.top_edge(sign, edge, wall, h, x)[::-1])
        top = outline[0][::-1] + [deck_point(t, edge) for t in sample(-1, 1, 22)[1:-1]] + outline[1]
        rows = []
        for t, offset in [(0, 0), (0.09, 0.016), (0.43, 0.017), (0.79, 0.009), (1, -0.027)]:
            row = []
            for x, y, z in top:
                row.append((x * (1 - 0.025 * t * t), y + s * offset, lerp(z, self.sill(edge), t)))
            rows.append(row)
        grid("Nose cap" if front else "Tail panel", self.paint, rows, s * Y)
        for k in sides:
            # Close the returns from the rounded end caps onto the flanks.
            edge_row = [row[0 if k == -1 else -1] for row in rows]
            grid("End return", self.paint, [[p, self.side(k, edge, p[2])] for p in edge_row], X * k)
            line("Deck seam", self.black, [deck_point(0.974 * k, y, 0.002) for y in ys], 0.003, 4)
        line(
            "Deck lip", self.black, [deck_point(u, edge, 0.001) for u in sample(-1, 1, 22)], 0.0035
        )

    def windows(self):
        # Both end panes share the exact deck edges. The Stratos has a much
        # larger wraparound curve at the windscreen than the saloon shells.
        def roof(u, t, offset=0):
            y = lerp(self.low, self.high, t)
            y += (1 - u * u) * lerp(-0.038, self.bow * 0.6, t)
            z = lerp(self.az, self.hz, t) + sin(t * pi) * (self.top - (self.hz + self.az) / 2)
            if self.curve:
                z -= 0.028 * (1 - t) ** 5 + 0.026 * t**5
                z -= 0.020 * abs(u) ** 3
            return V((u * self.roof, y, z - 0.024 * u * u + offset))

        self.canopy = roof
        for sign in sides:
            fore = sign == 1
            base = self.fore if fore else self.back
            fn = self.bonnet if fore else self.boot

            def pane(u, t, fn=fn, base=base, fore=fore, sign=sign):
                p = fn(u, base).lerp(roof(u, int(fore)), t)
                p.y += sign * (0.056 if self.curve else 0.019) * sin(pi * t) * (1 - u * u)
                return p

            normal = Y * sign + Z
            tile(
                "Windscreen" if fore else "Backlight",
                self.glass,
                pane,
                -0.932,
                0.932,
                0.0,
                1,
                normal,
                22,
                6,
            )
            for u in sides:
                tile(
                    "A pillar" if fore else "Rear pillar",
                    self.paint,
                    pane,
                    u * 0.932,
                    u,
                    0,
                    1,
                    normal,
                    2,
                    6,
                )
                line(
                    "Weather seal",
                    self.black,
                    [pane(u * 0.927, t) for t in sample(0, 1, 8)],
                    0.009,
                    6,
                )
            for t in (0, 1):
                line("Glass seal", self.black, [pane(u, t) for u in sample(-1, 1, 22)], 0.012, 6)
            if not fore:
                self.backlight = pane
            if fore:
                self.screen = pane
        tile("Roof pressing", self.paint, lambda u, t: roof(u, t), -1, 1, 0, 1, Z, 18, 12)
        # Window cut-outs follow individual B- and C-pillar angles. The rear
        # engine cars have intake panels in place of large quarter lights.
        for s in sides:

            def glass(y, t, s=s):
                longitudinal = lerp(self.back, self.fore, y)
                bottom = V((s * self.waist, longitudinal, self.height(longitudinal)))
                p = bottom.lerp(roof(s, y), t)
                p.x += s * (0.029 if self.curve else 0.009) * sin(y * pi) * sin(t * pi)
                return p

            self.sideglass = glass
            width = {
                "stratos": 0.085,
                "037": 0.191,
                "205": 0.307,
                "s4": 0.337,
                "rs200": 0.291,
                "integrale": 0.083,
                "celica": 0.126,
                "escort": 0.144,
                "206": 0.136,
                "focus": 0.111,
                "xsara": 0.166,
            }[self.slug]
            b0 = (self.door[0] - self.back) / (self.fore - self.back)
            if self.slug in ("stratos", "037", "205", "s4", "rs200"):
                b0 = 0
            limit = 0.945 if self.sport else 0.925
            splits = [(0, self.paint), (width, self.glass)]
            if b0:
                splits.extend([(b0 - 0.021, self.black), (b0 + 0.028, self.glass)])
            splits.extend([(limit, self.paint), (1, None)])

            def frame(y, t):
                if y == 0 or y == 1:
                    return y
                x = y
                if y == width:
                    # Rounded corner at the C-pillar on later hatchbacks.
                    x += (
                        {
                            "037": -0.139,
                            "205": 0.063,
                            "rs200": 0.041,
                            "s4": -0.055,
                            "celica": 0.098,
                            "206": 0.046,
                            "focus": 0.017,
                            "xsara": -0.038,
                        }.get(self.slug, -0.012)
                    ) * t + (
                        {"206": 0.131, "focus": 0.044, "xsara": 0.096}.get(self.slug, 0.011)
                    ) * max(0, (t - 0.67) / 0.33) ** 2
                elif y == limit:
                    x -= 0.047 * t**7 if self.curve else 0.0
                else:
                    x -= ({"206": 0.013, "focus": 0.038, "xsara": 0.087}.get(self.slug, 0.064)) * t
                return x

            for (lo, m), (hi, _) in zip(splits, splits[1:]):
                tile(
                    "Side window" if m == self.glass else "Pillar",
                    m,
                    lambda u, t: glass(lerp(frame(lo, t), frame(hi, t), u), t),
                    0,
                    1,
                    0,
                    1,
                    s * X + Z * 0.18,
                    5,
                    8,
                )
                line(
                    "Window seal",
                    self.black,
                    [glass(frame(lo, t), t) for t in sample(0, 1, 8)],
                    0.007,
                )
            if self.slug in ("037", "rs200", "celica"):
                # Small fixed quarter lights on the mid-engine coupes.
                u = 0.323 if self.slug == "037" else 0.363 if self.slug == "rs200" else 0.287
                line(
                    "Quarter light divider",
                    self.black,
                    [
                        glass(u - 0.181 * t if self.slug == "037" else u + 0.012 * t, t)
                        for t in sample(0, 1, 7)
                    ],
                    0.012,
                )
            for t in (0, 1):
                line(
                    "Drip rail" if t else "Waist trim",
                    self.black,
                    [glass(y, t) for y in sample(0, 1, 18)],
                    0.012,
                )
            if self.slug == "stratos":
                line(
                    "Sliding window rail",
                    self.black,
                    [glass(y, 0.46) for y in sample(0.05, 0.94, 16)],
                    0.009,
                )
            if self.slug in ("205", "s4"):
                x = 0.319 if self.slug == "205" else 0.342
                line(
                    "Engine cover shut",
                    self.black,
                    [glass(x + 0.035 * t, t) for t in sample(0.0, 0.992, 9)],
                    0.0125,
                )
            if self.slug == "integrale":
                line(
                    "Rear vent divider",
                    self.black,
                    [glass(0.201 + 0.037 * t, t) for t in sample(0, 1, 7)],
                    0.014,
                )

    def mirrors(self):
        x, y, z, w, h, tilt, roll = self.spec["mirror"]
        for s in sides:
            p = V((s * x, y, z))
            rot = Euler((tilt, 0, s * roll))
            normal = rot.to_matrix() @ Y
            cylinder(
                "Mirror stalk",
                self.black,
                (s * (self.waist - 0.047), y + 0.074, self.height(y + 0.074) - 0.026),
                p + normal * 0.037,
                0.019,
                9,
            )

            def rounded(v):
                return (-1 if v < 0 else 1) * abs(v) ** 0.49

            round_shell = self.slug in ("037", "stratos", "206", "xsara", "celica", "rs200")
            hue = (
                self.paint
                if self.slug in ("037", "rs200", "xsara", "206", "escort")
                else self.black
            )
            if round_shell:
                m = rot.to_matrix()
                rows = []
                for depth, scale in [
                    (0, 0.948),
                    (0.016, 1),
                    (0.043, 0.881),
                    (0.059, 0.622),
                    (0.067, 0.029),
                ]:
                    rows.append(
                        [
                            p
                            + m
                            @ V(
                                (
                                    (w + 0.037) * 0.5 * scale * rounded(cos(t)),
                                    depth,
                                    (h + 0.031) * 0.5 * scale * rounded(sin(t)),
                                )
                            )
                            for t in arc(18)
                        ]
                    )
                grid("Teardrop mirror", hue, rows, closed=True)
                sheet("Mirror pane", self.mirror, rows[0], -Y)
                line("Mirror seal", self.black, rows[0] + rows[0][:1], 0.0055)
            else:
                box(
                    "Mirror housing",
                    hue,
                    p + normal * 0.036,
                    (w + 0.023, 0.069, h + 0.022),
                    0.016,
                    rot,
                )
                box("Mirror pane", self.mirror, p, (w, 0.005, h), 0.002, rot)


def exterior(spec):
    car = Shell(spec)
    car.shell()
    from historic_details import details
    from historic_livery import livery
    from historic_pods import pod
    from historic_wheels import wheels

    wheels(car)
    group("Body detailing")
    details(car)
    livery(car)
    pod(car)
