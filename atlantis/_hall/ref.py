# Atlantis: the shrine — built to match Kareem's reference frame (mossy pillars, coffered ceiling,
# god rays from above, fire on an altar at the top of three steps, a dark doorway behind).
# blender -b -P ref.py -- <out.png> <samples> <width> [cam]
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix, Euler
HERE = os.path.dirname(os.path.abspath(__file__))
# materials + geometry helpers from the hall script
exec(open(os.path.join(HERE, 'hall.py')).read().split('# =========================================================== the hall')[0])
_src = open(os.path.join(HERE, 'hall.py')).read(); exec(_src[_src.index('def model('):_src.index('for x, y, rz in ((-6.2')])
rnd = random.Random(11)

# ---------------------------------------------------------------- moss + wet on every stone
def add_moss(m, amount=1.0, wet=1.0, tufts=1.0):
    nt = m.node_tree; L = nt.links
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    src = b.inputs['Base Color'].links[0].from_socket
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    def noise(scale, detail, rough=0.6):
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough; L.new(geo.outputs['Position'], n.inputs['Vector']); return n.outputs['Fac']
    def mr(v, a, b_, lo=0.0, hi=1.0):
        n = nt.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; L.new(v, n.inputs['Value'])
        n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b_
        n.inputs['To Min'].default_value = lo; n.inputs['To Max'].default_value = hi; return n.outputs['Result']
    def mth(op, a, b_):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = True
        for i, v in enumerate((a, b_)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
    big = noise(0.9, 6); mid = noise(4.0, 8); fine = noise(20.0, 8, 0.8)
    # moss sits in patches everywhere, thicker on top faces
    up = mr(sep.outputs['Z'], 0.2, 0.9, 0.0, 0.35)
    cover = mth('MULTIPLY', mr(mth('ADD', mth('ADD', big, mth('MULTIPLY', mid, 0.35)), up), 0.68, 0.92), amount)
    # moss colour: dark green-black with brighter fuzzy tips
    mc = nt.nodes.new('ShaderNodeMix'); mc.data_type = 'RGBA'; L.new(fine, mc.inputs['Factor'])
    mc.inputs['A'].default_value = (0.008, 0.016, 0.006, 1); mc.inputs['B'].default_value = (0.13, 0.17, 0.045, 1)
    # stone itself darkened to wet green-grey
    dk = nt.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'; dk.inputs['Factor'].default_value = 1
    L.new(src, dk.inputs['A']); dk.inputs['B'].default_value = (0.8, 0.88, 0.8, 1)
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(cover, mx.inputs['Factor'])
    L.new(dk.outputs['Result'], mx.inputs['A']); L.new(mc.outputs['Result'], mx.inputs['B'])
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 26.0; vo.inputs['Randomness'].default_value = 1.0
    L.new(geo.outputs['Position'], vo.inputs['Vector'])
    dots = mr(vo.outputs['Distance'], 0.32, 0.12)               # small round tufts
    dmask = mth('MULTIPLY', mth('MULTIPLY', dots, mr(noise(7.0, 4), 0.45, 0.7)), tufts)
    sp = nt.nodes.new('ShaderNodeMix'); sp.data_type = 'RGBA'; L.new(dmask, sp.inputs['Factor'])
    L.new(mx.outputs['Result'], sp.inputs['A']); sp.inputs['B'].default_value = (0.2, 0.24, 0.08, 1)
    L.new(sp.outputs['Result'], b.inputs['Base Color'])
    # wet: glossy stone, speckled sparkle where the moss is thin
    rr = mr(mth('ADD', mth('MULTIPLY', cover, 0.6), mth('MULTIPLY', fine, 0.4)), 0.1, 0.9, 0.12 + 0.2 * (1 - wet), 0.7)
    L.new(rr, b.inputs['Roughness'])
    hb = nt.nodes.new('ShaderNodeBump'); hb.inputs['Strength'].default_value = 0.3; hb.inputs['Distance'].default_value = 0.06
    L.new(mth('ADD', mth('ADD', mth('MULTIPLY', cover, 0.7), mth('MULTIPLY', fine, 0.6)), mth('MULTIPLY', dmask, 0.5)), hb.inputs['Height'])
    old = b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else None
    if old: L.new(old, hb.inputs['Normal'])
    L.new(hb.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Specular IOR Level'].default_value = 0.5
    return m

K = dict(grime=0.35, silt=0.0, algae=0.0, streaks=0.3)
# restored: calm cut sandstone, a little moss left in the corners (the grime lives in the DIRT layer below)
WARM = (0.78, 0.8, 0.72)
M_P = add_moss(stone('pier2', 'old_sandstone_02', 4.6, (0.7, 0.72, 0.64), bump=0.35, **K), 0.12, tufts=0)
M_A = add_moss(stone('altar2', 'large_sandstone_blocks_01', 3.0, (0.66, 0.66, 0.58), bump=0.35, **K), 0.06, tufts=0)
M_W = add_moss(stone('wall2', 'large_sandstone_blocks_01', 5.6, (0.62, 0.66, 0.6), bump=0.35, **K), 0.16, tufts=0)
M_C = add_moss(stone('ceil2', 'old_sandstone_02', 4.4, (0.55, 0.58, 0.52), bump=0.3, **K), 0.12, tufts=0)
M_F = add_moss(stone('floor2', 'seaworn_stone_tiles', 4.4, (0.7, 0.72, 0.66), bump=0.3, **K), 0.08, tufts=0)
M_D = add_moss(stone('dais2', 'old_sandstone_02', 3.6, (0.72, 0.72, 0.64), bump=0.35, **K), 0.06, tufts=0)
M_R = add_moss(stone('rubble2', 'lichen_rock', 2.6, (0.5, 0.56, 0.5), bump=0.5, **K), 0.25, tufts=0)
for m in (M_P, M_W, M_C, M_F, M_D, M_R): m['tex'] = m.get('tex'); m['tscale'] = m.get('tscale', 1.0)
import numpy as _np
_AVG = {}
def calm(m, k):
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type == 'TEX_IMAGE' and n.image and 'Diffuse' in n.image.name:
            im = n.image
            if im.name not in _AVG:
                px = _np.empty(len(im.pixels), _np.float32); im.pixels.foreach_get(px)
                _AVG[im.name] = tuple(float(v) for v in px.reshape(-1, 4)[::97, :3].mean(0))
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['Factor'].default_value = k
            mx.inputs['B'].default_value = (*_AVG[im.name], 1)
            for l in list(n.outputs['Color'].links):
                to = l.to_socket; nt.links.remove(l); nt.links.new(mx.outputs['Result'], to)
            nt.links.new(n.outputs['Color'], mx.inputs['A'])
for m, k in ((M_P, 0.45), (M_A, 0.35), (M_W, 0.4), (M_C, 0.45), (M_F, 0.5), (M_D, 0.45), (M_R, 0.3)): calm(m, k)

# ---------------------------------------------------------------- layout (y = into the frame, z = up)
FLOOR = 0.84                  # the hall floor, at the top of the three steps
HW = 7.6; H = 7.4; YB = 8.0   # half width, ceiling height, back wall
box('ground_low', (16, 8, 1), (0, -10, -0.5), M_F, bevel=0)
box('ground_hi', (2 * HW + 2, 16, 1), (0, 5.0, FLOOR - 0.5), M_F, bevel=0)
for k in range(3):   # three broad worn steps, front edges stepping back toward the altar
    front = -6.4 + 0.75 * k; h_ = 0.28 * (k + 1)
    s_ = box(f'step{k}', (10.6 - k * 0.3, -3.0 - front, h_), (0, (front - 3.0) / 2, h_ / 2), M_D, bevel=0.05, segs=3)
    chip(s_, 0.025, 1.4, 2)
box('altar', (1.5, 1.5, 1.2), (0, -1.6, FLOOR + 0.6), M_A, bevel=0.05, segs=3)
box('altar_cap', (1.66, 1.66, 0.12), (0, -1.6, FLOOR + 1.2 + 0.02), M_A, bevel=0.03)

# side walls + back wall with the doorway
box('wall_front', (2 * HW + 2.4, 1.2, H + 2), (0, -15.6, (H + 2) / 2), M_W, bevel=0)   # closes the room behind the camera
for sx in (-1, 1):
    box(f'wall{sx}', (1.2, 30, H + 2), (sx * (HW + 0.6), 0, (H + 2) / 2), M_W, bevel=0)
DX, DW, DH = 0.5, 2.5, 3.8
LW = DX - DW / 2 + HW + 0.6; RW = HW + 0.6 - DX - DW / 2
box('back_l', (LW, 1.4, H + 2), (-HW - 0.6 + LW / 2, YB, (H + 2) / 2), M_W, bevel=0)
box('back_r', (RW, 1.4, H + 2), (HW + 0.6 - RW / 2, YB, (H + 2) / 2), M_W, bevel=0)
box('back_top', (DW + 0.4, 1.4, H + 2 - DH), (DX, YB, DH + (H + 2 - DH) / 2), M_W, bevel=0)
box('door_frame', (DW + 0.9, 0.5, 0.45), (DX, YB - 0.85, DH + 0.2), M_D, bevel=0.04)
for sx in (-1, 1): box(f'door_jamb{sx}', (0.45, 0.5, DH), (DX + sx * (DW / 2 + 0.22), YB - 0.85, FLOOR + DH / 2 - 0.4), M_D, bevel=0.04)
box('beyond', (DW + 2, 1, 6), (DX, YB + 4.5, 3), M_W, bevel=0)
for sx in (-1, 1): box(f'beyond{sx}', (1, 4.5, 6), (DX + sx * (DW / 2 + 0.5), YB + 2.4, 3), M_W, bevel=0)

# coffered ceiling with a few coffers broken open to the surface
ceil = box('ceiling', (2 * HW + 2, 30, 1.6), (0, 0, H + 0.8), M_C, bevel=0)
G = 1.7
cut = box('coffer', (1.25, 1.25, 0.9), (-HW + 0.95, -14 + 0.95, H), None, bevel=0)
a1 = cut.modifiers.new('ax', 'ARRAY'); a1.count = 9; a1.use_relative_offset = False; a1.use_constant_offset = True; a1.constant_offset_displace = (G, 0, 0)
a2 = cut.modifiers.new('ay', 'ARRAY'); a2.count = 18; a2.use_relative_offset = False; a2.use_constant_offset = True; a2.constant_offset_displace = (0, G, 0)
cut.hide_render = True; cut.display_type = 'WIRE'
bo = ceil.modifiers.new('coffers', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'
OPEN = [(4, 7), (5, 7), (4, 8), (5, 8), (5, 9), (6, 8), (4, 10), (6, 10), (3, 9), (5, 11), (6, 6), (3, 7)]   # (ix, iy) cells open to the sky
me = bpy.data.meshes.new('holes'); bm = bmesh.new()
for ix, iy in OPEN:
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((-HW + 0.95 + ix * G, -14 + 0.95 + iy * G, H + 1.0)) @ Matrix.Diagonal((1.2, 1.2, 3.0, 1)))
bm.to_mesh(me); bm.free()
holes = obj('holes', me, None); holes.hide_render = True; holes.display_type = 'WIRE'
bo = ceil.modifiers.new('holes', 'BOOLEAN'); bo.object = holes; bo.operation = 'DIFFERENCE'
for _m in list(ceil.modifiers):
    if _m.type == 'BOOLEAN': _m.solver = 'EXACT'
bpy.context.view_layer.objects.active = ceil
for _m in [m.name for m in ceil.modifiers]: bpy.ops.object.modifier_apply(modifier=_m)   # bake the cuts in: render and bake see the same mesh
HOLE_C = Vector((-HW + 0.95 + 5 * G, -14 + 0.95 + 8.3 * G, H))

# pillars: two foreground giants, then rows receding toward the door
def pillar(name, x, y, w, h=H, base=0.0, broken=False):
    box(name + '_base', (w + 0.5, w + 0.5, 0.9), (x, y, base + 0.45), M_P, bevel=0.05, segs=3)
    p = box(name, (w, w, h - base - 0.9), (x, y, base + 0.9 + (h - base - 0.9) / 2), M_P, bevel=0.05, segs=3)
    chip(p, 0.06, 0.8, 3)
    box(name + '_cap', (w + 0.45, w + 0.45, 0.55), (x, y, h - 0.28), M_P, bevel=0.05)
    return p
pillar('pfl', -4.1, -7.2, 3.1)
pillar('pfr', 4.9, -5.2, 2.6)
pillar('pml', -3.0, 1.6, 2.5, base=FLOOR)
pillar('pmr', 3.3, 3.4, 1.7, base=FLOOR)
pillar('pbl', -4.6, 6.0, 1.7, base=FLOOR)
pillar('pbr', 5.4, 6.4, 1.8, base=FLOOR)
# the low ledge in front of the left pillar, and broken blocks
box('ledge_l', (3.6, 2.2, 1.0), (-5.0, -9.4, 0.5), M_P, bevel=0.05, segs=3)
for k, (x, y, s, rz) in enumerate([(3.4, 0.6, 0.9, 0.3), (4.4, 1.6, 0.7, 1.1), (2.6, 2.2, 0.5, 0.6), (-2.4, 0.4, 0.45, 0.2)]):
    b_ = box(f'block{k}', (s * 1.3, s, s * 0.8), (x, y, FLOOR + s * 0.4), M_R, (0.05, 0.1, rz), bevel=0.06); chip(b_, 0.1, 0.9, 3)

# models: rocks heaped on the right, a vase in the near corner, a bronze figure at the right edge
for asset, h, x, y, rz in [('coast_rocks_05', 1.3, 3.6, 2.6, 0.4), ('coast_rocks_01', 1.0, 2.0, 3.6, 1.6), ('rock_moss_set_01', 0.9, 4.6, 0.0, 2.2),
                           ('boulder_01', 0.9, 4.4, 4.4, 0.2), ('coast_rocks_02', 0.7, 1.6, 1.2, 2.9)]:
    r_, o_ = model(asset, h, (x, y, FLOOR - 0.15), rz); tint_model(o_, (0.35, 0.45, 0.35))
r_, o_ = model('antique_ceramic_vase_01', 0.9, (-6.6, -9.4, 0.0), 0.6); tint_model(o_, (0.45, 0.5, 0.45))
r_, o_ = model('gothic_statue', 2.3, (4.6, -7.6, 0.0), math.radians(215)); tint_model(o_, (0.55, 0.42, 0.22))
for o_ in o_:
    for sl in getattr(o_, 'material_slots', []):
        bb = next((n for n in sl.material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if sl.material else None
        if bb: bb.inputs['Metallic'].default_value = 0.85; bb.inputs['Roughness'].default_value = 0.45

# ---------------------------------------------------------------- the fire bowl
bowl_m = bpy.data.materials.new('bronze'); bowl_m.use_nodes = True
bb = bowl_m.node_tree.nodes['Principled BSDF']; bb.inputs['Base Color'].default_value = (0.2, 0.12, 0.05, 1)
bb.inputs['Metallic'].default_value = 0.9; bb.inputs['Roughness'].default_value = 0.4
me = bpy.data.meshes.new('bowl'); bm = bmesh.new()
prof = [(0.0, 0.0), (0.18, 0.0), (0.2, 0.04), (0.42, 0.1), (0.5, 0.17), (0.47, 0.18), (0.4, 0.13), (0.0, 0.1)]
rings = []
for r, z in prof: rings.append([bm.verts.new((r * math.cos(a * math.pi / 24), r * math.sin(a * math.pi / 24), z)) for a in range(48)])
for i in range(len(rings) - 1):
    for a in range(48): bm.faces.new((rings[i][a], rings[i][(a + 1) % 48], rings[i + 1][(a + 1) % 48], rings[i + 1][a]))
bm.to_mesh(me); bm.free()
FIRE = Vector((0, -1.6, FLOOR + 1.28))
bowl = obj('bowl', me, bowl_m, FIRE); bowl.modifiers.new('s', 'SUBSURF').levels = 1
# embers + flame: an emissive volume shaped by stretched noise, hot at the base
fm = bpy.data.materials.new('flame'); fm.use_nodes = True; nt = fm.node_tree; L = nt.links
nt.nodes.remove(nt.nodes['Principled BSDF'])
tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (4.5, 4.5, 1.6); L.new(tc.outputs['Object'], mp.inputs['Vector'])
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['W'].default_value = 3.1; nz.inputs['Scale'].default_value = 2.4; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = 0.6
L.new(mp.outputs[0], nz.inputs['Vector'])
vl = nt.nodes.new('ShaderNodeVectorMath'); vl.operation = 'LENGTH'
xy = nt.nodes.new('ShaderNodeCombineXYZ'); L.new(sep.outputs['X'], xy.inputs[0]); L.new(sep.outputs['Y'], xy.inputs[1]); L.new(xy.outputs[0], vl.inputs[0])
def M(op, a, b_, clamp=False):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((a, b_)):
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: L.new(v, n.inputs[i])
    return n.outputs[0]
# radius allowed shrinks with height: a teardrop, broken up by the noise
allow = M('MULTIPLY', M('POWER', M('SUBTRACT', 1.0, sep.outputs['Z'], True), 1.2), 0.34)
shape = M('SUBTRACT', M('ADD', allow, M('MULTIPLY', M('SUBTRACT', nz.outputs['Fac'], 0.52), 0.9)), vl.outputs['Value'])
dens = M('MULTIPLY', M('MULTIPLY', shape, 6.0, True), M('SUBTRACT', 1.0, sep.outputs['Z'], True), True)
bbn = nt.nodes.new('ShaderNodeBlackbody'); tempm = M('ADD', 1300, M('MULTIPLY', dens, 1700))
L.new(tempm, bbn.inputs['Temperature'])
pv = nt.nodes.new('ShaderNodeVolumePrincipled'); pv.inputs['Density'].default_value = 0.0
L.new(bbn.outputs[0], pv.inputs['Emission Color']); L.new(M('MULTIPLY', M('POWER', dens, 1.7), 90.0), pv.inputs['Emission Strength'])
L.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
me = bpy.data.meshes.new('flame'); bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.45, radius2=0.45, depth=1.0, matrix=Matrix.Translation((0, 0, 0.5)))
bm.to_mesh(me); bm.free()
fl = obj('flame', me, fm, FIRE + Vector((0, 0, 0.08))); fl.scale = (1, 1, 0.95)
fl_light = bpy.data.lights.new('fire', 'POINT'); fl_light.energy = 220; fl_light.color = (1.0, 0.55, 0.2); fl_light.shadow_soft_size = 0.25
o = bpy.data.objects.new('fireL', fl_light); COL.objects.link(o); o.visible_volume_scatter = False; o.location = FIRE + Vector((0, 0, 0.35))

# ---------------------------------------------------------------- plants: leafy vines + seagrass
leaf_m = bpy.data.materials.new('leaf'); leaf_m.use_nodes = True; nt = leaf_m.node_tree; L = nt.links
lb = nt.nodes['Principled BSDF']; lb.inputs['Roughness'].default_value = 0.5; lb.inputs['Specular IOR Level'].default_value = 0.4
at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'lcol'; L.new(at.outputs['Color'], lb.inputs['Base Color'])
tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); L.new(at.outputs['Color'], tr.inputs['Color'])
mixs = nt.nodes.new('ShaderNodeMixShader'); mixs.inputs['Fac'].default_value = 0.45
out = nt.nodes['Material Output']; L.new(lb.outputs[0], mixs.inputs[1]); L.new(tr.outputs[0], mixs.inputs[2]); L.new(mixs.outputs[0], out.inputs['Surface'])
me = bpy.data.meshes.new('plants'); bm = bmesh.new(); lcol = bm.loops.layers.color.new('lcol')
GREENS = [(0.08, 0.2, 0.03), (0.11, 0.24, 0.035), (0.06, 0.15, 0.025), (0.13, 0.22, 0.04), (0.09, 0.17, 0.045)]
def quad(a, b_, c, d, col):
    f = bm.faces.new((bm.verts.new(a), bm.verts.new(b_), bm.verts.new(c), bm.verts.new(d)))
    for l in f.loops: l[lcol] = (*col, 1)
def leaf(p, dirv, ln, w, col):
    side = dirv.cross(Vector((0, 0, 1)))
    if side.length < 1e-3: side = Vector((1, 0, 0))
    side.normalize()
    droop = Vector((0, 0, -0.35 * ln))
    pts = [p, p + dirv * ln * 0.35 + droop * 0.2, p + dirv * ln * 0.7 + droop * 0.55, p + dirv * ln + droop]
    ws = [0.15, 1.0, 0.75, 0.0]
    for i in range(3):
        a0, a1_ = pts[i] - side * w * ws[i], pts[i] + side * w * ws[i]
        b0, b1 = pts[i + 1] - side * w * ws[i + 1], pts[i + 1] + side * w * ws[i + 1]
        quad(a0, a1_, b1, b0, col)
    return pts
# every vine's stem written down as it's made, so the game knows exactly where each vine runs
# (saved as vines.json by vines_json(); the game uses it to snip them)
VINES = []
def vine(top, length, out_dir, sway=0.25):
    col = GREENS[rnd.randrange(len(GREENS))]; k = 1.7 + rnd.random() * 0.9; col = tuple(c * k for c in col)
    n = int(length / 0.11); p = Vector(top); ph = rnd.random() * 6.28
    vi = len(VINES); VINES.append({'out': out_dir.copy(), 'stem': [p.copy()]})
    for i in range(n):
        t = i / n
        q = p + Vector((math.sin(t * 5 + ph) * 0.02, math.cos(t * 4 + ph) * 0.02, -0.11)) + out_dir * 0.004
        quad(p - Vector((0.008, 0, 0)), p + Vector((0.008, 0, 0)), q + Vector((0.008, 0, 0)), q - Vector((0.008, 0, 0)), tuple(c * 0.6 for c in col))
        if rnd.random() < 0.85:
            for sgn in (-1, 1):
                ang = rnd.uniform(-0.9, 0.9)
                d = (out_dir * 0.8 + Vector((math.cos(ang), math.sin(ang), 0.0)) * 0.6 * sgn + Vector((0, 0, rnd.uniform(-0.2, 0.5)))).normalized()
                leaf(p, d, rnd.uniform(0.2, 0.42) * (0.6 + 0.6 * (1 - t)), rnd.uniform(0.04, 0.08), col)
        p = q
        VINES[vi]['stem'].append(p.copy())
def blade_tuft(c, count, hmax, col_base=None):
    for _ in range(count):
        a, d = rnd.random() * 6.28, math.sqrt(rnd.random()) * 0.4
        b0 = Vector((c[0] + math.cos(a) * d, c[1] + math.sin(a) * d, c[2])); h = rnd.uniform(0.3, 1.0) * hmax
        lean = Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0)); w = rnd.uniform(0.015, 0.035)
        col = GREENS[rnd.randrange(len(GREENS))]; ang = rnd.random() * 3.14; sd = Vector((math.cos(ang), math.sin(ang), 0))
        prev = None
        for i in range(9):
            t = i / 8; p = b0 + Vector((0, 0, t * h)) + lean * t * t * h; ww = w * (1 - t * 0.9)
            pair = (p - sd * ww, p + sd * ww)
            if prev: quad(prev[0], prev[1], pair[1], pair[0], tuple(cc * (0.5 + 0.7 * t) for cc in col))
            prev = pair
