"""Non-exported cameras, ground and softboxes for native Blender inspection."""

from math import radians

import bpy
from historic_mesh import box, group, material
from mathutils import Matrix
from mathutils import Vector as V


def save_studio(spec, path):
    scene = bpy.context.scene
    # In the authoring file, named empties let an artist rotate complete
    # assemblies, while every spoke, screw and pedal is still editable.
    pivots = []
    for collection in scene.collection.children:
        origin = V(collection.get("pivot", (0, 0, 0)))
        if not origin.length:
            continue
        pivot = bpy.data.objects.new(collection.name + " pivot", None)
        pivot.location = origin
        pivot.empty_display_type = "PLAIN_AXES"
        pivot.empty_display_size = 0.072
        for part in collection.objects:
            part.parent = pivot
            part.matrix_parent_inverse = Matrix.Translation(-origin)
        collection.objects.link(pivot)
        pivots.append(pivot)
    group("Inspection studio")
    studio = scene.collection.children["Inspection studio"]
    studio["source_only"] = True

    def locate(name, data, position, target):
        obj = bpy.data.objects.new(name, data)
        studio.objects.link(obj)
        obj.location = position
        obj.rotation_euler = (V(target) - V(position)).to_track_quat("-Z", "Y").to_euler()
        return obj

    def camera(name, position, target, lens):
        data = bpy.data.cameras.new(name)
        data.lens = lens
        data.clip_start = 0.016
        return locate(name, data, position, target)

    center = V((0, 0.027, spec["height"] * 0.494))
    scene.camera = camera("Exterior", (-4.916, 6.412, 2.573), center, 54)
    camera("Rear three quarter", (4.737, -6.311, 2.493), center, 53)
    camera("Side elevation", (-8.27, 0, spec["height"] * 0.663), center, 55)
    if "Steering" in scene.collection.children:
        eye = V(spec["seat"])
        cockpit = camera("Driver eye", eye, eye + V((0, 3, -0.438)), 17)
        cockpit.data.angle = radians(95)
        camera(
            "Dashboard", (-0.132, eye.y - 0.403, eye.z + 0.091), (-0.088, 0.464, eye.z - 0.337), 25
        )
        camera(
            "Steering wheel and gauges",
            eye + V((-0.051, -0.079, -0.054)),
            V(scene.collection.children["Steering"]["pivot"]),
            33,
        )
    for i, (p, power, size) in enumerate(
        [
            ((-2.752, 3.713, 5.324), 481, 5.672),
            ((3.62, 1.948, 3.541), 314, 4.573),
            ((0.941, -3.464, 4.443), 412, 3.803),
        ]
    ):
        light = bpy.data.lights.new("Softbox", "AREA")
        light.energy = power
        light.shape = "DISK"
        light.size = size
        locate("Studio softbox " + str(i + 1), light, p, center)
    if "Steering" in scene.collection.children:
        eye = V(spec["seat"])
        cabin_light = bpy.data.lights.new("Cabin softbox", "AREA")
        cabin_light.energy = 1.96
        cabin_light.size = 0.541
        locate(
            "Cabin fill",
            cabin_light,
            eye + V((0.237, 0.041, 0.028)),
            eye + V((0.136, 0.688, -0.32)),
        )
    floor = box(
        "Studio floor", material("Slate", "7f8a96", 0.82, 0), (0, 0, -0.013), (84, 84, 0.02)
    )
    floor.hide_set(True)
    scene.world = bpy.data.worlds.new("Studio sky")
    scene.world.color = (0.227, 0.254, 0.292)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.render.resolution_x = 1728
    scene.render.resolution_y = 970
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.update()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.overlay.show_overlays = False
                space.shading.color_type = "MATERIAL"
                space.camera = scene.camera
                space.region_3d.view_perspective = "CAMERA"
                space.region_3d.view_camera_zoom = 7
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path.resolve()), compress=True)
    # Runtime batches have the same origins, with the pivot stored on the
    # merged mesh instead of an extra node for each object.
    for pivot in pivots:
        for part in list(pivot.children):
            part.parent = None
            part.matrix_parent_inverse = Matrix.Identity(4)
        bpy.data.objects.remove(pivot, do_unlink=True)
