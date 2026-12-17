"""Small modelling tools used by the historic rally exterior scripts.

Blender axes, metres. Surfaces are drawn in world space so decals follow the
same calculated curvature as the panels beneath them.
"""

from math import cos, sin, tau

import bpy
from mathutils import Matrix
from mathutils import Vector as V

X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
sides = (-1, 1)


def lerp(a, b, t):
    return a + (b - a) * t


def sample(a, b, n):
    return [lerp(a, b, i / n) for i in range(n + 1)]


def arc(n=24):
    return [i * tau / n for i in range(n)]


def ramp(keys, x):
    if x <= keys[0][0]:
        return keys[0][1]
    for (a, v), (b, w) in zip(keys, keys[1:]):
        if x <= b:
            return lerp(v, w, (x - a) / (b - a))
    return keys[-1][1]


def material(name, hexcolor, rough=0.34, metal=0.12, alpha=1, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    c = tuple((int(hexcolor[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
    m.diffuse_color = (*c, alpha)
    shader = m.node_tree.nodes.get("Principled BSDF").inputs
    for key, value in [
        ("Base Color", (*c, 1)),
        ("Roughness", rough),
        ("Metallic", metal),
        ("Alpha", alpha),
        ("Emission Color", (*c, 1)),
        ("Emission Strength", glow),
    ]:
        shader[key].default_value = value
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    return m


def group(name, pivot=(0, 0, 0)):
    global collection
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    collection["pivot"] = pivot


def put(name, data, m):
    obj = bpy.data.objects.new(name, data)
    data.materials.append(m)
    collection.objects.link(obj)
    return obj


def mesh(name, m, points, faces, smooth=False, normal=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    data.update()
    if normal is not None:
        # Choose orientation from the whole patch in case the first quad
        # tapers to a point (wheel lips, wing inlets, livery flashes).
        n = sum((face.normal * face.area for face in data.polygons), V())
        if n.dot(V(normal)) < 0:
            data.flip_normals()
    if smooth:
        for poly in data.polygons:
            poly.use_smooth = True
    return put(name, data, m)


def sheet(name, m, points, normal=None, depth=None):
    n = len(points)
    if depth is None:
        return mesh(name, m, points, [tuple(range(n))], normal=normal)
    pts = [V(p) for p in points]
    if (pts[1] - pts[0]).cross(pts[2] - pts[0]).dot(V(depth)) < 0:
        pts.reverse()
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces.extend((i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n))
    return mesh(name, m, pts + [p + V(depth) for p in pts], faces)


def grid(name, m, rows, normal=None, smooth=True, closed=False, triangulate=False):
    w = len(rows[0])
    faces = []
    for r in range(len(rows) - 1):
        for j in range(w if closed else w - 1):
            a = r * w + j
            b = r * w + (j + 1) % w
            if triangulate:
                faces.extend([(a, b, b + w), (a, b + w, a + w)])
            else:
                faces.append((a, b, b + w, a + w))
    return mesh(name, m, [p for row in rows for p in row], faces, smooth, normal)


def tile(name, m, fn, x0, x1, y0, y1, normal, nx=1, ny=1):
    return grid(
        name, m, [[fn(x, y) for x in sample(x0, x1, nx)] for y in sample(y0, y1, ny)], normal
    )


def box(name, m, center, size, r=0, rot=(0, 0, 0)):
    x, y, z = [s * 0.5 for s in size]
    pts = [(a * x, b * y, -z) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    obj = sheet(name, m, pts, depth=(0, 0, 2 * z))
    obj.location = center
    obj.rotation_euler = rot
    if r:
        bevel = obj.modifiers.new("Folded edge", "BEVEL")
        bevel.segments = 2
        bevel.width = r
        bevel.harden_normals = True
        obj.modifiers.new("Sheet normals", "WEIGHTED_NORMAL").keep_sharp = True
    return obj


def cylinder(name, m, a, b, r, n=10, r2=None):
    a, b = V(a), V(b)
    rot = (b - a).to_track_quat("Z", "Y")
    points = [
        p + rot @ V((radius * cos(t), radius * sin(t), 0))
        for p, radius in [(a, r), (b, r if r2 is None else r2)]
        for t in arc(n)
    ]
    faces = [(i, (i + 1) % n, (i + 1) % n + n, n + i) for i in range(n)]
    faces.extend([tuple(reversed(range(n))), tuple(range(n, 2 * n))])
    obj = mesh(name, m, points, faces)
    for i in range(n):
        obj.data.polygons[i].use_smooth = True
    return obj


def disc(name, m, p, r, depth, axis, n=16):
    return cylinder(name, m, V(p) - axis * depth / 2, V(p) + axis * depth / 2, r, n)


def lathe(name, m, center, axis, profile, n=24):
    """A turned cross-section, specified as (distance along axis, radius)."""
    rot = axis.to_track_quat("Z", "Y")
    return grid(
        name,
        m,
        [
            [V(center) + rot @ V((radius * cos(t), radius * sin(t), d)) for t in arc(n)]
            for d, radius in profile
        ],
        closed=True,
    )


def line(name, m, points, r=0.003, n=5):
    """One indexed tube for a seam, trim strip, cable or rail."""
    path = [V(p) for p in points]
    side = (path[1] - path[0]).orthogonal().normalized()
    rows = []
    for i, p in enumerate(path):
        direction = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        up = direction.cross(side).normalized()
        side = up.cross(direction)
        rows.append([p + r * (side * cos(t) + up * sin(t)) for t in arc(n)])
    return grid(name, m, rows, closed=True)


def label(body, m, center, width, height, right, up, shear=0):
    """Use Blender's bundled typeface so rebuilding needs no system fonts."""
    font = bpy.data.curves.new("Cut vinyl", "FONT")
    font.body = body
    font.align_x = "CENTER"
    font.align_y = "CENTER"
    font.resolution_u = 2
    font.shear = shear
    obj = put("Lettering " + body, font, m)
    obj.location = center
    obj.rotation_euler = Matrix([right, up, V(right).cross(V(up))]).transposed().to_euler()
    # Fit all text objects together after the dependency graph has updated.
    obj["dimensions"] = (width, height)
    return obj


def fit_text():
    bpy.context.view_layer.update()
    for obj in bpy.context.scene.objects:
        if obj.type == "FONT" and "dimensions" in obj:
            width, height = obj["dimensions"]
            obj.scale = (
                width / max(0.001, obj.dimensions.x),
                height / max(0.001, obj.dimensions.y),
                1,
            )


def lettering(body, m, project, w, h, shear=0.08):
    """Conform a glyph outline to a panel instead of floating above it."""
    font = bpy.data.curves.new("Projected lettering", "FONT")
    font.body = body
    font.shear = shear
    font.offset = 0.009
    font.resolution_u = 2
    obj = put("Decal " + body, font, m)
    data = bpy.data.meshes.new_from_object(obj)
    data.materials.clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(font)
    coords = [v.co.copy() for v in data.vertices]
    x0, x1 = min(v.x for v in coords), max(v.x for v in coords)
    y0, y1 = min(v.y for v in coords), max(v.y for v in coords)
    for vertex, v in zip(data.vertices, coords):
        vertex.co = project(((v.x - x0) / (x1 - x0) - 0.5) * w, ((v.y - y0) / (y1 - y0) - 0.5) * h)
    data.update()
    obj = put("Vinyl " + body, data, m)
    return obj


def clip(poly, distance):
    """Clip a decal to the positive side of a panel boundary."""
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        da, db = distance(*a), distance(*b)
        if da >= 0:
            out.append(a)
        if (da > 0 and db < 0) or (da < 0 and db > 0):
            t = da / (da - db)
            out.append((lerp(a[0], b[0], t), lerp(a[1], b[1], t)))
    return out