# vines spilling down the faces of the pillars that face the aisle
def drape(px, py, w, z0, z1, face, count):
    for _ in range(count):
        if face in ('+x', '-x'):
            sx = 1 if face == '+x' else -1; x = px + sx * (w / 2 + 0.06); y = py + rnd.uniform(-w / 2, w / 2); od = Vector((sx, 0, 0))
        else:
            sy = 1 if face == '+y' else -1; y = py + sy * (w / 2 + 0.06); x = px + rnd.uniform(-w / 2, w / 2); od = Vector((0, sy, 0))
        top = rnd.uniform(z0, z1); vine((x, y, top), rnd.uniform(0.8, min(2.6, top - 1.0)), od)
drape(-4.1, -7.2, 3.1, 5.6, 7.3, '+x', 7); drape(-4.1, -7.2, 3.1, 5.0, 6.8, '-y', 3)
drape(-3.0, 1.6, 2.5, 5.4, 7.0, '+x', 6); drape(-3.0, 1.6, 2.5, 5.0, 6.6, '-y', 3)
drape(3.3, 3.4, 1.7, 5.0, 6.5, '-x', 4); drape(5.4, 6.4, 1.8, 5.0, 6.0, '-x', 3)
drape(4.9, -5.2, 2.6, 5.4, 7.0, '-x', 6); drape(4.9, -5.2, 2.6, 5.0, 6.4, '-y', 3)
for c in [(-3.8, -4.2, 0.0), (-2.4, 1.0, FLOOR), (2.4, 2.6, FLOOR), (4.2, 5.6, FLOOR), (-3.6, 5.2, FLOOR), (4.4, -2.0, 0.0),
          (1.4, 6.6, FLOOR), (-1.2, 6.8, FLOOR), (6.2, 2.0, FLOOR), (-6.4, 3.4, FLOOR)]:
    blade_tuft(c, 10, 1.2)
