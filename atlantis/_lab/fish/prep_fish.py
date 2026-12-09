# Turn a ffish.asia scan (.glb, ~600k triangles, several chunks + a scale cube) into a light game fish:
# one mesh, nose along +x, back up (+y), centred, 1 unit long, ~FACES triangles, textures shrunk to TEX px.
# usage: blender -b --factory-startup -P prep_fish.py -- in.glb out.glb [FACES] [TEX] [flipX] [flipY] [swapUpSide]
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
src, dst = argv[0], argv[1]
FACES = int(argv[2]) if len(argv) > 2 else 6000
TEX = int(argv[3]) if len(argv) > 3 else 1024
FLIPX = len(argv) > 4 and argv[4] == '1'
FLIPY = len(argv) > 5 and argv[5] == '1'
SWAP = len(argv) > 6 and argv[6] == '1'     # big spread fins (lionfish) make the body wider than tall: swap height and thickness

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    if len(o.data.vertices) <= 64:            # the scale cube that comes with every scan
        bpy.data.objects.remove(o, do_unlink=True)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']

# bake all parent transforms in, then join into one object
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
fish = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in [o for o in bpy.context.scene.objects if o != fish]:
    bpy.data.objects.remove(o, do_unlink=True)

# weld the seams between chunks so the decimate doesn't tear them apart
bm = bmesh.new(); bm.from_mesh(fish.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4 * max(fish.dimensions))
bm.to_mesh(fish.data); bm.free()

# principal axes: longest = body length (-> x), shortest = thickness (-> z), the other = height (-> y)
import numpy as np
P = np.array([v.co[:] for v in fish.data.vertices])
c = P.mean(0); Q = P - c
w, V = np.linalg.eigh(np.cov(Q.T))
ax_len, ax_h, ax_th = V[:, 2], V[:, 1], V[:, 0]
if SWAP: ax_h, ax_th = V[:, 0], V[:, 1]
X = Q @ ax_len; Y = Q @ ax_h
# the head is the heavier end: more of the body sits on the nose side of the middle
mid = (X.max() + X.min()) / 2
if (X > mid).sum() < (X < mid).sum(): ax_len = -ax_len; X = -X
# the back is the side with the dorsal fin: the taller half of the profile
if np.percentile(Y, 99.5) < -np.percentile(Y, 0.5): ax_h = -ax_h
if FLIPX: ax_len = -ax_len
if FLIPY: ax_h = -ax_h
ax_th = np.cross(ax_len, ax_h)
# Blender is Z-up and the glTF export turns Blender +z into the game's +y, so height goes on z
R = Matrix([list(ax_len), list(-ax_th), list(ax_h)])       # rows: new x (nose), y (side), z (back)
L = (Q @ ax_len).max() - (Q @ ax_len).min()
M = Matrix.Scale(1.0 / L, 4) @ R.to_4x4() @ Matrix.Translation(-Vector(c))
fish.data.transform(M)
# centre on the bounding box
P2 = np.array([v.co[:] for v in fish.data.vertices])
cen = Vector(((P2.max(0) + P2.min(0)) / 2).tolist()); fish.data.transform(Matrix.Translation(-cen))
fish.data.update()

# shrink the mesh
n0 = len(fish.data.polygons)
mod = fish.modifiers.new('dec', 'DECIMATE'); mod.ratio = min(1.0, FACES / max(n0, 1)); mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='dec')
bpy.ops.object.shade_smooth()
print('faces', n0, '->', len(fish.data.polygons), 'dims', tuple(round(d, 3) for d in fish.dimensions))

# shrink the textures
for img in bpy.data.images:
    if img.size[0] > TEX:
        s = TEX / img.size[0]; img.scale(TEX, max(1, int(img.size[1] * s)))
    img.file_format = 'JPEG'

bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=False, export_image_format='JPEG',
                          export_jpeg_quality=85, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_apply=True, export_animations=False)
print('wrote', dst, round(os.path.getsize(dst) / 1e6, 2), 'MB')
