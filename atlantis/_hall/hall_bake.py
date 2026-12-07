# Bake the hall's full Cycles lighting (light + grime + colour) into textures and export it for the game.
# HALL_BAKE=1 blender -b -P hall_bake.py -- x 1 640 main <outdir> <spp> [scale]
import bpy, os, sys, math, json, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:]
OUTD = argv[4]; SPP = int(argv[5]); RS = float(argv[6]) if len(argv) > 6 else 1.0
os.makedirs(OUTD, exist_ok=True)
t0 = time.time()
def log(*a): print(f'[hall {time.time() - t0:6.1f}s]', *a, flush=True)
SCENE = os.environ.get('SCENE', 'hall.py')
exec(open(os.path.join(HERE, SCENE)).read())
sys.path.insert(0, HERE); from tileuv import box_uv
S = bpy.context.scene
log('scene built')

# ---- things the game draws itself (or that only exist for the render)
for o in S.objects:
    if o.name.split('.')[0] in ('water', 'snow', 'heart', 'heartL', 'coffer', 'hole', 'holes', 'flame', 'fish'): o.hide_render = True
for o in S.objects:
    if o.type == 'LIGHT' and o.data.name == 'heart': o.hide_render = True

GROUPS = {
    'ground': (lambda n: n in ('ground_low', 'ground_hi'), 4096),
    'walls': (lambda n: n.startswith(('wall', 'back_', 'beyond', 'door_')), 4096),
    'stone': (lambda n: n.startswith(('pfl', 'pfr', 'pml', 'pmr', 'pbl', 'pbr', 'ledge', 'block', 'altar', 'step')), 4096),
    'ceil': (lambda n: n == 'ceiling', 4096),
} if SCENE == 'ref.py' else {
    'ground': (lambda n: n in ('floor', 'sand'), 4096),
    'walls': (lambda n: n.startswith(('wall', 'pil', 'back_', 'lintel', 'beyond')), 4096),
    'stone': (lambda n: n.startswith(('plinth', 'pier', 'band', 'cap', 'fallen_pier', 'step', 'altar', 'ped')), 4096),
    'ceil': (lambda n: n in ('ceiling', 'fallen_slab'), 2048),
}
skip = {'water', 'snow', 'heart', 'coffer', 'hole', 'gobo', 'holes', 'flame', 'debris'}
members = {k: [] for k in list(GROUPS) + ['props']}
for o in list(S.objects):
    if o.type != 'MESH' or o.name.split('.')[0] in skip or o.name.startswith('fish'): continue
    g = next((k for k, (f, _) in GROUPS.items() if f(o.name)), 'props')
    members[g].append(o)
log({k: len(v) for k, v in members.items()})

def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.convert(target='MESH')          # apply bevels, booleans, displacement
    if name != 'props':
        for o in obs: box_uv(o)                    # tiling UVs for the game's sharp stone detail
    if len(obs) > 1: bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; j.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return j

RES = {k: GROUPS[k][1] for k in GROUPS}; RES['props'] = 4096 if SCENE == 'ref.py' else 2048
RES = {k: int(v * RS) for k, v in RES.items()}
# scanned models are millions of polygons: thin them to something a browser can draw
for o in members['props']:
    nf = len(o.data.polygons)
    cap = 45000 if (o.parent.name if o.parent else o.name).startswith(('gothic', 'marble', 'bronze', 'lion')) else 15000
    if nf > cap:
        d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = cap / nf
joined = {g: join(obs, g) for g, obs in members.items() if obs}
log('joined')
if os.environ.get('RAYTEST'):
    dg = bpy.context.evaluated_depsgraph_get()
    for ix, iy in OPEN:
        o0 = Vector((-HW + 0.95 + ix * G, -14 + 0.95 + iy * G, H + 0.8))
        hits = []; org = o0.copy()
        for _ in range(10):
            ok, loc, nrm, idx, ob, mx = S.ray_cast(dg, org, SUN_DIR)
            if not ok: break
            hits.append((ob.name, round(loc.z, 2), ob.hide_render)); org = loc + SUN_DIR * 0.01
        print('RAY', (ix, iy), hits)
    sys.exit(0)

# drop faces nobody can ever see (outside of walls, top of the roof, under the floor)
import bmesh
HWv, Hv = HW, H
for g, o in joined.items():
    bm = bmesh.new(); bm.from_mesh(o.data)
    dead = []
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        if g == 'ground' and n.z < 0.5: dead.append(f)
        elif g == 'walls' and (abs(c.x) > HWv + 1.4 or c.z > Hv + 1.5): dead.append(f)
        elif g == 'ceil' and o.name == 'ceil' and n.z > 0.9 and c.z > Hv + 2.0: dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(o.data); bm.free()

# lightmap UVs, one atlas per group
for g, o in joined.items():
    me = o.data
    lm = me.uv_layers.new(name='LM'); me.uv_layers.active = lm
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=(1.4 if g == 'props' else 1.15), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin_method='FRACTION', margin=0.001 if g == 'props' else (0.002 if RES[g] >= 4096 else 0.003), shape_method=('AABB' if g == 'props' else 'CONCAVE'))
    bpy.ops.object.mode_set(mode='OBJECT')