bm.to_mesh(me); bm.free()
obj('plants', me, leaf_m)
def vines_json():   # three.js coordinates (y up) in whole millimetres: 'o' = the way the vine's wall faces, 's' = its stem, top down
    mm = lambda v: [round(v[0] * 1000), round(v[2] * 1000), round(-v[1] * 1000)]
    return {'vines': [{'o': [round(v['out'].x, 3), round(-v['out'].y, 3)], 's': [c for q in v['stem'] for c in mm(q)]} for v in VINES]}

# ---------------------------------------------------------------- fish
fish_m = bpy.data.materials.new('fish'); fish_m.use_nodes = True
fb = fish_m.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (0.025, 0.03, 0.03, 1)
fb.inputs['Metallic'].default_value = 0.2; fb.inputs['Roughness'].default_value = 0.35
def fish(pos, s, yaw, bend):
    me = bpy.data.meshes.new('fish'); bm = bmesh.new(); prev = None; N = 14
    for i in range(N + 1):
        t = i / N; x = (t - 0.5); r = 0.1 * max(math.sin(math.pi * min(1.0, t * 1.08 + 0.03)), 0.06) ** 0.7 * (1 - 0.55 * t)
        yb = math.sin(t * 3) * bend * t
        ring = [bm.verts.new((x, yb + math.cos(a * math.pi / 8) * r * 0.5, math.sin(a * math.pi / 8) * r * 1.25)) for a in range(16)]
        if prev:
            for a in range(16): bm.faces.new((prev[a], prev[(a + 1) % 16], ring[(a + 1) % 16], ring[a]))
        prev = ring
    tb = Vector((0.5, math.sin(3) * bend, 0)); tip = bm.verts.new(tb)
    for a in range(16): bm.faces.new((prev[a], prev[(a + 1) % 16], tip))
    t1 = bm.verts.new(tb + Vector((0.2, bend * 0.4, 0.16))); t2 = bm.verts.new(tb + Vector((0.13, bend * 0.3, 0.0))); t3 = bm.verts.new(tb + Vector((0.2, bend * 0.4, -0.16)))
    bm.faces.new((tip, t1, t2)); bm.faces.new((tip, t2, t3))
    d0 = bm.verts.new((-0.05, 0, 0.11)); d1 = bm.verts.new((0.08, 0, 0.19)); d2 = bm.verts.new((0.16, 0, 0.08))
    bm.faces.new((d0, d1, d2))
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free()
    obj('fish', me, fish_m, pos, (0, 0, yaw)).scale = (s, s, s)
