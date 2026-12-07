# Headless lightmap bake for Atlantis: Echo.
# blender -b -P bake.py -- <in_dir> <out_dir> <struct_res> <samples_ambient> <samples_lamps> [preview]
import bpy, bmesh, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = argv[0], argv[1]
RES_S = int(argv[2]); SPP_A = int(argv[3]); SPP_B = int(argv[4])
PREVIEW = len(argv) > 5 and argv[5] == 'preview'
GROUND_RES = max(512, RES_S // 2)
os.makedirs(OUT, exist_ok=True)
t0 = time.time()
def log(*a): print(f'[bake {time.time() - t0:6.1f}s]', *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- scene from the game
meta = json.load(open(os.path.join(IN, 'scene.json')))
blob = open(os.path.join(IN, 'scene.bin'), 'rb').read()
def arr(ref, dt): o, n = ref; return np.frombuffer(blob, dtype=dt, count=n, offset=o)

C = Matrix.Rotation(math.radians(90), 4, 'X')   # three.js (y up) -> Blender (z up)
Ci = C.inverted()
def conv(p): return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
def cvec(v): return Vector((v[0], -v[2], v[1]))

coll = scene.collection
objs = {'target': [], 'ground': [], 'occ': [], 'emit': []}
for it in meta['items']:
    P = conv(arr(it['pos'], np.float32).reshape(-1, 3).astype(np.float64))
    I = arr(it['idx'], np.uint32).reshape(-1, 3)
    me = bpy.data.meshes.new(it['name'])
    me.from_pydata(P.tolist(), [], I.tolist())
    loops = I.ravel()
    if 'nor' in it:
        N = conv(arr(it['nor'], np.float32).reshape(-1, 3).astype(np.float64))
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        me.normals_split_custom_set_from_vertices(N.tolist())
    if 'uv0' in it:
        uv = arr(it['uv0'], np.float32).reshape(-1, 2).copy()
        if it['kind'] == 'target': uv[:, 1] = 1 - uv[:, 1]   # glTF export flips v back
        l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', uv[loops].ravel())
    if 'uv1' in it:
        uv = arr(it['uv1'], np.float32).reshape(-1, 2)
        l = me.uv_layers.new(name='LM'); l.data.foreach_set('uv', uv[loops].ravel()); me.uv_layers.active = l
    me.update()
    ob = bpy.data.objects.new(it['name'], me)
    M = Matrix([it['matrix'][i::4] for i in range(4)])   # column-major -> rows
    ob.matrix_world = C @ M @ Ci
    coll.objects.link(ob)
    ob['albedo'] = it['albedo']
    if 'emit' in it: ob['emit'] = it['emit']
    objs[it['kind']].append(ob)
log('built', {k: len(v) for k, v in objs.items()})

# ---------------------------------------------------------------- lightmap UVs for the architecture
def area(ob):
    me = ob.data; s = ob.matrix_world.to_3x3()
    return sum((s @ (me.vertices[p.vertices[1]].co - me.vertices[p.vertices[0]].co)).cross(s @ (me.vertices[p.vertices[2]].co - me.vertices[p.vertices[0]].co)).length / 2 for p in me.polygons)
tot = sum(area(o) for o in objs['target'])
log(f'target area {tot:.0f} m2 -> ~{math.sqrt(tot / (RES_S * RES_S * 0.6)) * 100:.1f} cm per texel at {RES_S}')

for ob in objs['target']:
    l = ob.data.uv_layers.new(name='LM'); ob.data.uv_layers.active = l
bpy.ops.object.select_all(action='DESELECT')
for ob in objs['target']: ob.select_set(True)
bpy.context.view_layer.objects.active = objs['target'][0]
# smart project needs real scale: apply it into a temp copy? Smart UV works in object space, so islands
# would be sized by local scale. Scale is near 1 everywhere except a couple of stretched pieces; fine.
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.05, island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin_method='FRACTION', margin=(0.004 if RES_S <= 1024 else 0.002), shape_method='CONCAVE')
bpy.ops.object.mode_set(mode='OBJECT')
log('unwrapped')

# ---------------------------------------------------------------- materials
def img(name, res):
    im = bpy.data.images.new(name, res, res, alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Linear Rec.709'
    im.generated_color = (0, 0, 0, 0)
    return im
IM = {
    'struct': {'a': img('struct_a', RES_S), 'b': img('struct_b', RES_S)},
    'seabed': {'a': img('seabed_a', GROUND_RES), 'b': img('seabed_b', GROUND_RES)},
    'plaza': {'a': img('plaza_a', GROUND_RES), 'b': img('plaza_b', GROUND_RES)},
}
bake_nodes = []   # (node, group)
def bake_mat(albedo, group):
    m = bpy.data.materials.new(f'{group}_{len(bake_nodes)}'); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*albedo, 1); bsdf.inputs['Roughness'].default_value = 1
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = IM[group]['a']
    nt.nodes.active = n; n.select = True
    bake_nodes.append((n, group))
    return m
cache = {}
for ob in objs['target']:
    key = tuple(round(c, 3) for c in ob['albedo'])
    if key not in cache: cache[key] = bake_mat(key, 'struct')
    ob.data.materials.append(cache[key])
seabed, plaza = objs['ground']
seabed.data.materials.append(bake_mat(tuple(seabed['albedo']), 'seabed'))
plaza.data.materials.append(bake_mat(tuple(plaza['albedo']), 'plaza'))
occ_mats = {}
for ob in objs['occ']:
    key = tuple(round(c, 2) for c in ob['albedo'])
    if key not in occ_mats:
        m = bpy.data.materials.new('occ'); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*key, 1); b.inputs['Roughness'].default_value = 1
        occ_mats[key] = m
    ob.data.materials.append(occ_mats[key])
