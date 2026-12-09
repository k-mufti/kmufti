# Write vines.json (every vine's stem and leaves) without baking, and check it against the baked hall.glb.
# SCENE=blockout.py blender -b -P vines_dump.py -- x 1 640 main <outdir>   (the bake's own arguments)
# The stone photos and scanned models aren't needed for this: no random numbers depend on them, so the vines
# come out identical. Stand-ins keep the room script running when they're not on disk.
import bpy, os, sys, json
from mathutils.kdtree import KDTree
os.environ['HALL_BAKE'] = '1'          # build the scene only, no render
HERE = os.path.dirname(os.path.abspath(__file__))
OUTD = sys.argv[sys.argv.index('--') + 1:][4]
SCENE = os.environ.get('SCENE', 'blockout.py')
TEXSTUB = """def tex_img(nt, path, coord, noncolor=False):
    n = nt.nodes.new('ShaderNodeTexImage'); nt.links.new(coord, n.inputs['Vector']); return n
"""
MODSTUB = "    root = bpy.data.objects.new(asset, None); COL.objects.link(root); return root, []\n"
MOD = "    d = os.path.join(A, 'mod', asset)\n"
if SCENE == 'ref.py':
    hall = open(os.path.join(HERE, 'hall.py')).read()
    a = hall.index('def tex_img('); b = hall.index('\n    return n\n', a) + len('\n    return n\n')
    hall = hall[:a] + TEXSTUB + hall[b:]
    assert hall.count(MOD) == 1; hall = hall.replace(MOD, MODSTUB + MOD)
    src = open(os.path.join(HERE, 'ref.py')).read().replace("open(os.path.join(HERE, 'hall.py')).read()", "_HALL")
    NS = {**globals(), '_HALL': hall}
else:
    src = open(os.path.join(HERE, SCENE)).read()
    assert src.count(MOD) == 1; src = src.replace(MOD, MODSTUB + MOD)
    NS = dict(globals())
NS['__file__'] = os.path.join(HERE, SCENE)
exec(src, NS)
data = NS['vines_json'](); FLOOR = NS['FLOOR']
json.dump(data, open(os.path.join(OUTD, 'vines.json'), 'w'), separators=(',', ':'))
print(f"[vines] wrote {len(data['vines'])} vines, {os.path.getsize(os.path.join(OUTD, 'vines.json')) // 1024} KB")
# does it line up with what was baked? every recorded stem point should have a baked plant vertex right next to it
# (unless the bake dropped that face because the camera can't see it)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(OUTD, 'hall.glb'))
vs = [o.matrix_world @ v.co for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith('plants') for v in o.data.vertices]
kd = KDTree(len(vs)); [kd.insert(v, i) for i, v in enumerate(vs)]; kd.balance()
stem = [(s[i] / 1000, -s[i + 2] / 1000, s[i + 1] / 1000) for v in data['vines'] for s in [v['s']] for i in range(0, len(s), 3)]
d = sorted(kd.find(p)[2] for p in stem)
print(f"[vines] check: {len(vs)} baked plant vertices; of {len(stem)} recorded stem points, "
      f"{sum(x < 0.012 for x in d)} have a baked vertex within 1.2 cm, {sum(x < 0.05 for x in d)} within 5 cm; median {d[len(d) // 2]:.4f} m")