fish((1.8, 3.0, 5.6), 0.9, math.radians(-20), 0.08)
fish((0.4, 1.0, 4.5), 0.8, math.radians(15), -0.06)
fish((1.6, 0.0, 3.9), 0.85, math.radians(-5), 0.05)

# ---------------------------------------------------------------- light + water
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.25, 0.6, 0.65, 1); bg.inputs['Strength'].default_value = float(os.environ.get('SKY', '0.45'))
me = bpy.data.meshes.new('water'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts: v.co = Vector((v.co.x * (2 * HW + 1), v.co.y * 34, v.co.z * (H + 0.6)))
bm.to_mesh(me); bm.free()
wm = bpy.data.materials.new('water'); wm.use_nodes = True; nt = wm.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
pv = nt.nodes.new('ShaderNodeVolumePrincipled')
pv.inputs['Color'].default_value = (0.32, 0.8, 0.65, 1); pv.inputs['Density'].default_value = float(os.environ.get('WD', '0.034'))
pv.inputs['Anisotropy'].default_value = 0.65; pv.inputs['Absorption Color'].default_value = (0.35, 0.8, 0.75, 1)
nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
obj('water', me, wm, (0, 0, (H + 0.6) / 2 - 0.3))
# sunlight from the surface: a narrow sun through the open coffers, rippled by a caustic gobo
sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = float(os.environ.get('SUN', '30')); sd.color = (1.0, 0.95, 0.82); sd.angle = math.radians(0.6)
sun = bpy.data.objects.new('sun', sd); COL.objects.link(sun)
SUN_DIR = Vector((0.18, -0.22, -1)).normalized()
sun.rotation_euler = SUN_DIR.to_track_quat('-Z', 'Y').to_euler()
# a faint cool fill from the doorway and from the far right, so the shadows aren't pure black
for loc, aim, e, size in [((DX, YB + 3.2, 3.0), (DX, YB - 4, 1.5), 6, 2.0), ((HW - 0.5, 6.0, 6.0), (0, 2, 1), 40, 3.0)]:
    l = bpy.data.lights.new('fill', 'AREA'); l.energy = e; l.color = (0.45, 0.8, 0.8); l.size = size
    o = bpy.data.objects.new('fill', l); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

for loc, aim, e, size, col in [((0, -15, 6.0), (0, 2, 1.5), float(os.environ.get('FILL', '110')), 10.0, (0.35, 0.75, 0.55)),
                                ((0, 2, H - 0.3), (0, 2, 0), 60, 9.0, (0.3, 0.7, 0.6)),
                                ((1.2, -3.2, 2.6), (-4.0, -4.5, 3.2), 170, 1.2, (1.0, 0.66, 0.34)),     # firelight raking the left pillars
                                ((-0.8, -3.0, 2.6), (4.6, -3.6, 3.0), 70, 1.2, (1.0, 0.66, 0.34)),
                                ((3.0, 3.0, 1.2), (-3.0, 1.6, 3.5), 220, 3.0, (0.6, 0.85, 0.75)), ((-2.5, 2.0, 1.2), (3.0, 1.0, 3.5), 140, 3.0, (0.6, 0.85, 0.75))]:     # bounce off the sunlit floor
    l = bpy.data.lights.new('lift', 'AREA'); l.energy = e; l.color = col; l.size = size
    o = bpy.data.objects.new('lift', l); COL.objects.link(o); o.location = loc; o.visible_volume_scatter = False
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
# debris over the open coffers breaks the sunlight into many thin rays
me = bpy.data.meshes.new('debris'); bm = bmesh.new()
for ix, iy in OPEN:
    cx, cy = -HW + 0.95 + ix * G, -14 + 0.95 + iy * G
    for _ in range(7):
        w_, d_ = rnd.uniform(0.08, 0.45), rnd.uniform(0.08, 0.6)
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx + rnd.uniform(-0.6, 0.6), cy + rnd.uniform(-0.6, 0.6), H + 2.2 + rnd.uniform(0, 0.6))) @ Matrix.Rotation(rnd.random() * 3, 4, 'Z') @ Matrix.Diagonal((w_, d_, 0.1, 1)))
bm.to_mesh(me); bm.free(); obj('debris', me, M_R)

