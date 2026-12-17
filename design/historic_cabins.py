"""Original historic rally cockpits, in the same Blender frame as the body.

Builds editable assemblies in the current scene and returns live instrument
and control coordinates in glTF axes. Colours and equipment correspond to
representative rally configurations, varying by chassis and event.
"""

from math import cos, sin, radians, pi, sqrt
import bpy
from mathutils import Vector as V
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
    label,
    lathe,
    line,
    material,
    mesh,
    sheet,
    sides,
)


def xyz(p):
    x, y, z = p
    return [round(x, 5), round(z, 5), round(-y, 5)]


def plate(name, mat, p, w, h, depth, cut=0.01):
    """Folded instrument panel with clipped upper shoulders."""
    x, y, z = p
    a, b = w / 2, h / 2
    pts = [(-a, -b), (a, -b), (a, b - cut), (a - cut, b), (-a + cut, b), (-a, b - cut)]
    return sheet(name, mat, [(x + i, y, z + j) for i, j in pts], depth=Y * depth)


# Frames are artistic selections. The first eight cars have distinct
# mechanical instrument arrangements, the last three use LCD clusters.
# Entries give rim radius, column rake, wheel spokes, cage paint, seat trim,
# harness colour and the three colours used by the procedural racing gloves.
TRIM = {
    4: (0.171, 0.39, 3, "353639", "212427", "ba281a", 0x23472B, 0x337352, 0xF7ECC9),
    5: (0.170, 0.33, 3, "e1dfd7", "164176", "ca3021", 0x223E75, 0xEDECE3, 0xE63428),
    6: (0.167, 0.33, 3, "d5d9d4", "1b3f7a", "c8221c", 0x233D68, 0x3665AF, 0xF6D03A),
    7: (0.170, 0.36, 3, "e6e2d9", "23262b", "bb2a22", 0x243B62, 0x5478B3, 0xF4F3DF),
    8: (0.171, 0.34, 2, "d9dcd5", "183677", "c12625", 0x203D75, 0xC72825, 0xF1EDDC),
    9: (0.165, 0.32, 3, "e7e5df", "1a356c", "ce3028", 0x263E72, 0x4165A8, 0xF4EFE2),
    10: (0.166, 0.32, 3, "ece9de", "202127", "c72525", 0xB22422, 0xEBEBE8, 0x218349),
    11: (0.168, 0.30, 3, "e3e1dd", "1f3866", "bf2b22", 0x1E3982, 0x3157AA, 0xF6F3DE),
    12: (0.162, 0.30, 3, "e8e4de", "1b1b20", "bd2222", 0x28272D, 0xC02322, 0xE9EBEC),
    13: (0.163, 0.27, 3, "dee3e9", "232629", "2d52a0", 0x173B84, 0x4B77A6, 0xF8F8E9),
    14: (0.162, 0.30, 3, "ba2224", "25252a", "c82023", 0x223665, 0xC1261B, 0xF7EFDF),
}

# Offsets in millimetres on the driver's instrument board. A second bank
# mounted in the middle of the car has its own depth and datum.
DIALS = {
    4: [("oil", -115, 12, 30), ("rpm", -30, 0, 49), ("speed", 70, 0, 43), ("water", 147, -17, 29)],
    5: [
        ("water", -154, 68, 25),
        ("oil", -124, -31, 27),
        ("rpm", -30, 4, 56),
        ("throttle", 62, 27, 32),
        ("oilTemp", 62, -38, 26),
        ("volts", 126, -14, 26),
    ],
    6: [("water", -142, -23, 26), ("oil", -83, 0, 26), ("rpm", 7, 0, 54), ("throttle", 112, -10, 37)],
    7: [("throttle", -131, -16, 30), ("rpm", -39, 4, 51), ("speed", 65, 4, 47), ("oil", 149, -26, 28)],
    8: [
        ("water", -164, 59, 26),
        ("oil", -141, -34, 28),
        ("rpm", -34, 2, 59),
        ("throttle", 81, 8, 42),
        ("oilTemp", 145, -34, 27),
    ],
    9: [
        ("oil", -130, -19, 28),
        ("water", -78, 21, 28),
        ("rpm", 13, 2, 52),
        ("throttle", 110, 14, 31),
        ("volts", 111, -48, 24),
    ],
    10: [("throttle", -111, -11, 38), ("rpm", -5, 1, 55), ("water", 91, 26, 29), ("oil", 91, -38, 28)],
    11: [("water", -128, -10, 28), ("rpm", -36, 4, 55), ("throttle", 62, 14, 33), ("oil", 130, -13, 28)],
}