emit_strength = []
for ob in objs['emit']:
    m = bpy.data.materials.new('emit'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    e = ob['emit']; b.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
    b.inputs['Emission Color'].default_value = (e[0], e[1], e[2], 1)
    emit_strength.append((b.inputs['Emission Strength'], e[3]))
    ob.data.materials.append(m)

# ---------------------------------------------------------------- lights (matched to the game's numbers)
L = meta['lights']
world = bpy.data.worlds.new('sea'); scene.world = world; world.use_nodes = True
wn = world.node_tree.nodes; wl = world.node_tree.links
bg = wn['Background']
tc = wn.new('ShaderNodeTexCoord'); sep = wn.new('ShaderNodeSeparateXYZ'); ramp = wn.new('ShaderNodeValToRGB')
wl.new(tc.outputs['Generated'], sep.inputs[0])
mr = wn.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -0.25; mr.inputs['From Max'].default_value = 0.35
wl.new(sep.outputs['Z'], mr.inputs['Value']); wl.new(mr.outputs['Result'], ramp.inputs['Fac'])
ramp.color_ramp.elements[0].color = (*L['hemi']['ground'], 1)
ramp.color_ramp.elements[1].color = (*L['hemi']['sky'], 1)
wl.new(ramp.outputs['Color'], bg.inputs['Color'])
# three's hemisphere light: up-face irradiance = sky * I ; Cycles world radiance L gives pi * L
SKY_STRENGTH = L['hemi']['intensity'] / math.pi

def aim(ob, pos, target):
    d = (cvec(target) - cvec(pos)).normalized()
    ob.location = cvec(pos)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
lamps_b = []
for s in L['spots']:
    ld = bpy.data.lights.new('spot', 'SPOT')
    ld.color = s['color']
    ld.energy = 4 * math.pi * s['intensity'] * 4.0 ** (2 - s['decay'])   # match three's falloff at ~4 m
    ld.spot_size = 2 * s['angle']; ld.spot_blend = s['penumbra']; ld.shadow_soft_size = 0.12
    ob = bpy.data.objects.new('spot', ld); coll.objects.link(ob); aim(ob, s['pos'], s['target']); lamps_b.append(ob)
for p in L['points']:
    ld = bpy.data.lights.new('point', 'POINT')
    ld.color = p['color']; ld.energy = 4 * math.pi * p['intensity'] * 6.0 ** (2 - p['decay']); ld.shadow_soft_size = 0.4
    ob = bpy.data.objects.new('point', ld); coll.objects.link(ob); ob.location = cvec(p['pos']); lamps_b.append(ob)
sd = bpy.data.lights.new('sun', 'SUN')
sd.color = L['sun']['color']; sd.energy = L['sun']['intensity']; sd.angle = math.radians(12)   # water softens everything
sun = bpy.data.objects.new('sun', sd); coll.objects.link(sun); aim(sun, L['sun']['pos'], L['sun']['target'])

def setup(which):
    a = which == 'a'
    bg.inputs['Strength'].default_value = SKY_STRENGTH if a else 0.0
    sun.hide_render = not a
    for ob in lamps_b: ob.hide_render = a
    for sock, k in emit_strength: sock.default_value = 0.0 if a else k
    for n, g in bake_nodes: n.image = IM[g][which]

# ---------------------------------------------------------------- render settings
scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    scene.cycles.device = 'GPU'
    log('devices', [d.name for d in prefs.devices if d.use])
except Exception as e:
    log('GPU setup failed, CPU', e)
scene.cycles.max_bounces = 4; scene.cycles.diffuse_bounces = 3; scene.cycles.glossy_bounces = 0
scene.cycles.transmission_bounces = 0; scene.cycles.volume_bounces = 0; scene.cycles.caustics_reflective = False; scene.cycles.caustics_refractive = False
scene.render.bake.margin = 6; scene.render.bake.margin_type = 'EXTEND'
scene.render.bake.use_clear = True

# Cycles bakes object by object (and clears the image each time), so bake one merged copy instead
def merged(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs: ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.duplicate(); bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; j.name = name
    for ob in obs: ob.hide_render = True
    return j
bake_objs = [merged(objs['target'], 'BAKE_struct'), merged(objs['ground'], 'BAKE_ground')]
bpy.ops.object.select_all(action='DESELECT')
for ob in bake_objs: ob.select_set(True)
bpy.context.view_layer.objects.active = bake_objs[0]
log('merged for baking')
for which, spp in (('a', SPP_A), ('b', SPP_B)):
    setup(which); scene.cycles.samples = spp
    log('baking', which, spp, 'spp')
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True, margin=6)
    log('baked', which)

# ---------------------------------------------------------------- clean up + save as sRGB jpgs with a scale
def blur_masked(rgb, mask, sigma):
    if sigma <= 0: return rgb
    r = int(math.ceil(sigma * 2.5)); x = np.arange(-r, r + 1); k = np.exp(-x * x / (2 * sigma * sigma)); k /= k.sum()
    def sep(a):
        for ax in (0, 1):
            a = sum(np.roll(a, i, axis=ax) * k[i + r] for i in range(-r, r + 1))
        return a
    num = sep(rgb * mask[..., None]); den = sep(mask)[..., None]
    out = np.where(den > 1e-4, num / np.maximum(den, 1e-4), rgb)
    return np.where(mask[..., None] > 0, out, rgb)

def srgb(x): return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 0), 1 / 2.4) - 0.055)
manifest = {'version': int(time.time()), 'structRes': RES_S, 'groundRes': GROUND_RES}
for group in IM:
    manifest[group] = {}
    for which, im in IM[group].items():
        w, h = im.size
        px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
        rgb, mask = px[..., :3].copy(), (px[..., 3] > 0.5).astype(np.float32)
        rgb = blur_masked(rgb, mask, 1.0 if which == 'a' else 1.4)
        vals = rgb[mask > 0].max(axis=1) if mask.any() else np.array([1.0])
        scale = float(max(np.percentile(vals, 99.8), 1e-6))
        enc = srgb(np.clip(rgb / scale, 0, 1))
        out = bpy.data.images.new(f'{group}_{which}_out', w, h, alpha=False)
        out.colorspace_settings.name = 'Non-Color'
        o = np.ones((h, w, 4), np.float32); o[..., :3] = enc
        out.pixels.foreach_set(o.ravel())
        fn = f'{group}_{which}.jpg'
        out.filepath_raw = os.path.join(OUT, fn); out.file_format = 'JPEG'
        scene.render.image_settings.quality = 88
        try: out.save(quality=88)
        except TypeError: out.save()
        manifest[group][which] = {'file': fn, 'scale': scale}
        log('saved', fn, f'scale {scale:.4f}', f'coverage {mask.mean() * 100:.0f}%')