# ---------------------------------------------------------------- DIRT: centuries of silt, slime and crust over everything.
# One value node per material (named DIRT): 0 = restored, 1 = buried. The bake renders both from the same scene.
def add_dirt(m):
    nt = m.node_tree; L = nt.links
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None: return
    dv = nt.nodes.new('ShaderNodeValue'); dv.name = 'DIRT'; dv.outputs[0].default_value = float(os.environ.get('DIRT', '0'))
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    def link_or(sock_in, fallback):
        return sock_in.links[0].from_socket if sock_in.links else fallback
    def noise(scale, detail, rough=0.6, stretch=None):
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough; src = geo.outputs['Position']
        if stretch:
            mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(src, mp.inputs['Vector']); src = mp.outputs[0]
        L.new(src, n.inputs['Vector']); return n.outputs['Fac']
    def mr(v, a, b_, lo=0.0, hi=1.0):
        n = nt.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; L.new(v, n.inputs['Value'])
        n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b_
        n.inputs['To Min'].default_value = lo; n.inputs['To Max'].default_value = hi; return n.outputs['Result']
    def mth(op, a, b_):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = True
        for i, v in enumerate((a, b_)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def mix(a, b_, fac, mode='MIX'):
        n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; n.clamp_result = True
        if isinstance(fac, (int, float)): n.inputs['Factor'].default_value = fac
        else: L.new(fac, n.inputs['Factor'])
        for sock, v in ((n.inputs['A'], a), (n.inputs['B'], b_)):
            if isinstance(v, tuple): sock.default_value = (*v, 1)
            else: L.new(v, sock)
        return n.outputs['Result']
    if b.inputs['Base Color'].links: base = b.inputs['Base Color'].links[0].from_socket
    else:
        c = nt.nodes.new('ShaderNodeRGB'); c.outputs[0].default_value = tuple(b.inputs['Base Color'].default_value); base = c.outputs[0]
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
    big = noise(0.7, 5); mid = noise(3.2, 7); fine = noise(26.0, 6, 0.7)
    # murk: everything dimmed and drowned in a grey-green film
    base = mix(base, (0.3, 0.29, 0.24), 0.65)                     # under the silt the stone's pattern is lost
    col = mix(base, (0.36, 0.4, 0.3), 1.0, 'MULTIPLY')
    col = mix(col, (0.07, 0.08, 0.055), 0.55)
    # slime: dark olive patches, blotchy and soft
    sl = mr(mth('ADD', big, mth('MULTIPLY', mid, 0.45)), 0.4, 0.68)
    col = mix(col, (0.02, 0.03, 0.012), mth('MULTIPLY', sl, 0.92))
    # silt: thick pale sediment on anything facing up, drifts thinning down the sides
    up = mr(sep.outputs['Z'], -0.1, 0.85)
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 1.2; ao.only_local = False
    nook = mr(ao.outputs['AO'], 0.85, 0.35)                       # silt piles into corners and against walls
    silt = mr(mth('ADD', mth('ADD', mth('MULTIPLY', up, 0.8), mth('MULTIPLY', mth('SUBTRACT', big, 0.5), 0.7)), mth('MULTIPLY', nook, 0.45)), 0.35, 0.8)
    col = mix(col, mix((0.11, 0.105, 0.08), (0.16, 0.15, 0.11), mid), silt)
    # crust: pale barnacle specks
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 14.0; L.new(geo.outputs['Position'], vo.inputs['Vector'])
    sp = mth('MULTIPLY', mr(vo.outputs['Distance'], 0.22, 0.08), mr(noise(2.2, 3), 0.55, 0.75))
    col = mix(col, (0.2, 0.2, 0.17), mth('MULTIPLY', sp, 0.0))   # crust specks: off (read as leopard print)
    # dark run-off streaks down the walls
    st = noise(1.6, 4, stretch=(3.0, 3.0, 0.15))
    col = mix(col, mix(col, (0.4, 0.4, 0.35), 1.0, 'MULTIPLY'), mth('MULTIPLY', mr(st, 0.48, 0.66), mth('SUBTRACT', 1.0, up)))
    L.new(mix(base, col, dv.outputs[0]), b.inputs['Base Color'])
    # dirt is matte: no wet glints
    r0 = link_or(b.inputs['Roughness'], None)
    rv = nt.nodes.new('ShaderNodeValue'); rv.outputs[0].default_value = b.inputs['Roughness'].default_value
    rm = nt.nodes.new('ShaderNodeMix'); rm.data_type = 'FLOAT'; L.new(dv.outputs[0], rm.inputs['Factor'])
    L.new(r0 if r0 else rv.outputs[0], rm.inputs['A']); rm.inputs['B'].default_value = 0.95
    L.new(rm.outputs['Result'], b.inputs['Roughness'])
    if 'Metallic' in b.inputs:
        m0 = link_or(b.inputs['Metallic'], None)
        mv = nt.nodes.new('ShaderNodeValue'); mv.outputs[0].default_value = b.inputs['Metallic'].default_value
        mm = nt.nodes.new('ShaderNodeMix'); mm.data_type = 'FLOAT'; L.new(dv.outputs[0], mm.inputs['Factor'])
        L.new(m0 if m0 else mv.outputs[0], mm.inputs['A']); mm.inputs['B'].default_value = 0.0
        L.new(mm.outputs['Result'], b.inputs['Metallic'])
for _m in list(bpy.data.materials):
    if _m.use_nodes and _m.name.split('.')[0] not in ('flame', 'water', 'fish'): add_dirt(_m)
# ---------------------------------------------------------------- camera + render
cams = {'main': ((0.15, -13.0, 2.15), (0.3, 4.0, 3.25), 70), 'close': ((-1.0, -9.5, 2.2), (-2.6, -6.0, 2.4), 50)}
cpos, caim, fov = cams.get(CAM, cams['main'])
cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'HORIZONTAL'; cd.angle = math.radians(fov)
cam = bpy.data.objects.new('cam', cd); COL.objects.link(cam); cam.location = cpos
cam.rotation_euler = (Vector(caim) - Vector(cpos)).to_track_quat('-Z', 'Y').to_euler(); S.camera = cam
S.render.engine = 'CYCLES'
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d_ in p.devices: d_.use = True
    S.cycles.device = 'GPU'
except Exception as e: print('GPU fail', e)
S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 3; S.cycles.glossy_bounces = 2; S.cycles.volume_bounces = 1
S.cycles.transparent_max_bounces = 4; S.cycles.volume_step_rate = 1.0; S.cycles.sample_clamp_indirect = 5
S.render.resolution_x = W; S.render.resolution_y = int(W * 842 / 1500)
S.view_settings.view_transform = 'AgX'; S.view_settings.look = os.environ.get('LOOK', 'AgX - High Contrast'); S.view_settings.exposure = float(os.environ.get('EXPO', '0.9'))
S.render.filepath = OUT
if not os.environ.get('HALL_BAKE'):
    import time; _t = time.time(); bpy.ops.render.render(write_still=True); print('RENDER SECONDS', round(time.time() - _t)); print('RENDERED', OUT)
