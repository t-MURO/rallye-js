"""Surface-following bumpers, lamps and air inlets."""

from math import ceil, cos, pi, sin, sqrt

from historic_mesh import (
    X,
    Y,
    Z,
    arc,
    box,
    clip,
    cylinder,
    disc,
    grid,
    label,
    lathe,
    lerp,
    lettering,
    line,
    mesh,
    ramp,
    sample,
    sheet,
    sides,
    tile,
)
from mathutils import Vector as V


def fascia(c, x, z, front=True, d=0):
    """Match the end-cap loft including its crown and lower return."""
    edge, tip = (c.front_edge, c.front) if front else (c.rear_edge, c.rear)
    s = 1 if front else -1
    h = c.height(edge) + 0.016 * (1 - (x / c.waist) ** 2)
    t = min(1, max(0, (h - z) / (h - c.sill(edge))))
    u = x / (c.waist * (1 - 0.025 * t * t))
    y = lerp(edge, tip, c.depth_fraction(u))
    y += s * ramp([(0, 0.0), (0.09, 0.016), (0.43, 0.017), (0.79, 0.009), (1, -0.027)], t)
    return V((x, y + s * d, z))


def trim(c, m, x0, x1, z0, z1, front=True, d=0.006):
    tile(
        "Fascia inlay",
        m,
        lambda x, z: fascia(c, x, z, front, d),
        x0,
        x1,
        z0,
        z1,
        Y if front else -Y,
        max(1, ceil(abs(x1 - x0) / 0.086)),
        max(1, ceil(abs(z1 - z0) / 0.059)),
    )


def badge(c, text, m, x, z, w, h, front=False, d=0.016, shear=0.08):
    lettering(
        text, m, lambda i, j: fascia(c, x + (-i if front else i), z + j, front, d), w, h, shear
    )


def decal(name, m, fn, outline, normal, step=0.066):
    """Fit vinyl, air inlets and lenses to a double-curved panel."""
    lo, hi = min(x for x, z in outline), max(x for x, z in outline)
    xs = sample(lo, hi, max(1, ceil((hi - lo) / step)))
    pts = []
    faces = []
    for a, b in zip(xs, xs[1:]):
        piece = clip(clip(outline, lambda x, z: x - a), lambda x, z: b - x)
        if len(piece) < 3:
            continue
        start = len(pts)
        pts.extend(fn(x, z) for x, z in piece)
        faces.append(tuple(range(start, len(pts))))
    if pts:
        return mesh(name, m, pts, faces, True, normal)


def panel(c, m, outline, front=True, d=0.01):
    return decal("Inset", m, lambda x, z: fascia(c, x, z, front, d), outline, Y if front else -Y)


def edge(c, m, points, front=True, d=0.014, r=0.005):
    path = []
    for (a, b), (x, z) in zip(points, points[1:]):
        for t in sample(0, 1, max(1, ceil(abs(x - a) / 0.071)))[:-1]:
            path.append(fascia(c, lerp(a, x, t), lerp(b, z, t), front, d))
    path.append(fascia(c, *points[-1], front, d))
    line("Moulding", m, path, r, 6)


def inset(c, points, front=True, d=0.009, r=0.009, frame=None):
    panel(c, c.black, points, front, d)
    edge(c, frame or c.gray, points + [points[0]], front, d + 0.001, r)


def opening(c, x0, x1, z0, z1, front=True, d=0.012, n=5):
    inset(c, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], front, d, 0.007)
    for z in sample(z0, z1, n + 1)[1:-1]:
        trim(c, c.gray, x0, x1, z, z + 0.006, front, d + 0.005)


def spotlight(c, p, axis, r, depth=0.044):
    p = V(p)
    lathe(
        "Lamp cup",
        c.black,
        p,
        axis,
        [(-depth, r * 0.71), (-depth * 0.52, r * 0.97), (-0.007, r), (0.002, r * 0.962)],
        20,
    )
    lathe(
        "Lamp bezel", c.chrome, p, axis, [(0, r * 0.96), (0.005, r * 0.95), (0.009, r * 0.86)], 20
    )
    lathe(
        "Parabolic reflector",
        c.reflector,
        p,
        axis,
        [(0.008, r * 0.87), (0.015, r * 0.57), (0.018, r * 0.019)],
        20,
    )
    disc("Bulb", c.chrome, p + axis * 0.018, r * 0.159, 0.003, axis, 10)
    vertical = X.cross(axis).normalized()
    for i in [-2, -1, 0, 1, 2]:
        y = i * r * 0.262
        w = sqrt(max(0, (r * 0.81) ** 2 - y * y))
        line(
            "Diffuser prism",
            c.white,
            [
                p + axis * (0.012 + 0.006 * (1 - (k / w) ** 2)) + X * k + vertical * y
                for k in sample(-w, w, 4)
            ],
            0.0014,
            4,
        )


