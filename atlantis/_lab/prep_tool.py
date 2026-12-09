# Turn a downloaded tool model (.glb) into a light game prop: one mesh, standing up along +z (the game's +y),
# the working end (bristles, blades...) at the bottom, its tip at z = 0, centred, HEIGHT units tall,
# textures shrunk to TEX px as JPEG, Draco-compressed.
# usage: blender -b --factory-startup -P prep_tool.py -- in.glb out.glb [HEIGHT] [TEX] [flip]
import bpy, sys
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
src, dst = argv[0], argv[1]
HEIGHT = float(argv[2]) if len(argv) > 2 else 1.7
TEX = int(argv[3]) if len(argv) > 3 else 1024
FLIP = len(argv) > 4 and argv[4] == '1'     # the working end came out on top: turn it over

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
tool = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in [o for o in bpy.context.scene.objects if o != tool]: bpy.data.objects.remove(o, do_unlink=True)

if FLIP: tool.data.transform(Matrix.Rotation(3.14159265, 4, 'X'))
P = [v.co for v in tool.data.vertices]
lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)])
s = HEIGHT / (hi.z - lo.z)
tool.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
tool.data.update()
print('tris', sum(len(p.vertices) - 2 for p in tool.data.polygons), 'dims', tuple(round(d * s, 3) for d in (hi - lo)))

for img in bpy.data.images:
    if img.size[0] > TEX: img.scale(TEX, max(1, int(img.size[1] * TEX / img.size[0])))
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=False, export_image_format='JPEG', export_jpeg_quality=82,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_cameras=False, export_lights=False)
