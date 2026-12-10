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

GROUPS = {   # Room I, the antechamber (blockout.py)
    'ground': (lambda n: n.startswith(('floor', 'step', 'sand')), 4096),
    'walls': (lambda n: n.startswith(('wall', 'back', 'door_frame', 'ceil_side')), 4096),
    'plants': (lambda n: n in ('plants', 'kelp'), 4096),
    'stone': (lambda n: n.startswith(('pillar', 'plinth', 'statue', 'fallen', 'rubble', 'door', 'band', 'trident')), 4096),
    'ceil': (lambda n: n.startswith(('rib', 'ceil_coffer')), 4096),
} if SCENE == 'blockout.py' else {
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
skip = {'water', 'snow', 'heart', 'coffer', 'hole', 'gobo', 'holes', 'flame', 'debris'} | set(globals().get('NOEXPORT', ()))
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
    if name not in ('props', 'plants'):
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
CULLX = globals().get('CULL_X', HWv + 1.4)
for g, o in joined.items():
    bm = bmesh.new(); bm.from_mesh(o.data)
    dead = []
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        if g == 'ground' and n.z < 0.5: dead.append(f)
        elif g == 'walls' and (abs(c.x) > CULLX or c.z > Hv + 1.5): dead.append(f)
        elif g == 'ceil' and o.name == 'ceil' and n.z > 0.9 and c.z > Hv + 2.0: dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(o.data); bm.free()

# the camera never moves (a little parallax at most): find the faces it can actually see.
# Hidden faces stay in the scene for the bake (they still block and bounce light), but they get
# no atlas space and are dropped from the export, so every texel goes to something on screen.
from mathutils import Vector as _V
from mathutils.bvhtree import BVHTree
VIS = {g: None for g in joined}
if os.environ.get('CULL', '1') == '1' and 'cpos' in globals():
    allv, allp = [], []
    for g, o in joined.items():
        base = len(allv); allv += [v.co.copy() for v in o.data.vertices]
        allp += [[base + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(allv, allp, all_triangles=False)
    e0 = _V(cpos); fwd = (_V(caim) - e0).normalized()
    rgt = fwd.cross(_V((0, 0, 1))).normalized(); upv = rgt.cross(fwd)
    eyes = [e0 + rgt * dx + upv * dy for dx, dy in ((0, 0), (0.14, 0.07), (-0.14, -0.07), (0.14, -0.07), (-0.14, 0.07))]
    vfov = math.atan(math.tan(math.radians(fov) / 2) * 842 / 1500)          # the game keeps this vertical fov
    TV = math.tan(vfov + math.radians(4)); TH = math.tan(vfov) * 2.5 + 0.05  # up to ultrawide screens
    def seen(s, n, twosided):
        for e in eyes:
            d = s - e; z = d.dot(fwd)
            if z < 0.05 or abs(d.dot(rgt)) > TH * z or abs(d.dot(upv)) > TV * z: continue
            if not twosided and n.dot(e - s) <= 0: continue
            L = d.length; hit = tree.ray_cast(e, d / L, L - 0.015)
            if hit[0] is None: return True
        return False
    for g, o in joined.items():
        if g == 'plants': continue                # ~160k leaves: too many to ray-test, and they're mostly on screen
        me = o.data; keep = np.zeros(len(me.polygons), bool); vs = me.vertices
        for p in me.polygons:
            c = p.center; n = p.normal
            pts = [c + n * 0.003] + [c.lerp(vs[i].co, 0.85) + n * 0.003 for i in p.vertices[:4]]
            if p.area > 0.3:                    # big faces: scatter more samples over them
                rng = np.random.default_rng(p.index); vv = [vs[i].co for i in p.vertices]
                for _ in range(int(min(400, p.area * 6))):
                    k = rng.integers(1, len(vv) - 1); a, b = rng.random(2)
                    if a + b > 1: a, b = 1 - a, 1 - b
                    pts.append(vv[0] + (vv[k] - vv[0]) * a + (vv[k + 1] - vv[0]) * b + n * 0.003)
            keep[p.index] = any(seen(s, n, g == 'props') for s in pts)
        VIS[g] = keep
        log('visible', g, f'{keep.sum()}/{len(keep)} faces', f'{100 * sum(p.area for p in me.polygons if keep[p.index]) / max(sum(p.area for p in me.polygons), 1e-9):.0f}% area')

# lightmap UVs, one atlas per group (visible faces only).
# Unwrap a copy that holds only the visible faces (so the packer gives them the whole atlas),
# then copy its UVs back face by face; hidden faces get squashed to a point.
for g, o in joined.items():
    me = o.data
    lm = me.uv_layers.new(name='LM'); me.uv_layers.active = lm
    vis = VIS[g] if VIS[g] is not None else np.ones(len(me.polygons), bool)
    tmp = o.copy(); tmp.data = me.copy(); bpy.context.collection.objects.link(tmp)
    bm = bmesh.new(); bm.from_mesh(tmp.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not vis[f.index]], context='FACES'); bm.to_mesh(tmp.data); bm.free()
    tmp.data.uv_layers.active = tmp.data.uv_layers['LM']
    bpy.ops.object.select_all(action='DESELECT'); tmp.select_set(True); bpy.context.view_layer.objects.active = tmp
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=(1.4 if g in ('props', 'plants') else 1.15), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin_method='FRACTION', margin=0.001 if g in ('props', 'plants') else (0.002 if RES[g] >= 4096 else 0.003), shape_method=('AABB' if g in ('props', 'plants') else 'CONCAVE'))
    bpy.ops.object.mode_set(mode='OBJECT')
    src_uv = tmp.data.uv_layers['LM'].data; dst_uv = me.uv_layers['LM'].data
    tp = tmp.data.polygons; k = 0
    for p in me.polygons:
        if vis[p.index]:
            q = tp[k]; k += 1
            assert q.loop_total == p.loop_total
            for a, b in zip(p.loop_indices, q.loop_indices): dst_uv[a].uv = src_uv[b].uv
        else:
            for a in p.loop_indices: dst_uv[a].uv = (0.9999, 0.9999)
    assert k == len(tp)
    m2 = tmp.data; bpy.data.objects.remove(tmp); bpy.data.meshes.remove(m2)
    log('unwrap', g, f'{k}/{len(me.polygons)} faces')
log('unwrapped')
TEXEL = {}
for g, o in joined.items():
    me = o.data; lmd = me.uv_layers['LM'].data; wa = ua = 0.0
    for p in me.polygons:
        if VIS[g] is not None and not VIS[g][p.index]: continue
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

# the third pass (UNDER_PASS=<texture>): the clean concrete under the grime, on the walls and pillars only.
# Each wall/pillar slot gets a copy of the scene's UNDER_MAT with the same bake target, swapped in for that pass.
UNDER_SWAPS = []
if globals().get('UNDER_MAT'):
    for g in ('walls', 'stone'):
        if g not in joined: continue
        um = None
        for i, slot in enumerate(joined[g].material_slots):
            m = slot.material
            if not m or m.name.split('.')[0] not in ('wall', 'pillar'): continue
            if um is None:
                um = UNDER_MAT.copy(); um['_grp'] = g
                n = um.node_tree.nodes.new('ShaderNodeTexImage'); n.image = imgs[g]; bnodes[g].append(n)
                uvn = um.node_tree.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'LM'; um.node_tree.links.new(uvn.outputs[0], n.inputs['Vector'])
                for x in um.node_tree.nodes: x.select = False
                n.select = True; um.node_tree.nodes.active = n
            UNDER_SWAPS.append((slot, m, um))
    log('under pass swaps', len(UNDER_SWAPS))
def set_under(on):
    for slot, m, um in UNDER_SWAPS: slot.material = um if on else m

S.cycles.samples = SPP; S.cycles.use_denoising = False
S.cycles.use_adaptive_sampling = False      # adaptive sampling quit after a handful of samples: speckled bakes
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
manifest = {'version': int(time.time()), 'groups': {}, 'enc': 'sqrt'}
# WEBP=1: small files like a website wants (plus a 1024px "_lo" copy that loads first)
import subprocess
WEBP = os.environ.get('WEBP') == '1'; WQ = os.environ.get('WQ', '80')
def webp(png, stem, lo=1024):
    subprocess.run(['cwebp', '-quiet', '-q', WQ, '-m', '6', '-sharp_yuv', png, '-o', os.path.join(OUTD, stem + '.webp')], check=True)
    subprocess.run(['cwebp', '-quiet', '-q', WQ, '-m', '6', '-resize', str(lo), str(lo), png, '-o', os.path.join(OUTD, stem + '_lo.webp')], check=True)
    os.remove(png)
# two passes from the same scene + UVs: restored stone, then the same room buried in silt (RESTORE=1)
STATES = [('clean', 0.0, 1.0)] + ([('dirty', 1.0, float(os.environ.get('DIRTRES', '0.5')))] if os.environ.get('RESTORE') else [])
if UNDER_SWAPS: STATES.append(('under', 0.0, float(os.environ.get('UNDERRES', '0.5'))))
def set_dirt(v):
    for m in bpy.data.materials:
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.name.startswith('DIRT') and n.type == 'VALUE': n.outputs[0].default_value = v
    if 'ON_DIRT' in globals(): ON_DIRT(v)                # the scene's own lights go out in the buried state
for state, dv, rf in STATES:
    set_dirt(dv); set_under(state == 'under')
    for g, o in joined.items():
        if state == 'under' and g not in ('walls', 'stone'): continue
        if rf != 1.0:
            im = bpy.data.images.new(g + '_' + state, int(RES[g] * rf), int(RES[g] * rf), alpha=True, float_buffer=True)
            im.colorspace_settings.name = 'Linear Rec.709'; im.generated_color = (0, 0, 0, 0)
            for n in bnodes[g]: n.image = im
        else: im = imgs[g]
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        log('baking', state, g, im.size[0])
        # Lightmap the way games do it: the light and the surface colour are baked apart. Only the light gets
        # smoothed (it changes slowly; its sampling noise was the 'leopard print'), then the sharp colour goes back on.
        def grab():
            w, h = im.size; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); return px.reshape(h, w, 4)
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True, margin=8)
        px = grab(); light, mask = px[..., :3].copy(), (px[..., 3] > 0.5).astype(np.float32); del px
        spp = S.cycles.samples; S.cycles.samples = 16
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_clear=True, margin=8)
        S.cycles.samples = spp
        alb = grab()[..., :3].copy()
        for c in range(3):                      # fireflies: a pixel far above its neighbourhood takes the median
            ch = light[..., c]
            st = np.stack([np.roll(np.roll(ch, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)])
            med = np.median(st, axis=0); del st
            light[..., c] = np.where((ch > med * 1.5 + 1e-4) & (mask > 0), med, ch); del med
        light = blur_masked(light, mask, float(os.environ.get('LBLUR', '5.0')) * rf)
        rgb = alb * light; del alb, light
        w, h = im.size
        vals = rgb[mask > 0].max(axis=1) if mask.any() else np.array([1.0])
        scale = float(max(np.percentile(vals, float(os.environ.get('PCT', '99.99'))), 1e-6))
        out = bpy.data.images.new(g + '_out' + state, w, h, alpha=False); out.colorspace_settings.name = 'Non-Color'
        if os.environ.get('SAVE_NPY'): np.save(os.path.join(OUTD, f'raw_{state}_{g}.npy'), rgb.astype(np.float16)); np.save(os.path.join(OUTD, f'raw_{state}_{g}_mask.npy'), mask > 0)
        # square-root encoding: more of the 256 levels go to the shadows (the game squares it back)
        o4 = np.ones((h, w, 4), np.float32); o4[..., :3] = srgb(np.sqrt(np.clip(rgb / scale, 0, 1))); out.pixels.foreach_set(o4.ravel())
        fn = f'hall_{g}.jpg' if state == 'clean' else f'{state}_{g}.jpg'
        if WEBP:
            stem = fn[:-4]; png = os.path.join(OUTD, stem + '.png')
            out.filepath_raw = png; out.file_format = 'PNG'; out.save()
            webp(png, stem); fn = stem + '.webp'
        else:
            out.filepath_raw = os.path.join(OUTD, fn); out.file_format = 'JPEG'
            try: out.save(quality=90)
            except TypeError: out.save()
        if state == 'clean': manifest['groups'][g] = {'file': fn, 'scale': scale}
        else: manifest['groups'][g][state] = {'file': fn, 'scale': scale}
        log('baked', state, g, f'scale {scale:.3f}', f'coverage {mask.mean() * 100:.0f}%')
        del rgb, mask, o4
        bpy.data.images.remove(out)
        if rf != 1.0: bpy.data.images.remove(im)
    if state == 'clean':
        for im in imgs.values(): im.buffers_free() if hasattr(im, 'buffers_free') else None
set_dirt(0.0); set_under(False)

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
    if WEBP:
        png = os.path.join(OUTD, f'detail_{t}.png'); out.filepath_raw = png; out.file_format = 'PNG'; out.save()
        webp(png, f'detail_{t}', lo=max(256, DR // 2)); manifest['detail'][t] = {'file': f'detail_{t}.webp'}
    else:
        out.filepath_raw = os.path.join(OUTD, f'detail_{t}.jpg'); out.file_format = 'JPEG'
        try: out.save(quality=92)
        except TypeError: out.save()
        manifest['detail'][t] = {'file': f'detail_{t}.jpg'}
    log('detail', t, f'blur {sig:.1f}px', f'contrast {ratio.std():.3f}')
for g, o in joined.items():                      # the export only carries what the camera sees
    if VIS[g] is None or VIS[g].all(): continue
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not VIS[g][f.index]], context='FACES'); bm.to_mesh(o.data); bm.free()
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
if SCENE == 'blockout.py':
    manifest['scene'] = {
        'cam': T3(cpos), 'look': T3(caim), 'fov': 2 * math.degrees(math.atan(math.tan(math.radians(fov) / 2) * 842 / 1500)),
        'fire': T3((0, 4.4, FLOOR + 0.05)), 'noFire': True, 'door': T3((0, YB - 0.6, DZ)),
        'sun': T3(SUN_DIR), 'ceiling': H + DEPTH - 0.1, 'floor': FLOOR,
        'holes': [T3((cx, cy, H + DEPTH)) for cx, cy in OPEN_C], 'cell': G, 'hole': HOLE, 'liveLamps': NOLAMPS,
    }
json.dump(manifest, open(os.path.join(OUTD, 'hall.json'), 'w'), indent=1)
if 'vines_json' in globals(): json.dump(vines_json(), open(os.path.join(OUTD, 'vines.json'), 'w'), separators=(',', ':'))   # which leaves hang from which vine (for the scissors)
log('exported', {g: len(o.data.polygons) for g, o in joined.items()})
