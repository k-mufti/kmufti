# Quick look at prepped fish: side and top view, lit from above like a sunbeam into dark teal water.
# usage: blender -b --factory-startup -P look_fish.py -- out.png a.glb [b.glb ...]
import bpy, sys, math
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
out, files = argv[0], argv[1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
sc.render.resolution_x, sc.render.resolution_y = 1400, 380 * len(files)
sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.045, 0.05, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
for i, f in enumerate(files):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in bpy.data.objects if o not in before]
    root = [o for o in new if o.parent is None]
    y = -i * 0.75
    for r in root:                      # side view (left) and a copy seen from above (right)
        r.location = (-0.6, 0, y)
        d = r.copy(); d.data = r.data; sc.collection.objects.link(d)
        d.location = (0.6, 0, y); d.rotation_euler = (math.pi / 2, 0, 0)
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4; sun.color = (1, 0.96, 0.88)
so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(-25), math.radians(10), 0)
fill = bpy.data.lights.new('fill', 'SUN'); fill.energy = 0.6; fill.color = (0.4, 0.8, 0.85)
fo = bpy.data.objects.new('fill', fill); sc.collection.objects.link(fo); fo.rotation_euler = (math.radians(200), 0, 0)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.6
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0, 0, -(len(files) - 1) * 0.375); co.location.y = -5
co.rotation_euler = (math.pi / 2, 0, 0)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('rendered', out)