log('unwrapped')
TEXEL = {}
for g, o in joined.items():
    me = o.data; lmd = me.uv_layers['LM'].data; wa = ua = 0.0
    for p in me.polygons:
        wa += p.area
        u = [lmd[i].uv for i in p.loop_indices]
        ua += abs(sum(u[i].x * u[i - 1].y - u[i - 1].x * u[i].y for i in range(len(u)))) / 2
    TEXEL[g] = math.sqrt(wa / max(ua, 1e-9)) / RES[g]
log('texel cm', {g: round(v * 100, 2) for g, v in TEXEL.items()})

# bake targets: every material of a group writes into that group's image
imgs = {}; bnodes = {}
for g, o in joined.items():
    im = bpy.data.images.new(g, RES[g], RES[g], alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Linear Rec.709'; im.generated_color = (0, 0, 0, 0); imgs[g] = im
    for i, slot in enumerate(o.material_slots):
        m = slot.material
        if m is None: continue
        if m.get('_grp') and m['_grp'] != g:
            m = m.copy(); slot.material = m
        m['_grp'] = g
        if not m.use_nodes: m.use_nodes = True
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; bnodes.setdefault(g, []).append(n)
        uvn = m.node_tree.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'LM'; m.node_tree.links.new(uvn.outputs[0], n.inputs['Vector'])
        for x in m.node_tree.nodes: x.select = False
        n.select = True; m.node_tree.nodes.active = n

S.cycles.samples = SPP; S.cycles.use_denoising = False
S.render.bake.margin = 8; S.render.bake.margin_type = 'EXTEND'; S.render.bake.use_clear = True
def srgb(x): return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 0), 1 / 2.4) - 0.055)
def blur_masked(rgb, mask, sigma):
    r = int(math.ceil(sigma * 2.5)); xs = np.arange(-r, r + 1); k = np.exp(-xs * xs / (2 * sigma * sigma)).astype(np.float32); k /= k.sum()
    def sep(a):
        for ax in (0, 1):
            acc = np.zeros_like(a)
            for i in range(-r, r + 1): acc += np.roll(a, i, axis=ax) * k[i + r]
            a = acc
        return a
    num = sep(rgb * mask[..., None]); den = sep(mask)[..., None]
    out = np.where(den > 1e-4, num / np.maximum(den, 1e-4), rgb)
    return np.where(mask[..., None] > 0, out, rgb).astype(np.float32)
manifest = {'version': int(time.time()), 'groups': {}}
# two passes from the same scene + UVs: restored stone, then the same room buried in silt (RESTORE=1)
STATES = [('clean', 0.0, 1.0)] + ([('dirty', 1.0, float(os.environ.get('DIRTRES', '0.5')))] if os.environ.get('RESTORE') else [])
def set_dirt(v):
    for m in bpy.data.materials:
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.name.startswith('DIRT') and n.type == 'VALUE': n.outputs[0].default_value = v
for state, dv, rf in STATES:
    set_dirt(dv)
    for g, o in joined.items():
        if rf != 1.0:
            im = bpy.data.images.new(g + '_' + state, int(RES[g] * rf), int(RES[g] * rf), alpha=True, float_buffer=True)
            im.colorspace_settings.name = 'Linear Rec.709'; im.generated_color = (0, 0, 0, 0)
            for n in bnodes[g]: n.image = im
        else: im = imgs[g]
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        log('baking', state, g, im.size[0])
        bpy.ops.object.bake(type='COMBINED', pass_filter={'EMIT', 'DIRECT', 'INDIRECT', 'DIFFUSE'}, use_clear=True, margin=8)
        w, h = im.size
        px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
        rgb, mask = px[..., :3].copy(), (px[..., 3] > 0.5).astype(np.float32)
        rgb = blur_masked(rgb, mask, 1.6)
        vals = rgb[mask > 0].max(axis=1) if mask.any() else np.array([1.0])
        scale = float(max(np.percentile(vals, 99.9), 1e-6))
        out = bpy.data.images.new(g + '_out' + state, w, h, alpha=False); out.colorspace_settings.name = 'Non-Color'
        o4 = np.ones((h, w, 4), np.float32); o4[..., :3] = srgb(np.clip(rgb / scale, 0, 1)); out.pixels.foreach_set(o4.ravel())
        fn = f'hall_{g}.jpg' if state == 'clean' else f'{state}_{g}.jpg'
        out.filepath_raw = os.path.join(OUTD, fn); out.file_format = 'JPEG'
        try: out.save(quality=90)
        except TypeError: out.save()
        if state == 'clean': manifest['groups'][g] = {'file': fn, 'scale': scale}
        else: manifest['groups'][g][state] = {'file': fn, 'scale': scale}
        log('baked', state, g, f'scale {scale:.3f}', f'coverage {mask.mean() * 100:.0f}%')
        del px, rgb, mask, o4
        bpy.data.images.remove(out)
        if rf != 1.0: bpy.data.images.remove(im)
    if state == 'clean':
        for im in imgs.values(): im.buffers_free() if hasattr(im, 'buffers_free') else None