# ---------------------------------------------------------------- export the architecture with its lightmap UVs
for ob in objs['target']:
    ob.data.uv_layers.active = ob.data.uv_layers['UVMap'] if 'UVMap' in ob.data.uv_layers else ob.data.uv_layers[0]
bpy.ops.object.select_all(action='DESELECT')
for ob in objs['target']: ob.select_set(True)
kw = dict(export_format='GLB', use_selection=True, export_materials='NONE', export_normals=True, export_texcoords=True,
          export_apply=False, export_yup=True, export_tangents=False, export_cameras=False, export_lights=False, export_extras=False)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'ruins_raw.glb'), **kw)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'ruins.glb'), export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_draco_position_quantization=16, export_draco_normal_quantization=10, export_draco_texcoord_quantization=16, **kw)
json.dump(manifest, open(os.path.join(OUT, 'bake.json'), 'w'), indent=1)
log('exported')

# ---------------------------------------------------------------- optional: a still from the game camera with only the baked light
if PREVIEW:
    for n, g in bake_nodes:
        nt = n.id_data; bsdf = nt.nodes['Principled BSDF']
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'LM'; nt.links.new(uvn.outputs[0], n.inputs['Vector'])
        n.image = IM[g]['a']
        n2 = nt.nodes.new('ShaderNodeTexImage'); n2.image = IM[g]['b']; nt.links.new(uvn.outputs[0], n2.inputs['Vector'])
        add = nt.nodes.new('ShaderNodeVectorMath'); add.operation = 'ADD'
        nt.links.new(n.outputs['Color'], add.inputs[0]); nt.links.new(n2.outputs['Color'], add.inputs[1])
        mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'
        nt.links.new(add.outputs[0], mul.inputs[0]); mul.inputs[1].default_value = bsdf.inputs['Base Color'].default_value[:3]
        emit = nt.nodes.new('ShaderNodeEmission'); nt.links.new(mul.outputs[0], emit.inputs[0])
        nt.links.new(emit.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    for ob in bake_objs: ob.data.uv_layers.active = ob.data.uv_layers['LM']
    for ob in objs['occ'] + objs['emit']: ob.hide_render = True
    bg.inputs['Strength'].default_value = 0; sun.hide_render = True
    for ob in lamps_b: ob.hide_render = True
    cd = bpy.data.cameras.new('cam'); cd.lens_unit = 'FOV'; cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(48)
    cam = bpy.data.objects.new('cam', cd); coll.objects.link(cam); aim(cam, [0, 3.6, 19], [0, 3.2, -10]); scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.cycles.samples = 16; scene.view_settings.view_transform = 'AgX'; scene.view_settings.exposure = 3.0
    scene.render.filepath = os.path.join(OUT, 'preview.png'); bpy.ops.render.render(write_still=True)
    log('preview rendered')