def bumper(c, front, z, h, m=None, reach=0.064, depth=0.082):
    """Return the bumper around both corners, towards each arch."""
    sign = 1 if front else -1
    edge = c.front_edge if front else c.rear_edge
    reach = min(reach, max(0.033, abs(edge) - c.axle - c.arch - 0.031))
    outer = c.waist - 0.041
    points = []
    for side in sides:
        for t in sample(1, 0, 5):
            y = edge - sign * reach * t
            x = c.width(y, z) + 0.022
            points.append((V((side * x, y, z)), X * side))
        begin = points[-1][0]
        end = fascia(c, side * outer, z, front, depth)
        for t in sample(0, pi / 2, 5)[1:]:
            points.append(
                (
                    V((lerp(begin.x, end.x, 1 - cos(t)), lerp(begin.y, end.y, sin(t)), z)),
                    V((side * cos(t), sign * sin(t), 0)),
                )
            )
        if side == -1:
            points.extend(
                (fascia(c, x, z, front, depth), Y * sign) for x in sample(-outer, outer, 24)[1:-1]
            )
            split = len(points)
    points[split:] = reversed(points[split:])
    rows = []
    for p, out in points:
        rows.append(
            [
                p + out * d + Z * (u * h)
                for d, u in [
                    (-depth - 0.019, 0.5),
                    (-0.012, 0.5),
                    (0, 0.393),
                    (0, -0.394),
                    (-0.012, -0.5),
                    (-depth - 0.018, -0.5),
                ]
            ]
        )
    grid("Wraparound bumper", m or c.paint, rows, sign * Y)
    for row in [rows[0], rows[-1]]:
        sheet("Bumper cap", m or c.paint, row, -sign * Y)


def grille_badge(c, name, z, scale=1):
    w = 0.075 * scale
    h = 0.032 * scale
    e = [(w * cos(t), h * sin(t)) for t in arc(24)]
    panel(c, c.chrome, [(x, y + z) for x, y in e])
    enamel = c.a if c.slug not in ("206", "xsara") else c.black
    panel(c, enamel, [(0.9 * x, z + 0.87 * y) for x, y in e], True, 0.018)
    badge(c, name, c.white, 0, z, w * 1.41, h * 1.16, True, 0.027, 0.24)


def exhaust(c, x, z, r=0.04, count=1):
    for i in range(count):
        p = fascia(c, x + i * r * 2.23, z, False, 0.112)
        cylinder("Exhaust tip", c.chrome, p + Y * 0.269, p, r, 16)
        disc("Tail pipe bore", c.black, p - Y * 0.002, r * 0.83, 0.006, Y, 16)


def registration(c, text, z, w=0.444, h=0.114, substrate=None):
    p = fascia(c, 0, z, False, 0.023)
    box("Plate recess", c.black, p, (w + 0.032, 0.031, h + 0.029), 0.008)
    box("Registration", substrate or c.white, p - Y * 0.019, (w, 0.012, h), 0.004)
    label(text, c.black, p - Y * 0.029, w * 0.856, h * 0.633, X, Z, 0)
    for s in sides:
        disc("Plate screw", c.chrome, p + X * (s * w * 0.464) - Y * 0.027, 0.005, 0.006, Y, 7)


def bonnet_vent(c, x, w, y, h, n=5, m=None):
    x /= c.waist
    w *= 0.5 / c.waist
    tile(
        "Bonnet ventilation",
        c.black,
        lambda u, v: c.bonnet(u, v, 0.008),
        x - w,
        x + w,
        y - h * 0.5,
        y + h * 0.5,
        Z,
        5,
        6,
    )
    for pos in sample(y - h * 0.5, y + h * 0.5, n + 1)[1:-1]:
        line(
            "Cooling vane",
            m or c.gray,
            [c.bonnet(u, pos, 0.013) for u in sample(x - w, x + w, 5)],
            0.0055,
            5,
        )
