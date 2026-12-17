"""Build the historic cars individually or as a batch using Blender 4.3 bpy."""

import argparse
import json
import sys
from pathlib import Path

import bpy
from historic_mesh import fit_text
from historic_specs import CARS
from mathutils import Matrix, Vector


def export(path):
    bpy.context.view_layer.update()
    merged = []
    for collection in bpy.context.scene.collection.children:
        if collection.get("source_only"):
            continue
        parts = [o for o in collection.objects if o.type in ("MESH", "FONT", "CURVE")]
        if not parts:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for part in parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.convert(target="MESH")
        if len(parts) > 1:
            bpy.ops.object.join()
        batch = bpy.context.object
        pivot = Vector(collection.get("pivot", (0, 0, 0)))
        batch.data.transform(Matrix.Translation(-pivot) @ batch.matrix_world)
        batch.matrix_world = Matrix.Translation(pivot)
        batch.name = collection.name
        merged.append(batch)
    bpy.ops.object.select_all(action="DESELECT")
    for batch in merged:
        batch.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_texcoords=False,
    )
    print(
        path,
        path.stat().st_size,
        "bytes",
        sum(len(o.data.loop_triangles) for o in merged),
        "triangles",
    )


def build(spec, args):
    from historic_body import exterior

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.preferences.filepaths.save_version = 0
    base = args.out / spec["slug"]
    exterior(spec)
    if not args.exterior_only:
        from historic_cabins import build_cabin

        runtime = build_cabin(spec)
        base.with_suffix(".json").write_text(json.dumps(runtime, indent=2) + "\n")
    fit_text()
    if args.blend or args.blend_dir:
        from historic_studio import save_studio

        save_studio(spec, (args.blend_dir or args.out) / (spec["slug"] + ".blend"))
    export(base.with_suffix(".glb"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cars", type=int, nargs="*", help="Game indices, or omit to generate all")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cabins", type=Path, default=Path(__file__).parent)
    parser.add_argument(
        "--blend", action="store_true", help="Also save editable native Blender files"
    )
    parser.add_argument(
        "--blend-dir", type=Path, help="Save editable Blender scenes in a separate directory"
    )
    parser.add_argument("--exterior-only", action="store_true")
    args = parser.parse_args()
    args.out = args.out.resolve()
    if args.blend_dir:
        args.blend_dir = args.blend_dir.resolve()
    args.out.mkdir(parents=True, exist_ok=True)
    if set(args.cars) - {car["index"] for car in CARS}:
        parser.error("unknown car index")
    sys.path.insert(0, str(args.cabins))
    for car in CARS:
        if not args.cars or car["index"] in args.cars:
            build(car, args)