class Cabin:
    def __init__(self, spec):
        self.spec = spec
        self.i = i = spec["index"]
        self.x, self.y, self.eye = spec["seat"]
        self.belt = spec["belt"]
        self.cy, self.cz = spec["cowl"]
        self.hy, self.hz = spec["header"]
        self.floor = 0.17 if i in (4, 5, 7) else 0.207
        self.radius, self.rake, self.spokes, cage, seat, belt, suit, panel, trim = TRIM[i]
        self.dark = material("Cabin trim", "131519", 0.63, 0)
        self.flock = material("Dash flock", "36373b" if i != 7 else "5d6266", 0.89, 0)
        self.satin = material("Powder coated panel", "22262c", 0.48, 0.21)
        self.alloy = material("Cabin alloy", "a8adb1", 0.32, 0.68)
        self.steel = material("Phosphate steel", "51565c", 0.46, 0.51)
        self.ivory = material("Ivory inlays", "f0ead4", 0.5, 0.04)
        self.red = material("Safety switch", "db2922", 0.4, 0.08)
        self.yellow = material("Identification tape", "ffc438", 0.43, 0.04)
        self.blue = material("Blue anodizing", "24549a", 0.43, 0.22)
        self.cage = material("Safety cell paint", cage, 0.47, 0.23)
        self.seat = material("Bucket fabric", seat, 0.81, 0)
        self.beltmat = material("Webbing", belt, 0.76, 0)
        self.meta = {
            "eye": xyz(spec["seat"]),
            "dials": [],
            "lamps": [],
            "labels": [],
            "glass": [self.belt, self.cz, self.cy, spec["roof"], self.hz, self.hy],
            "handConfig": dict(radius=self.radius, rake=self.rake, suit=suit, panel=panel, trim=trim),
        }
        self.dy = self.y + (0.665 if i in (4, 5, 7) else 0.641)
        self.dz = self.eye - (0.249 if i == 4 else 0.258)
        self.hub = V((self.x, self.y + 0.478, self.eye - (0.283 if i == 4 else 0.303)))
        self.up = V((0, self.rake, 1)).normalized()
        self.normal = V((0, -1, self.rake)).normalized()

    def structure(self):
        i = self.i
        group("Safety cell")
        base = self.floor
        x = self.belt - 0.033
        h = self.hz - 0.029
        yhead = self.hy - (0.156 if i == 4 else 0.076)
        top = self.spec["roof"] - 0.038
        rear = self.y - 0.31
        door = self.cz - 0.036
        box("Floor pan", self.satin, (0, (rear + self.cy) / 2, base), (x * 2, self.cy - rear, 0.049))
        box("Pedal bulkhead", self.dark, (0, self.cy - 0.073, (base + door) / 2), (x * 2, 0.082, door - base))
        box("Centre tunnel", self.flock, (0, 0.02, base + 0.075), (0.267, 1.22, 0.184), 0.035)
        if i <= 8:
            box("Engine bulkhead", self.satin, (0, rear - 0.025, (base + door) / 2), (x * 2, 0.042, door - base))
        else:
            line("Harness crossbar", self.cage, [(-x, rear, door - 0.09), (x, rear, door - 0.09)], 0.019, 8)
        line(
            "Windscreen rail",
            self.cage,
            [(-top, yhead, h - 0.015), (0, yhead + 0.032, h), (top, yhead, h - 0.015)],
            0.017,
            10,
        )
        if i >= 9:
            line(
                "Padded brow",
                self.dark,
                [(-top + 0.085, yhead + 0.005, h - 0.011), (-0.116, yhead + 0.025, h - 0.001)],
                0.022,
                10,
            )
            for x0 in (-top + 0.113, -0.146):
                d = (x0 + top) / top
                cylinder(
                    "Vinyl binding",
                    self.satin,
                    (x0 - 0.008, yhead + 0.033 * d, h - 0.014 * (1 - d)),
                    (x0 + 0.008, yhead + 0.033 * d, h - 0.014 * (1 - d)),
                    0.023,
                    12,
                )
        # Recessed flock lining hides the underside of the painted outer roof.
        grid(
            "Headlining",
            self.dark,
            [
                [(a * top, b, c - 0.019 * a * a) for a in (-1, -0.75, -0.3, 0, 0.3, 0.75, 1)]
                for b, c in [
                    (rear, min(self.hz, self.spec["aft"][1]) - 0.021),
                    (self.y, self.hz - 0.008),
                    (yhead + 0.008, self.hz - 0.021),
                ]
            ],
            normal=-Z,
        )
        for side in sides:
            sx = side * x
            box(
                "Door card",
                self.satin,
                (sx, (rear + self.cy) / 2, (base + door) / 2),
                (0.041, self.cy - rear, door - base),
            )
            box("Window ledge", self.dark, (sx, (rear + self.cy) / 2, door), (0.051, self.cy - rear, 0.037), 0.008)
            cylinder(
                "Door handle", self.alloy, (sx * 0.947, 0.085, door - 0.101), (sx * 0.947, 0.221, door - 0.101), 0.008
            )
            box("Latch recess", self.dark, (sx * 0.971, 0.154, door - 0.098), (0.013, 0.18, 0.045))
            pillar = [
                (sx * 0.92, self.cy - 0.191, base),
                (sx * 0.92, self.cy - 0.161, door - 0.02),
                (sx * 0.92, self.cy - 0.091, self.cz + 0.002),
                (top * side, yhead, h - 0.015),
                (top * side, rear + 0.035, min(self.spec["aft"][1] - 0.069, h)),
                (sx * 0.945, rear + 0.009, door - 0.028),
                (sx * 0.945, rear + 0.009, base),
            ]
            line("Main hoop and front leg", self.cage, pillar, 0.019 if i == 4 else 0.022, 10)
            line("Anti-intrusion bar", self.cage, [pillar[-2], (sx * 0.918, self.cy - 0.192, base + 0.073)], 0.018, 8)
            if i >= 6:
                line("Diagonal bracing", self.cage, [pillar[-1], pillar[1]], 0.017, 8)
            if i >= 9:
                line(
                    "Cage padding",
                    self.dark,
                    [V(pillar[2]).lerp(V(pillar[3]), 0.56), pillar[3], V(pillar[3]).lerp(V(pillar[4]), 0.22)],
                    0.027,
                    10,
                )
            self.bucket(side * abs(self.x), self.y - (0.04 if side == 1 else 0))
        for j in range(3):
            px = self.x + (j - 1) * 0.083
            cylinder(
                "Pedal lever",
                self.steel,
                (px, self.cy - 0.18, base + 0.32),
                (px, self.cy - 0.235, base + 0.132),
                0.009,
                7,
            )
            box(
                "Alloy pedal",
                self.alloy,
                (px, self.cy - 0.24, base + 0.134),
                (0.056, 0.013, 0.087 + j * 0.008),
                0,
                (-0.27, 0, 0),
            )
            for z in range(-2, 3):
                box(
                    "Pedal tread",
                    self.dark,
                    (px, self.cy - 0.25 + z * 0.004, base + 0.136 + z * 0.016),
                    (0.042, 0.006, 0.003),
                )
        box(
            "Navigator heel board",
            self.steel,
            (-self.x, self.cy - 0.295, base + 0.116),
            (0.368, 0.039, 0.249),
            0.012,
            (-0.5, 0, 0),
        )
        for k in range(6):
            box(
                "Footrest rib",
                self.dark,
                (-self.x, self.cy - 0.34 + k * 0.012, base + 0.077 + k * 0.022),
                (0.31, 0.008, 0.006),
            )
        # A spun alloy extinguisher brackets the navigator's seat.
        p = V((0.377, 0.19, base + 0.076))
        disc("Fire bottle", self.red, p, 0.056, 0.305, X, 12)
        for s in sides:
            disc("Bottle band", self.alloy, p + X * 0.082 * s, 0.058, 0.018, X, 12)
        disc("Valve", self.steel, p - X * 0.174, 0.023, 0.052, X, 8)

    def bucket(self, x, y):
        floor = self.floor
        top = self.eye + 0.049
        opening = [
            (floor + 0.052, 0.189, y + 0.363),
            (floor + 0.122, 0.209, y + 0.386),
            (floor + 0.212, 0.199, y + 0.185),
            (top - 0.37, 0.174, y - 0.005),
            (top - 0.246, 0.222, y + 0.041),
            (top - 0.174, 0.225, y + 0.057),
            (top - 0.122, 0.138, y - 0.02),
            (top - 0.018, 0.114, y - 0.035),
            (top, 0.084, y - 0.072),
        ]
        rows = []
        for z, w, front in opening:
            back = y - 0.11 - (z - floor) * 0.057
            rows.append(
                [
                    (x + a * w, b, z)
                    for a, b in [
                        (-0.72, back),
                        (0.72, back),
                        (1, back + 0.08),
                        (1, front),
                        (0.85, front),
                        (0.69, back + 0.088),
                        (-0.69, back + 0.088),
                        (-0.85, front),
                        (-1, front),
                        (-1, back + 0.08),
                    ]
                ]
            )
        grid("Shell and side bolsters", self.seat, rows, closed=True)
        sheet("Bucket cap", self.seat, rows[-1], normal=Z)
        box("Seat cushion", self.seat, (x, y + 0.152, floor + 0.132), (0.325, 0.406, 0.095), 0.032)
        box("Head restraint", self.seat, (x, y - 0.095, top - 0.074), (0.205, 0.083, 0.148), 0.024)
        for side in sides:
            bx = x + side * 0.083
            box("Shoulder cut-out", self.dark, (bx, y - 0.046, top - 0.20), (0.069, 0.016, 0.047), 0.006)
            path = [
                (bx, y - 0.037, top - 0.199),
                (bx, y + 0.011, top - 0.225),
                (bx, y + 0.043, top - 0.306),
                (x + side * 0.055, y + 0.093, floor + 0.176),
            ]
            grid(
                "Shoulder harness", self.beltmat, [[(a - 0.024, b, c), (a + 0.024, b, c)] for a, b, c in path], normal=Y
            )
            box("Belt adjuster", self.alloy, (bx, y + 0.048, top - 0.309), (0.059, 0.012, 0.023))
        disc("Release buckle", self.steel, (x, y + 0.096, floor + 0.183), 0.042, 0.022, Y, 10)

    def rear_mirror(self):
        group("Mirror housing")
        my = self.hy + 0.036
        mz = self.hz - 0.081
        w, h = (0.177, 0.047) if self.i == 4 else (0.201, 0.053)
        box("Mirror frame", self.dark, (0, my, mz), (w + 0.019, 0.021, h + 0.013), 0.008)
        cylinder(
            "Adjustment stem",
            self.dark,
            (0, self.hy - 0.035, self.hz - 0.016),
            (0, my + 0.006, mz + h / 2 + 0.004),
            0.006,
            9,
        )
        box("Swivel foot", self.dark, (0, my + 0.002, mz + h / 2 + 0.004), (0.033, 0.016, 0.009), 0.003)
        x, y, z, a, b, tilt, yaw = self.spec["mirror"]
        self.meta["mirrors"] = {
            "center": xyz((0, my - 0.0115, mz)),
            "size": [w, h],
            "shell": True,
            "side": [x, z, -y, a, b, yaw, 0, tilt],
        }

    def wheel(self):
        i = self.i
        p = self.hub
        n = self.normal
        r = self.radius
        group("Column shroud")
        cylinder("Steering column", self.satin, p - n * 0.236, p, 0.035, 16)
        disc("Column boss", self.steel, p - n * 0.051, 0.048, 0.057, n, 18)
        for side in sides:
            a = p - n * 0.105 + X * (0.04 * side)
            b = a + X * (side * 0.122) + self.up * 0.027
            cylinder("Column stalk", self.dark, a, b, 0.006, 8)
            cylinder("Stalk end", self.satin, b - X * (0.037 * side), b, 0.012, 9)
        group("Steering", tuple(p))
        rim = self.red if i == 7 else self.dark
        lathe("Suede steering rim", rim, p, n, [(0.017 * sin(t), r + 0.015 * cos(t)) for t in arc(10) + [0]], 56)
        # A raised leather seam follows the inside curve. Shallow thumb
        # pads make the grip thicker at three and nine on later wheels.
        lathe("Stitched rim seam", self.satin, p, n, [(0.008, r - 0.013), (0.010, r - 0.012)], 52)
        if i >= 9:
            for side in sides:
                line(
                    "Thumb rest",
                    rim,
                    [
                        p + X * side * (r - 0.006) * cos(t) + self.up * (r - 0.006) * sin(t)
                        for t in [0.0, 0.08, 0.16, 0.24, 0.31]
                    ],
                    0.0175,
                    9,
                )
        if i not in (4, 7):
            line(
                "Twelve o’clock marker",
                self.yellow,
                [p + self.up * (r * cos(t)) + X * (r * sin(t)) for t in [-0.041, 0, 0.041]],
                0.0177,
                12,
            )
        spokes = self.alloy if i in (4, 7) else self.satin
        spread = {4: 15, 5: 4, 6: -4, 7: 20, 8: 0, 9: 7, 10: 2, 11: 11, 12: 7, 13: -4, 14: 3}[i]
        for deg in [0, 180] if self.spokes == 2 else [180 + spread, -spread, 270]:
            a = radians(deg)
            u = X * cos(a) + self.up * sin(a)
            v = self.up * cos(a) - X * sin(a)
            # The Group B two-spoke wheel has a broad, straight centre bar.
            # Later wheels have thicker pads and cut-away lower spokes.
            a, b = (0.047, 0.031) if i == 8 else (0.044, 0.023) if i >= 12 else (0.036, 0.017)
            pts = [
                p + u * t + v * s + n * 0.009
                for s, t in [(-a, 0.016), (-b, r - 0.047), (-b - 0.008, r), (b + 0.008, r), (b, r - 0.047), (a, 0.016)]
            ]
            sheet("Dished spoke", spokes, pts, depth=-n * 0.012)
            if i in (4, 5, 7, 10):
                for offset, radius in [(0.071, 0.011), (0.098, 0.009), (0.122, 0.007)]:
                    disc("Bore bevel", self.steel, p + u * offset + n * 0.010, radius + 0.0015, 0.002, n, 12)
                    disc("Spoke perforation", self.dark, p + u * offset + n * 0.0115, radius, 0.002, n, 12)
            elif deg == 270 and i >= 9:
                for side in sides:
                    cylinder(
                        "Spoke reveal",
                        self.steel,
                        p + u * 0.068 + v * (0.015 * side) + n * 0.009,
                        p + u * 0.127 + v * (0.009 * side) + n * 0.009,
                        0.0018,
                        6,
                    )
            elif deg != 270:
                disc("Pushbutton surround", self.steel, p + u * 0.098 + n * 0.012, 0.015, 0.007, n, 12)
                disc(
                    "Thumb switch", self.red if deg < 0 else self.yellow, p + u * 0.098 + n * 0.018, 0.011, 0.007, n, 12
                )
                if i >= 12:
                    disc("Thumb switch", self.blue, p + u * 0.131 + n * 0.015, 0.009, 0.009, n, 10)
        disc("Wheel centre", self.steel, p, 0.055, 0.024, n, 24)
        disc("Horn bezel", self.dark, p + n * 0.014, 0.041, 0.013, n, 24)
        for a in arc(6):
            disc(
                "Hex bolt",
                self.alloy,
                p + n * 0.014 + (0.047 * cos(a)) * X + (0.047 * sin(a)) * self.up,
                0.0038,
                0.004,
                n,
                6,
            )
        self.badge()

    def badge(self):
        i, p, n = self.i, self.hub, self.normal

        def badge_shape(name, mat, path, d):
            verts = [p + n * d + X * x * 0.001 + self.up * z * 0.001 for x, z in path]
            sheet(name, mat, verts, normal=n)

        def ellipse(name, mat, w, h, d):
            badge_shape(name, mat, [(w * cos(a), h * sin(a)) for a in arc(24)], d)

        if i in (7, 11, 13):
            ellipse("Oval chrome", self.alloy, 37, 17, 0.022)
            ellipse("Blue enamel", self.blue, 35, 15, 0.0225)
            label("Ford", self.ivory, p + n * 0.0235, 0.048, 0.019, X, self.up, 0.24)
        elif i in (4, 9):
            disc("Horn centre", self.yellow, p + n * 0.021, 0.029, 0.004, n, 24)
            label("HF", self.dark, p + n * 0.024, 0.037, 0.016, X, self.up, 0.16)
            for k, m in enumerate((self.red, self.ivory, self.blue)):
                badge_shape(
                    "Racing stripe",
                    m,
                    [(-17 + k * 11, -10), (-9 + k * 11, -10), (-12 + k * 11, -14), (-20 + k * 11, -14)],
                    0.0244,
                )
        elif i in (5, 8):
            disc("Black enamel", self.satin, p + n * 0.022, 0.033, 0.004, n, 24)
            badge_shape("Crest edge", self.alloy, [(-22, 20), (22, 20), (19, -14), (0, -26), (-19, -14)], 0.025)
            badge_shape("Shield", self.yellow, [(-20, 18), (20, 18), (17, -13), (0, -23), (-17, -13)], 0.0255)
            badge_shape("Red field", self.red, [(20, 10), (17, -13), (0, -23), (-17, -13)], 0.026)
            badge_shape("Crest bar", self.dark, [(-20, 18), (20, 18), (19, 7), (-19, 7)], 0.0265)
            label("ABARTH", self.ivory, p + n * 0.0275 + self.up * 0.012, 0.034, 0.007, X, self.up)
            badge_shape(
                "Scorpion",
                self.dark,
                [
                    (-9, 6),
                    (-4, 1),
                    (0, 2),
                    (4, 1),
                    (10, 6),
                    (8, -1),
                    (4, -4),
                    (5, -9),
                    (-2, -14),
                    (-9, -10),
                    (-5, -10),
                    (0, -9),
                    (-5, -3),
                    (-9, -1),
                ],
                0.0275,
            )
        elif i in (6, 12):
            badge_shape("Peugeot enamel", self.blue, [(-21, 25), (21, 25), (21, -24), (-21, -24)], 0.0215)
            badge_shape(
                "Lion",
                self.ivory,
                [
                    (-14, 12),
                    (-8, 18),
                    (2, 18),
                    (5, 9),
                    (3, 5),
                    (10, -1),
                    (13, 8),
                    (10, 15),
                    (15, 12),
                    (15, 3),
                    (10, -5),
                    (11, -13),
                    (4, -14),
                    (6, -10),
                    (0, -7),
                    (-6, -13),
                    (-13, -13),
                    (-11, -9),
                    (-7, -8),
                    (-4, -2),
                    (-7, 1),
                    (-13, -3),
                    (-16, 1),
                    (-8, 5),
                    (-13, 6),
                    (-15, 9),
                    (-5, 9),
                    (-8, 13),
                ],
                0.0225,
            )
            label("PEUGEOT", self.ivory, p + n * 0.0235 - self.up * 0.019, 0.035, 0.005, X, self.up)
        elif i == 14:
            badge_shape("Red enamel", self.red, [(-21, 24), (21, 24), (21, -23), (-21, -23)], 0.022)
            for k in (-9, 5):
                badge_shape(
                    "Double chevron",
                    self.ivory,
                    [(-18, k), (0, k + 10), (18, k), (18, k - 7), (0, k + 3), (-18, k - 7)],
                    0.023,
                )
        else:
            label("TTE", self.ivory, p + n * 0.024, 0.041, 0.018, X, self.up, 0.19)
            for k in range(3):
                badge_shape(
                    "Racing stripe",
                    self.red,
                    [(-20 + k * 13, -11), (-10 + k * 13, -11), (-12 + k * 13, -15), (-22 + k * 13, -15)],
                    0.0244,
                )

    def controls(self):
        i = self.i
        hands = self.meta["handConfig"]
        group("Transmission console")
        z = self.floor + 0.18
        base = V((-0.066, self.y + 0.408, z)) if i == 13 else V((-0.016, self.y + 0.29, z))
        if i not in (12, 14):
            tower = 0.063 if i < 9 else (0.186 if i == 13 else 0.116)
            box("Selector tunnel", self.satin, base + Z * (tower / 2), (0.136, 0.161, tower), 0.016)
            base += Z * tower
            box("Gate surround", self.alloy, base, (0.112, 0.125, 0.007))
            if i == 13:
                # The Focus uses an electronic fore-and-aft joystick.
                box("Joystick slot", self.dark, base + Z * 0.004, (0.032, 0.088, 0.004))
                for side in sides:
                    disc("Cover fastener", self.steel, base + X * side * 0.041 + Z * 0.004, 0.004, 0.004, Z, 6)
            else:
                for j in range(4 if i == 11 else 3):
                    box(
                        "Gate slot",
                        self.dark,
                        base + Z * 0.004 + X * (j - (1.5 if i == 11 else 1)) * 0.026,
                        (0.011, 0.092, 0.004),
                    )
                box("Gate slot", self.dark, base + Z * 0.004, (0.092, 0.014, 0.004))
            grip = V(
                (
                    -0.05 if i >= 9 else -0.016,
                    base.y - (0.04 if i >= 9 else 0.019),
                    self.eye - (0.274 if i == 13 else 0.442 if i < 6 else 0.467),
                )
            )
            if i == 13:
                grip.x = -0.131
            grip.z = max(grip.z, base.z + 0.141)
            group("Selector", tuple(base))
            u = (grip - base).normalized()
            cylinder("Selector stem", self.alloy, base, grip, 0.011, 10)
            if i == 13:
                disc("Sequential joystick", self.dark, grip, 0.021, 0.098, u, 14)
                disc("Joystick cap", self.blue, grip + u * 0.049, 0.019, 0.008, u, 14)
                disc("Joystick collar", self.steel, grip - u * 0.056, 0.016, 0.013, u, 14)
            else:
                lathe(
                    "Gear knob",
                    self.ivory if i in (5, 8, 9, 10) else self.dark,
                    grip,
                    u,
                    [(-0.038, 0.012), (-0.024, 0.027), (0, 0.033), (0.019, 0.028), (0.028, 0.016), (0.029, 0.001)],
                    16,
                )
            pattern = "sequential" if i == 13 else "gate"
        else:
            base = self.hub - self.normal * 0.07
            grip = base + X * 0.131
            group("Selector", tuple(base))
            cylinder("Paddle arm", self.steel, base, grip, 0.009, 10)
            line(
                "Sequential paddle",
                self.satin,
                [base + X * 0.139 * cos(t) + self.up * 0.139 * sin(t) for t in [-0.65, -0.4, -0.2, 0, 0.2, 0.4, 0.65]],
                0.014,
                8,
            )
            pattern = "paddle"
        hands["shifter"] = {"part": "Selector", "pivot": xyz(base), "grip": xyz(grip), "pattern": pattern}
        vertical = i in (8, 10, 12, 13, 14)
        base = V((0.07 if i == 13 else -0.09, self.y + 0.405 if vertical else self.y + 0.027, z))
        height = self.eye - (0.337 if i >= 12 else 0.371)
        grip = base + V((-0.012, -0.06, height - z) if vertical else (0.006, 0.183, 0.107))
        group("Brake mount")
        box("Handbrake quadrant", self.steel, base, (0.049, 0.101, 0.047), 0.006)
        group("Handbrake", tuple(base))
        cylinder("Lever arm", self.alloy, base, grip, 0.012, 8)
        u = (grip - base).normalized()
        disc("Handbrake grip", self.dark, grip, 0.018, 0.104, u, 12)
        disc("Release button", self.alloy, grip + u * 0.058, 0.008, 0.015, u, 10)
        hands["brake"] = {
            "part": "Handbrake",
            "pivot": xyz(base),
            "grip": xyz(grip),
            "pull": 0.225 if vertical else 0.32,
        }

    def dial(self, key, p, r):
        x, y, z = p
        disc("Instrument sleeve", self.dark, p, r + 0.004, 0.018, Y, 24)
        disc(
            "Instrument rim",
            self.alloy if self.i in (4, 5, 7) else self.steel,
            (x, y - 0.009, z),
            r + 0.0015,
            0.004,
            Y,
            28,
        )
        disc("Instrument face", self.dark, (x, y - 0.012, z), r, 0.003, Y, 28)
        self.meta["dials"].append([key, *xyz((x, y - 0.014, z)), r])

    def jewel(self, key, p, r=0.006):
        x, y, z = p
        disc("Lamp bezel", self.steel, p, r + 0.002, 0.005, Y, 12)
        disc("Lamp socket", self.dark, (x, y - 0.003, z), r + 0.0004, 0.003, Y, 12)
        self.meta["lamps"].append([key, *xyz((x, y - 0.005, z)), r])

    def legend(self, p, w, h, body):
        self.meta["labels"].append([body, *xyz(p), w, h])

    def switchboard(self, x, y, z, n, rows):
        w = n * 0.043 + 0.019
        h = rows * 0.054 + 0.013
        plate("Switchboard", self.satin, (x, y, z), w, h, 0.035, 0.006)
        words = [
            "IGN",
            "START",
            "FAN",
            "PUMP",
            "MAIN",
            "SPOT",
            "AUX",
            "WASH",
            "HORN",
            "FUEL",
            "RAD",
            "WIPER",
            "HEAT",
            "LIGHT",
            "BAT",
            "NAV",
            "BEAM",
            "INT",
        ]
        if self.i in (4, 5, 8, 9):
            words = [
                "ACC",
                "AVV",
                "VENT",
                "POMPA",
                "LUCI",
                "FARI",
                "AUX",
                "LAVA",
                "CLAX",
                "BENZ",
                "RAD",
                "TERGI",
                "RISC",
                "FEND",
                "BAT",
                "NAV",
                "FARO",
                "INT",
            ]
        elif self.i in (6, 12, 14):
            words = [
                "CONT",
                "DÉM",
                "VENT",
                "POMPE",
                "FEUX",
                "PHARE",
                "AUX",
                "LAVE",
                "KLAX",
                "ESS",
                "RAD",
                "BALAI",
                "AIR",
                "ANTIB",
                "BAT",
            ]
        for row in range(rows):
            for j in range(n):
                xx = x + (j - (n - 1) / 2) * 0.043
                zz = z + ((rows - 1) / 2 - row) * 0.054
                idx = row * n + j
                self.legend((xx, y - 0.0007, zz + 0.014), 0.035, 0.010, words[idx])
                disc("Switch ferrule", self.alloy, (xx, y - 0.004, zz - 0.007), 0.009, 0.008, Y, 8)
                if idx in (1, 5, 7):
                    disc(
                        "Pushbutton",
                        self.red if idx == 1 else self.yellow,
                        (xx, y - 0.011, zz - 0.007),
                        0.007,
                        0.012,
                        Y,
                        10,
                    )
                else:
                    t = -0.018 if idx % 3 else 0.004
                    cylinder("Toggle", self.alloy, (xx, y - 0.005, zz - 0.007), (xx, y - 0.021, zz + t), 0.0025, 6)
                    disc("Toggle tip", self.dark, (xx, y - 0.021, zz + t), 0.004, 0.006, Y, 8)
        for sx in sides:
            for sz in sides:
                disc(
                    "Panel screw",
                    self.alloy,
                    (x + sx * (w / 2 - 0.006), y - 0.001, z + sz * (h / 2 - 0.006)),
                    0.0025,
                    0.003,
                    Y,
                    6,
                )

    def navigator(self, y, z):
        x = -self.x + 0.013
        if self.i <= 5:
            plate("Timing board", self.steel, (x, y, z), 0.201, 0.113, 0.044)
            for s in sides:
                xx = x + 0.048 * s
                self.dial("watch", (xx, y - 0.006, z), 0.037)
                disc("Stopwatch crown", self.alloy, (xx, y - 0.007, z + 0.044), 0.006, 0.011, Z, 8)
        else:
            plate("Trip computer", self.dark, (x, y, z), 0.218, 0.09, 0.041)
            self.legend((x, y - 0.001, z + 0.016), 0.171, 0.029, "trip")
            for j in range(7):
                box(
                    "Trip key",
                    self.red if j == 6 else self.steel,
                    (x + (j - 3) * 0.026, y - 0.004, z - 0.021),
                    (0.018, 0.007, 0.013),
                )
            line(
                "Navigator light",
                self.dark,
                [
                    (x + 0.129, y + 0.016, z - 0.033),
                    (x + 0.148, y - 0.035, z + 0.035),
                    (x + 0.136, y - 0.075, z + 0.112),
                    (x + 0.095, y - 0.089, z + 0.106),
                ],
                0.005,
                7,
            )
            cylinder(
                "Map light",
                self.satin,
                (x + 0.095, y - 0.089, z + 0.106),
                (x + 0.079, y - 0.086, z + 0.076),
                0.009,
                10,
                0.014,
            )
        cylinder(
            "Navigator grab rail",
            self.dark,
            (x - 0.119, y - 0.033, z - 0.102),
            (x + 0.119, y - 0.033, z - 0.102),
            0.013,
            10,
        )
        for s in sides:
            cylinder(
                "Grab rail mount",
                self.steel,
                (x + s * 0.119, y - 0.033, z - 0.102),
                (x + s * 0.119, y + 0.062, z - 0.102),
                0.009,
                8,
            )

    def cowl(self, x, y, z, width, height, depth):
        # A moulded eyebrow over the instruments. Its side return drops
        # below the centreline at both ends, unlike the pressed metal hoods.
        sections = []
        for j in range(17):
            t = pi * j / 16
            u = -cos(t)
            rise = height * sin(t) ** 0.67
            sections.append(
                [
                    (x + width * u * 0.5, y + d, z + rise + h)
                    for d, h in [
                        (depth, -0.024),
                        (0.026, 0),
                        (-0.024, -0.002),
                        (-0.029, -0.009),
                        (0.009, -0.017),
                        (0.03, -0.028),
                    ]
                ]
            )
        grid("Curved instrument hood", self.flock, sections, normal=Z)
        plate("Cluster base", self.flock, (x, y + 0.01, z - 0.022), width - 0.009, height * 1.52, depth, 0.016)

    def louvres(self, x, y, z, w, h, rows):
        box("Outlet surround", self.satin, (x, y + 0.039, z), (w + 0.012, 0.088, h + 0.014), 0.011)
        box("Vent recess", self.dark, (x, y - 0.006, z), (w, 0.009, h))
        for j in range(rows):
            box(
                "Louvre",
                self.steel,
                (x, y - 0.012, z + (j - (rows - 1) / 2) * h / rows),
                (w - 0.009, 0.011, 0.0026),
                0,
                (-0.25, 0, 0),
            )
        box("Air vane tab", self.satin, (x - w * 0.23, y - 0.019, z), (0.022, 0.015, 0.008))
        if w > 0.15:
            box("Vent divider", self.satin, (x, y - 0.013, z), (0.009, 0.013, h))

    def round_vent(self, x, y, z, r):
        disc("Air nozzle", self.satin, (x, y + 0.052, z), r + 0.004, 0.115, Y, 24)
        disc("Vent trim", self.steel, (x, y - 0.006, z), r, 0.008, Y, 24)
        disc("Vent recess", self.dark, (x, y - 0.011, z), r - 0.005, 0.005, Y, 24)
        for j in range(-2, 3):
            offset = j * r * 0.31
            width = sqrt((r - 0.005) ** 2 - offset**2) * 2
            box("Vent shutter", self.steel, (x, y - 0.014, z + offset), (width, 0.008, 0.003))
        box("Centre tab", self.satin, (x, y - 0.018, z), (0.012, 0.008, r * 0.76))

    def service_panels(self, y, z):
        i = self.i
        if i <= 5:
            # Mechanical trip counter with two odometer windows, a geared
            # reset knob and a knurled adjuster below the navigator clocks.
            x = 0.356
            plate("Mechanical trip case", self.dark, (x, y - 0.067, z - 0.197), 0.226, 0.093, 0.092)
            self.meta["drums"] = [*xyz((x, y - 0.075, z - 0.191)), 0.192, 0.024]
            for side in sides:
                xx = x + side * 0.051
                plate("Trip window", self.steel, (xx, y - 0.069, z - 0.191), 0.084, 0.034, 0.008, 0.003)
                for k in range(4):
                    box(
                        "Counter drum",
                        self.ivory,
                        (xx + (k - 1.5) * 0.018, y - 0.071, z - 0.191),
                        (0.016, 0.006, 0.023),
                    )
                disc("Reset", self.steel, (xx, y - 0.082, z - 0.224), 0.011, 0.039, Y, 8)
            disc("Adjustment spindle", self.alloy, (x + 0.125, y - 0.027, z - 0.194), 0.021, 0.031, X, 12)
        elif i in (6, 8, 9):
            # Serviceable fuse strip beneath the auxiliary instruments.
            x = 0.316 if i == 6 else 0.335
            plate("Fuse panel", self.satin, (x, y - 0.04, z - 0.186), 0.207, 0.065, 0.057)
            for j in range(8):
                xx = x + (j - 3.5) * 0.023
                m = [self.red, self.blue, self.yellow, self.ivory][(j // 2) % 4]
                box("Mini fuse", m, (xx, y - 0.047, z - 0.184), (0.013, 0.014, 0.025))
                for side in sides:
                    box("Fuse end", self.alloy, (xx, y - 0.05, z - 0.184 + side * 0.014), (0.015, 0.011, 0.007))
        else:
            # Intercom control heads sit where the navigator can reach
            # volume controls without disturbing the trip computer.
            x = 0.324
            plate("Intercom", self.dark, (x, y - 0.052, z - 0.191), 0.186, 0.071, 0.071, 0.008)
            for side in sides:
                xx = x + 0.056 * side
                disc("Volume dial", self.steel, (xx, y - 0.065, z - 0.193), 0.019, 0.026, Y, 14)
                box("Dial marker", self.ivory, (xx + 0.003, y - 0.078, z - 0.184), (0.003, 0.002, 0.013))
            self.legend((x, y - 0.053, z - 0.184), 0.049, 0.011, "INTERCOM")
            disc("Power", self.red, (x, y - 0.056, z - 0.206), 0.005, 0.009, Y, 8)
        # Exposed wiring is carried in one loom through the footwell.
        line(
            "Cable harness",
            self.dark,
            [
                (0.117, y - 0.029, z - 0.164),
                (0.138, y - 0.046, z - 0.232),
                (0.181, y - 0.008, z - 0.282),
                (0.209, y + 0.017, z - 0.327),
                (0.255, y + 0.051, z - 0.329),
            ],
            0.008,
            7,
        )
        for j in (-1, 1):
            line(
                "Power lead",
                self.red if j > 0 else self.blue,
                [
                    (0.108 + j * 0.005, y - 0.031, z - 0.157),
                    (0.129 + j * 0.005, y - 0.048, z - 0.236),
                    (0.16 + j * 0.009, y - 0.024, z - 0.263),
                    (0.173 + j * 0.005, y - 0.003, z - 0.285),
                ],
                0.0026,
                5,
            )

    def dashboard(self):
        group("Instruments and dashboard")
        i, x, y, z = self.i, self.x, self.dy, self.dz
        base = y + 0.056
        edge = self.belt - 0.019
        # The folded Group B fascia and later moulded dashboard have different
        # top profiles and different recesses for the navigator's instruments.
        station = base + 0.056 if i in (4, 5, 6, 8) else base + 0.026
        top = z + (0.045 if i < 9 else 0.029)
        rows = []
        for u in (-1, -0.9, -0.65, -0.3, 0, 0.4, 0.7, 0.9, 1):
            t = station - (0.022 if i < 9 else 0.048) * u * u
            rows.append(
                [
                    (u * edge, b, h)
                    for b, h in [
                        (self.cy + 0.016, self.cz - 0.032),
                        (self.cy - 0.066, self.cz - 0.011),
                        (t + 0.049, top),
                        (t + 0.011, top - 0.009),
                        (t, top - 0.029),
                        (t, z - 0.118),
                        (t + 0.029, z - 0.152),
                        (self.cy - 0.08, z - 0.206),
                    ]
                ]
            )
        grid("Dashboard crash pad", self.flock, rows, normal=(0, -1, 1), smooth=i >= 7)
        w = {
            4: 0.415,
            5: 0.426,
            6: 0.438,
            7: 0.436,
            8: 0.476,
            9: 0.433,
            10: 0.385,
            11: 0.42,
            12: 0.318,
            13: 0.289,
            14: 0.321,
        }[i]
        height = 0.202 if i in (5, 8, 9) else 0.177
        shoulder = 0.013 if i in (4, 5, 6, 8) else 0.047
        if i in (7, 10, 12, 14):
            self.cowl(x, y - 0.003, z, w + 0.041, height * 0.62, 0.161)
        else:
            plate("Binnacle", self.flock, (x, y - 0.003, z), w + 0.021, height + 0.018, 0.161, shoulder)
        plate("Instrument fascia", self.satin, (x, y - 0.009, z), w, height, 0.018, shoulder)
        box("Instrument lip", self.dark, (x, y + 0.012, z + height / 2 + 0.004), (w - 0.045, 0.069, 0.011), 0.005)
        # Lamps, gauge bezels and digital screens are registered from the same
        # coordinate system as the live driver. The game paints their faces.
        if i in DIALS:
            for key, dx, dz, r in DIALS[i]:
                self.dial(key, (x + dx * 0.001, y - 0.012, z + dz * 0.001), r * 0.001)
            for key, sx, sy in [
                ("lights", -1, 0.073),
                ("hot", -1, 0.049),
                ("brake", 1, 0.048),
                ("oilWarning", 1, 0.024),
            ]:
                self.jewel(
                    key,
                    (
                        x + sx * (w / 2 - (0.012 if i in (4, 5, 10) else 0.021)),
                        y - 0.016,
                        z + sy - (0.014 if i >= 9 else 0),
                    ),
                )
            shiftX = x + w / 2 - (0.048 if i < 9 else 0.045)
            self.jewel("shift5", (shiftX, y - 0.021, z + height / 2 - 0.014), 0.009)
        else:
            width, height = {12: (0.173, 0.094), 13: (0.172, 0.104), 14: (0.166, 0.098)}[i]
            plate("LCD surround", self.dark, (x, y - 0.023, z + 0.005), width + 0.032, height + 0.024, 0.021, 0.011)
            self.meta["screen"] = [*xyz((x, y - 0.0238, z + 0.005)), width, height]
            plate("Shift light housing", self.satin, (x, y - 0.025, z + 0.115), 0.159, 0.042, 0.066, 0.012)
            for k in range(5):
                self.jewel("shift" + str(k + 1), (x + (k - 2) * 0.028, y - 0.028, z + 0.120), 0.0076)
            for k, key in enumerate(("lights", "hot", "oilWarning", "brake")):
                self.jewel(key, (x + (0.114 if k >= 2 else -0.114), y - 0.016, z + 0.009 - (k % 2) * 0.053))
        # Service equipment sits forward of the short shift lever.
        if i in (4, 6, 7, 8, 9, 11):
            sx = 0.049 if i in (4, 8) else 0.037
            labels = {
                4: ("oilTemp", "volts"),
                6: ("oilTemp", "volts", "speed"),
                7: ("water", "volts"),
                8: ("speed", "volts"),
                9: ("speed", "oilTemp"),
                11: ("speed", "oilTemp", "volts"),
            }[i]
            # The Escort carries the distinctive three-gauge pod above
            # the centre stack. Earlier cars mount a flat bank lower down.
            az = z + {4: -0.004, 6: 0.008, 7: -0.019, 8: 0.024, 9: 0.023, 11: 0.069}[i]
            ay = base - 0.024
            if i == 11:
                self.cowl(sx, ay + 0.003, az, 0.272, 0.058, 0.115)
                self.louvres(sx, ay - 0.006, z - 0.035, 0.213, 0.054, 5)
            elif i == 7:
                self.cowl(sx, ay + 0.002, az, 0.244, 0.065, 0.09)
            elif i in (6, 8, 9):
                plate("Auxiliary backboard", self.flock, (sx, ay + 0.002, az - 0.046), 0.267, 0.222, 0.12)
            plate("Auxiliary instrument bank", self.satin, (sx, ay, az), 0.246, 0.094, 0.099)
            for k, key in enumerate(labels):
                self.dial(key, (sx + (k - (len(labels) - 1) / 2) * 0.077, ay - 0.002, az), 0.031)
            self.switchboard(sx, base - 0.047, z - (0.144 if i == 11 else 0.123), 5, 2)
        elif i == 5:
            self.switchboard(0.031, y + 0.011, z - 0.016, 6, 3)
        else:
            self.switchboard(0.009, y + 0.009, z - 0.073, 5 if i != 13 else 4, 3)
            if i == 10:
                self.cowl(0.012, y + 0.005, z + 0.031, 0.281, 0.071, 0.149)
                self.louvres(0.012, y - 0.008, z + 0.042, 0.201, 0.057, 5)
            elif i == 12:
                self.cowl(0.008, y + 0.015, z + 0.016, 0.287, 0.089, 0.148)
                for side in sides:
                    self.louvres(0.012 + side * 0.061, y - 0.006, z + 0.044, 0.106, 0.056, 4)
            elif i == 13:
                for side in sides:
                    self.round_vent(0.012 + side * 0.071, y + 0.009, z + 0.061, 0.043)
                disc("Hazard switch", self.red, (0.012, y + 0.012, z + 0.058), 0.011, 0.023, Y, 10)
            else:
                self.louvres(0.011, y - 0.006, z + 0.06, 0.243, 0.071, 6)
                box("Air control", self.red, (0.011, y - 0.019, z + 0.062), (0.027, 0.016, 0.029), 0.003)
        self.navigator(station - 0.056, z - 0.028)
        if i >= 9:
            for side in sides:
                # Slotted outer outlets. The left one abuts the instrument hood.
                ex = (edge - 0.072) * side
                if i in (12, 13):
                    self.round_vent(ex, station - 0.079, z - 0.037, 0.044)
                else:
                    self.louvres(ex, station - 0.08, z - 0.033, 0.085, 0.075, 6)
        self.service_panels(station, z)

    def bench_print(self):
        """Editable Blender scales. The browser builds the live faces separately."""
        group("Bench printing")
        # No need to ship a second set of numerals in the game file.
        bpy.data.collections["Bench printing"]["source_only"] = True
        for key, x, z, depth, r in self.meta["dials"]:
            y = -depth - 0.00015
            watch = key == "watch"
            count = 60 if watch else 50 if key == "rpm" else 30
            arcsize = 2 * pi if watch else 4.82 if key == "rpm" else 4.43
            ink = self.yellow if self.i == 9 else self.ivory
            verts = []
            faces = []
            for j in range(count + 1):
                a = (j / count - 0.5) * arcsize
                if watch:
                    a += pi
                width = 0.022 if j % 5 == 0 else 0.009
                inner = 0.76 if j % 5 == 0 else 0.87
                start = len(verts)
                for off, scale in [(-width, inner), (-width, 0.95), (width, 0.95), (width, inner)]:
                    verts.append((x + r * (sin(a) * scale + cos(a) * off), y, z + r * (cos(a) * scale - sin(a) * off)))
                faces.append((start + 3, start + 2, start + 1, start))
                if key == "rpm" and j % 5 == 0:
                    label(str(j // 5), ink, (x + r * 0.62 * sin(a), y, z + r * 0.62 * cos(a)), r * 0.13, r * 0.15, X, Z)
            mesh("Graduations", ink, verts, faces)
            disc("Spindle", self.red, (x, y - 0.0005, z), r * 0.08, 0.0006, Y, 9)
            sheet(
                "Indicating hand",
                self.red,
                [
                    (x - r * 0.081, y - 0.0007, z + r * 0.02),
                    (x - r * 0.723, y - 0.0007, z - r * 0.354),
                    (x + r * 0.025, y - 0.0007, z - r * 0.041),
                ],
                normal=-Y,
            )
        if "drums" in self.meta:
            x, z, d, w, h = self.meta["drums"]
            for side in sides:
                for k in range(4):
                    label("0", self.satin, (x + side * 0.051 + (k - 1.5) * 0.018, -d, z), 0.011, 0.016, X, Z)
        if "screen" in self.meta:
            x, z, d, w, h = self.meta["screen"]
            plate("Display glass", self.satin, (x, -d, z), w, h, 0.001, 0.004)
            label("1", self.ivory, (x - 0.052, -d - 0.0007, z), 0.027, 0.058, X, Z)
            label("1250", self.ivory, (x + 0.024, -d - 0.0007, z + 0.013), 0.079, 0.024, X, Z)
            label("RPM", self.ivory, (x + 0.024, -d - 0.0007, z - 0.018), 0.048, 0.013, X, Z)
        for key, x, z, d, w, h in self.meta["labels"]:
            if key == "trip":
                label("000.00", self.red, (x, -d - 0.0001, z), 0.116, 0.022, X, Z)
            else:
                sheet(
                    "Legend tape",
                    self.ivory,
                    [(x + w * 0.5 * a, -d, z + h * 0.5 * b) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]],
                    normal=-Y,
                )
                label(key, self.satin, (x, -d - 0.0003, z), w * 0.82, h * 0.76, X, Z)


def build_cabin(spec):
    car = Cabin(spec)
    car.structure()
    car.rear_mirror()
    car.dashboard()
    car.wheel()
    car.controls()
    car.bench_print()
    return car.meta