set_dirt(0.0)

# export: geometry + the atlas UV only
PH = {}
def ph(tex):
    if tex not in PH: PH[tex] = bpy.data.materials.new('D_' + tex)
    return PH[tex]
used = {}
for g, o in joined.items():
    me = o.data
    for l in [l for l in me.uv_layers if l.name not in ('LM', 'TILE')]: me.uv_layers.remove(l)
    for ca in list(me.color_attributes): me.color_attributes.remove(ca)
    names = []
    for slot in o.material_slots:
        t = slot.material.get('tex') if (slot.material and g != 'props') else None
        if t: used[t] = max(used.get(t, 0), TEXEL[g]); used.setdefault('_s_' + t, slot.material['tscale'])
        names.append(t or 'none')
    uniq = sorted(set(names)) or ['none']; remap = np.array([uniq.index(n) for n in names] or [0], np.int32)
    mi = np.zeros(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
    me.materials.clear()
    for n in uniq: me.materials.append(ph(n))
    me.polygons.foreach_set('material_index', remap[np.clip(mi, 0, len(remap) - 1)])   # one part per stone texture
# sharp detail maps: the photo texture divided by its own blur at the bake's resolution,
# so multiplying the bake by it adds back exactly the detail the lightmap couldn't hold
def lin(a): return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
manifest['detail'] = {}
for t in [k for k in used if not k.startswith('_s_')]:
    T = os.path.join(A, 'tex', t); DR = int(os.environ.get('DR', 1024))
    def load(f, srgb):
        im = bpy.data.images.load(os.path.join(T, f)); im.colorspace_settings.name = 'Non-Color'
        w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]
        f2 = w // DR; a = a.reshape(DR, f2, DR, f2, 3).mean(axis=(1, 3))
        return lin(a) if srgb else a
    img = load('Diffuse.jpg', True) * load('AO.jpg', False).mean(axis=2, keepdims=True)
    sig = 1.3 * used[t] / (used['_s_' + t] / DR)          # bake texel, in detail-map pixels
    fy = np.fft.fftfreq(DR)[:, None]; fx = np.fft.fftfreq(DR)[None, :]
    GK = np.exp(-2 * (math.pi * sig) ** 2 * (fx * fx + fy * fy))
    blur = np.stack([np.real(np.fft.ifft2(np.fft.fft2(img[..., c]) * GK)) for c in range(3)], -1)
    rr = img / np.maximum(blur, 1e-4)
    lum = lambda x: (x * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(-1, keepdims=True)
    ratio = np.clip(0.8 * lum(img) / np.maximum(lum(blur), 1e-4) + 0.2 * rr, 0, 2)   # mostly brightness: no colour fringes
    out = bpy.data.images.new('det_' + t, DR, DR, alpha=False); out.colorspace_settings.name = 'Non-Color'
    o4 = np.ones((DR, DR, 4), np.float32); o4[..., :3] = ratio / 2; out.pixels.foreach_set(o4.ravel())
    out.filepath_raw = os.path.join(OUTD, f'detail_{t}.jpg'); out.file_format = 'JPEG'
    try: out.save(quality=92)
    except TypeError: out.save()
    manifest['detail'][t] = {'file': f'detail_{t}.jpg'}
    log('detail', t, f'blur {sig:.1f}px', f'contrast {ratio.std():.3f}')
bpy.ops.object.select_all(action='DESELECT')
for o in joined.values(): o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUTD, 'hall.glb'), export_format='GLB', use_selection=True, export_materials='EXPORT',
                          export_normals=True, export_texcoords=True, export_apply=False, export_yup=True, export_tangents=False,
                          export_cameras=False, export_lights=False, export_extras=False,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_draco_position_quantization=16, export_draco_normal_quantization=10, export_draco_texcoord_quantization=16)
T3 = lambda v: [float(v[0]), float(v[2]), float(-v[1])]   # blender -> three.js coords
manifest['lamps'] = [{'pos': T3(p), 'color': list(c)} for p, c in globals().get('LAMPS', [])]
if SCENE == 'ref.py':
    manifest['scene'] = {
        'cam': T3(cpos), 'look': T3(caim), 'fov': 2 * math.degrees(math.atan(math.tan(math.radians(fov) / 2) * 842 / 1500)),
        'fire': T3(FIRE), 'sun': T3(SUN_DIR), 'ceiling': H, 'floor': FLOOR,
        'holes': [T3((-HW + 0.95 + ix * G, -14 + 0.95 + iy * G, H)) for ix, iy in OPEN], 'cell': 1.25,
    }
json.dump(manifest, open(os.path.join(OUTD, 'hall.json'), 'w'), indent=1)
log('exported', {g: len(o.data.polygons) for g, o in joined.items()})
