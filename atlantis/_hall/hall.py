# Atlantis: the sunken hall. Built + rendered headless.
# blender -b -P hall.py -- <out.png> <samples> <width> <cam>
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix, Euler

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; SPP = int(argv[1]); W = int(argv[2]); CAM = argv[3] if len(argv) > 3 else 'main'
HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, 'assets')
rnd = random.Random(7)
_ROF = random.Random(99)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
COL = S.collection

# =========================================================== materials
def node(nt, t, loc=(0, 0), **kw):
    n = nt.nodes.new(t); n.location = loc
    for k, v in kw.items(): setattr(n, k, v)
    return n
def tex_img(nt, path, coord, noncolor=False):
    im = bpy.data.images.load(path, check_existing=True)
    if noncolor: im.colorspace_settings.name = 'Non-Color'
    n = node(nt, 'ShaderNodeTexImage', image=im, projection='BOX', projection_blend=0.25)
    nt.links.new(coord, n.inputs['Vector'])
    return n

def stone(name, tex, scale=1.0, tint=(1, 1, 1), grime=1.0, silt=1.0, algae=1.0, streaks=1.0, bump=1.0):
    """Photo-scanned stone + the history water leaves on it: crevice dirt, silt on top faces,
    algae creeping up from the floor, vertical stains, darker damp bases."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; L = nt.links
    bsdf = nt.nodes['Principled BSDF']
    T = os.path.join(A, 'tex', tex)
    tc = node(nt, 'ShaderNodeTexCoord'); oi = node(nt, 'ShaderNodeAttribute', attribute_type='OBJECT', attribute_name='rof')   # per-object texture offset (reproducible in the game)
    off = node(nt, 'ShaderNodeVectorMath', operation='MULTIPLY_ADD')
    L.new(tc.outputs['Object'], off.inputs[0]); off.inputs[1].default_value = (1 / scale,) * 3
    rv = node(nt, 'ShaderNodeCombineXYZ'); L.new(oi.outputs['Fac'], rv.inputs[0]); L.new(oi.outputs['Fac'], rv.inputs[1])
    rs = node(nt, 'ShaderNodeVectorMath', operation='SCALE'); L.new(rv.outputs[0], rs.inputs[0]); rs.inputs['Scale'].default_value = 17.0
    L.new(rs.outputs[0], off.inputs[2])
    co = off.outputs[0]
    diff = tex_img(nt, os.path.join(T, 'Diffuse.jpg'), co)
    rough = tex_img(nt, os.path.join(T, 'Rough.jpg'), co, True)
    nor = tex_img(nt, os.path.join(T, 'nor_gl.jpg'), co, True)
    col = diff.outputs['Color']
    if os.path.exists(os.path.join(T, 'AO.jpg')):
        ao_t = tex_img(nt, os.path.join(T, 'AO.jpg'), co, True)
        mm = node(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mm.inputs['Factor'].default_value = 1
        L.new(col, mm.inputs['A']); L.new(ao_t.outputs['Color'], mm.inputs['B']); col = mm.outputs['Result']
    def mix(a, b, fac, mode='MIX'):
        n = node(nt, 'ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_result=True)
        if isinstance(fac, float): n.inputs['Factor'].default_value = fac
        else: L.new(fac, n.inputs['Factor'])
        for sock, v in ((n.inputs['A'], a), (n.inputs['B'], b)):
            if isinstance(v, tuple): sock.default_value = (*v, 1)
            else: L.new(v, sock)
        return n.outputs['Result']
    def math_(op, a, b=None, clamp=False):
        n = node(nt, 'ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def noise(scale, detail=6, vec=None, stretch=None):
        n = node(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        src = tc.outputs['Object'] if vec is None else vec
        if stretch:
            mp = node(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(src, mp.inputs['Vector']); src = mp.outputs[0]
        L.new(src, n.inputs['Vector']); return n.outputs['Fac']
    def ramp(v, a, b):
        n = node(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); L.new(v, n.inputs['Value'])
        n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b; return n.outputs['Result']
    col = mix(col, tint, 1.0, 'MULTIPLY')
    geo = node(nt, 'ShaderNodeNewGeometry')
    pos = node(nt, 'ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], pos.inputs[0])
    nz = node(nt, 'ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], nz.inputs[0])
    # crevice dirt
    ao = node(nt, 'ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = 0.6
    dirt = ramp(ao.outputs['AO'], 0.15, 0.95)
    col = mix(mix(col, (0.05, 0.06, 0.05), 1.0, 'MULTIPLY'), col, math_('MAXIMUM', dirt, 1 - 0.65 * grime))
    # vertical water stains
    st = noise(2.0, 4, geo.outputs['Position'], (2.5, 2.5, 0.12))
    col = mix(col, mix(col, (0.55, 0.55, 0.5), 1.0, 'MULTIPLY'), math_('MULTIPLY', ramp(st, 0.45, 0.7), 0.7 * streaks))
    # algae + damp creeping up from the floor
    h = ramp(pos.outputs['Z'], 1.8, 0.0)
    an = noise(1.3, 8, geo.outputs['Position'])
    alg = math_('MULTIPLY', ramp(math_('ADD', an, math_('MULTIPLY', h, 0.35)), 0.55, 0.72), algae)
    col = mix(col, (0.07, 0.12, 0.07), math_('MULTIPLY', alg, 0.85))
    col = mix(col, mix(col, (0.6, 0.62, 0.6), 1.0, 'MULTIPLY'), math_('MULTIPLY', h, 0.6))
    # silt settled on top faces
    sn = noise(3.0, 6, geo.outputs['Position'])
    top = math_('MULTIPLY', ramp(math_('ADD', nz.outputs['Z'], math_('MULTIPLY', math_('SUBTRACT', sn, 0.5), 0.6)), 0.55, 0.9), silt)
    col = mix(col, (0.34, 0.33, 0.28), math_('MULTIPLY', top, 0.8))
    L.new(col, bsdf.inputs['Base Color'])
    rr = node(nt, 'ShaderNodeMapRange'); L.new(rough.outputs['Color'], rr.inputs['Value']); rr.inputs['To Min'].default_value = 0.55
    L.new(rr.outputs['Result'], bsdf.inputs['Roughness'])
    nm = node(nt, 'ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.8 * bump; L.new(nor.outputs['Color'], nm.inputs['Color'])
    bp = node(nt, 'ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.08 * bump; bp.inputs['Distance'].default_value = 0.02
    L.new(noise(14.0, 10, geo.outputs['Position']), bp.inputs['Height']); L.new(nm.outputs['Normal'], bp.inputs['Normal'])
    L.new(bp.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Specular IOR Level'].default_value = 0.3
    m['tex'] = tex; m['tscale'] = scale
    return m

def emissive(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
    b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = strength
    return m

M_PIER = stone('pier', 'large_sandstone_blocks_01', 3.0, (0.72, 0.78, 0.78))
M_WALL = stone('wall', 'old_sandstone_02', 2.5, (0.62, 0.68, 0.68), streaks=1.3)
M_CEIL = stone('ceil', 'concrete_slab_wall', 3.0, (0.55, 0.58, 0.58), silt=0.4, algae=0.3)
M_FLOOR = stone('floor', 'seaworn_stone_tiles', 2.2, (0.7, 0.74, 0.72), silt=0.0, algae=0.5, streaks=0)
M_DAIS = stone('dais', 'white_sandstone_blocks_02', 2.0, (0.75, 0.78, 0.76))
M_RUBBLE = stone('rubble', 'rock_wall_10', 2.0, (0.38, 0.43, 0.42), silt=0.0)

def sand_mat():
    m = stone('sand', 'coast_sand_01', 1.6, (0.72, 0.72, 0.66), grime=0.3, silt=0, algae=0.15, streaks=0, bump=0.6)
    return m
M_SAND = sand_mat()

# =========================================================== geometry helpers
def obj(name, me, mat, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, me); COL.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o['rof'] = _ROF.random()
    if mat: me.materials.append(mat)
    return o
def box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.04, segs=2):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bm.to_mesh(me); bm.free()
    o = obj(name, me, mat, loc, rot)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = segs; b.limit_method = 'ANGLE'
    return o
def chip(o, amt=0.06, scale=1.2, sub=3):
    """break up perfect edges: subdivide + noise displacement (rough, eroded stone)"""
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = s.render_levels = sub; s.subdivision_type = 'SIMPLE'
    t = bpy.data.textures.new(o.name + '_n', 'CLOUDS'); t.noise_scale = scale; t.noise_depth = 2
    d = o.modifiers.new('disp', 'DISPLACE'); d.texture = t; d.strength = amt; d.mid_level = 0.5; d.texture_coords = 'GLOBAL'
    return o

# =========================================================== the hall
HW, H = 11.0, 15.0           # half-width between side walls, ceiling height
Y0, Y1 = -26.0, 34.0         # front / back
floor = box('floor', (2 * HW + 4, Y1 - Y0 + 8, 1.0), (0, (Y0 + Y1) / 2, -0.5), M_FLOOR, bevel=0)

# sand drifts: a displaced sheet poking through the tiles in patches
me = bpy.data.meshes.new('sand'); bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=200, y_segments=300, size=1.0)
for v in bm.verts: v.co.x *= HW + 1; v.co.y = v.co.y * 31 + 4
bm.to_mesh(me); bm.free()
sand = obj('sand', me, M_SAND, (0, 0, -0.06))
t = bpy.data.textures.new('dunes', 'CLOUDS'); t.noise_scale = 3.2
d = sand.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = 0.42; d.mid_level = 0.62; d.texture_coords = 'GLOBAL'

# side walls, back wall with a great doorway, the ceiling slab with a broken skylight
for sx in (-1, 1):
    box(f'wall{sx}', (1.6, Y1 - Y0, H + 2), (sx * (HW + 0.8), (Y0 + Y1) / 2, (H + 2) / 2), M_WALL, bevel=0)
    # wall pilasters + deep recesses so the walls aren't flat
    for y in range(-22, 34, 8):
        box(f'pil{sx}_{y}', (0.9, 1.6, H), (sx * (HW - 0.4), y, H / 2), M_WALL)
box('back_l', (HW - 2.4, 1.6, H + 2), (-(HW + 2.4) / 2 - 0.0, Y1, (H + 2) / 2), M_WALL, bevel=0)
box('back_r', (HW - 2.4, 1.6, H + 2), ((HW + 2.4) / 2, Y1, (H + 2) / 2), M_WALL, bevel=0)
box('lintel', (5.2, 1.8, 3.2), (0, Y1, 9.4 + 1.6), M_WALL)
box('back_top', (2 * HW, 1.6, H + 2 - 11), (0, Y1, 11 + (H + 2 - 11) / 2), M_WALL, bevel=0)
box('beyond', (8, 1, 12), (0, Y1 + 9, 6), M_WALL, bevel=0)
box('beyond_l', (1, 9, 12), (-3.2, Y1 + 4.5, 6), M_WALL, bevel=0); box('beyond_r', (1, 9, 12), (3.2, Y1 + 4.5, 6), M_WALL, bevel=0)
box('beyond_c', (8, 9, 1), (0, Y1 + 4.5, 12.2), M_WALL, bevel=0)

ceil = box('ceiling', (2 * HW + 2, Y1 - Y0 + 2, 2.4), (0, (Y0 + Y1) / 2, H + 1.2), M_CEIL, bevel=0)
# coffers on the underside + the hole the light comes through
cutter = box('coffer', (1.5, 1.5, 0.8), (-HW + 1.6, Y0 + 1.6, H), None, bevel=0)
a1 = cutter.modifiers.new('ax', 'ARRAY'); a1.count = 9; a1.relative_offset_displace = (1.6, 0, 0)
a2 = cutter.modifiers.new('ay', 'ARRAY'); a2.count = 23; a2.relative_offset_displace = (0, 1.6, 0)
cutter.hide_render = True; cutter.display_type = 'WIRE'
bo = ceil.modifiers.new('coffers', 'BOOLEAN'); bo.object = cutter; bo.operation = 'DIFFERENCE'
hole = box('hole', (6.5, 9, 6), (1.2, 7, H + 1), None, (0, 0, 0.25), bevel=0); chip(hole, 0.55, 0.9, 5)
hole.hide_render = True; hole.display_type = 'WIRE'
bo = ceil.modifiers.new('hole', 'BOOLEAN'); bo.object = hole; bo.operation = 'DIFFERENCE'

# the piers: two rows of massive square monoliths, plinths and capitals, a couple broken
PIERS = [(-6.2, y) for y in (-14, -4, 6, 16, 26)] + [(6.2, y) for y in (-14, -4, 6, 16, 26)]
for i, (x, y) in enumerate(PIERS):
    broken = (x, y) in ((6.2, 6), (-6.2, 16))
    hh = 6.5 if broken else H - 1.2
    box(f'plinth{i}', (2.9, 2.9, 0.7), (x, y, 0.35), M_PIER, bevel=0.06, segs=3)
    p = box(f'pier{i}', (2.1, 2.1, hh), (x, y, 0.7 + hh / 2), M_PIER, bevel=0.05, segs=3)
    box(f'band{i}', (2.4, 2.4, 0.35), (x, y, 1.6), M_PIER, bevel=0.04)
    if broken:
        chip(p, 0.25, 0.7, 3)
    else:
        box(f'cap{i}', (2.8, 2.8, 0.6), (x, y, H - 0.5 - 0.3 + 0.1), M_PIER, bevel=0.06, segs=3)

# collapsed ceiling slab + a fallen pier lying across the floor
f = box('fallen_slab', (6, 4.5, 1.6), (4.5, 9.5, 1.1), M_RUBBLE, (0.25, -0.18, 0.4), bevel=0.16, segs=3); chip(f, 0.2, 1.5, 4)
_t2 = bpy.data.textures.new('slab_fine', 'CLOUDS'); _t2.noise_scale = 0.35; _t2.noise_depth = 3
_d2 = f.modifiers.new('fine', 'DISPLACE'); _d2.texture = _t2; _d2.strength = 0.045; _d2.texture_coords = 'GLOBAL'
f = box('fallen_pier', (2.0, 2.0, 7.5), (-1.8, 19.5, 1.0), M_PIER, (math.radians(88), 0.08, math.radians(62)), bevel=0.05); chip(f, 0.22, 0.7, 3)

# the dais at the centre, where the Heart rests
for k, (w, d, z) in enumerate([(9, 7, 0.3), (7, 5.2, 0.3), (5, 3.6, 0.3)]):
    box(f'step{k}', (w, d, 0.3), (0, 3, 0.15 + k * 0.3), M_DAIS, bevel=0.035)
box('altar', (1.4, 1.4, 1.1), (0, 3, 0.9 + 0.55), M_DAIS, bevel=0.06, segs=3)
heart_m = emissive('heart', (1.0, 0.62, 0.22), 18)
me = bpy.data.meshes.new('heart'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.22); bm.to_mesh(me); bm.free()
obj('heart', me, heart_m, (0, 3, 2.25), (0.3, 0.2, 0.4)).scale = (0.8, 0.8, 1.5)

# =========================================================== scanned models
def model(asset, height, loc, rz=0.0, rx=0.0, by_max=False):
    d = os.path.join(A, 'mod', asset)
    gl = [f for f in os.listdir(d) if f.endswith('.gltf')][0]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, gl))
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(asset, None); COL.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    size = mx - mn; s = height / (max(size) if by_max else size.z)
    for o in new:
        if o.parent is root: o.location -= Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    root.scale = (s, s, s); root.location = loc; root.rotation_euler = (rx, 0, rz)
    return root, new
def tint_model(objs, mult, algae=0.0):
    for o in objs:
        for slot in getattr(o, 'material_slots', []):
            m = slot.material
            if not m or not m.use_nodes or m.get('_tinted'): continue
            b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
            mm = m.node_tree.nodes.new('ShaderNodeMix'); mm.data_type = 'RGBA'; mm.blend_type = 'MULTIPLY'; mm.inputs['Factor'].default_value = 1
            if src: m.node_tree.links.new(src, mm.inputs['A'])
            else: mm.inputs['A'].default_value = b.inputs['Base Color'].default_value
            mm.inputs['B'].default_value = (*mult, 1)
            m.node_tree.links.new(mm.outputs['Result'], b.inputs['Base Color']); m['_tinted'] = 1

for x, y, rz in ((-6.2, 1.0, 0.4), (6.2, 1.0, -0.4)):
    box(f'ped{x}', (1.5, 1.5, 1.4), (x * 0.62, y, 0.7), M_DAIS, bevel=0.05)
r, o = model('gothic_statue', 3.1, (-6.2 * 0.62, 1.0, 1.4), math.radians(200)); tint_model(o, (0.62, 0.7, 0.68))
r, o = model('marble_bust_01', 1.3, (6.2 * 0.62, 1.0, 1.4), math.radians(160)); tint_model(o, (0.6, 0.68, 0.66))
r, o = model('bronze_shark_statue', 4.2, (-8.6, 22, 0.0), math.radians(30), by_max=True); tint_model(o, (0.4, 0.55, 0.5))
r, o = model('lion_head', 1.6, (0, Y1 - 0.9, 13.0), 0, math.radians(90), by_max=True); tint_model(o, (0.5, 0.58, 0.56))
for k, (asset, h, x, y, rz) in enumerate([('coast_rocks_01', 1.6, 7.5, -9, 0.3), ('coast_rocks_02', 1.2, -8.2, 11, 1.1), ('coast_rocks_05', 2.2, 8.4, 20, 2.0),
                                           ('boulder_01', 1.8, -3.5, 12.5, 0.7), ('coast_rocks_01', 1.0, 2.6, -11, 2.4), ('rock_moss_set_01', 1.4, -8.8, -10, 0.2),
                                           ('coast_rocks_02', 0.9, 6.5, 12.6, 1.4), ('boulder_01', 1.0, 3.5, 23, 0.9)]):
    r, o = model(asset, h, (x, y, -0.15), rz, by_max=False); tint_model(o, (0.55, 0.62, 0.6))
for k, (asset, h, x, y, tip) in enumerate([('antique_ceramic_vase_01', 1.0, -3.2, -2.0, 0), ('ceramic_vase_02', 0.8, -2.4, -2.6, 1),
                                           ('antique_ceramic_vase_01', 0.9, 7.9, 3.0, 1), ('ceramic_vase_02', 0.75, 4.2, -5.5, 0)]):
    r, o = model(asset, h, (x, y, 0.25 if tip else 0.0), k * 1.3, math.radians(85) if tip else 0); tint_model(o, (0.55, 0.62, 0.6))
r, o = model('dead_tree_trunk', 5.0, (8.6, -2, 0.0), math.radians(110), by_max=True); tint_model(o, (0.35, 0.42, 0.38))

# =========================================================== kelp: tapered ribbons swaying up from the floor
kelp_m = bpy.data.materials.new('kelp'); kelp_m.use_nodes = True
kb = kelp_m.node_tree.nodes['Principled BSDF']
kb.inputs['Roughness'].default_value = 0.62
kb.inputs['Subsurface Weight'].default_value = 0.08; kb.inputs['Subsurface Radius'].default_value = (0.05, 0.06, 0.02)
kb.inputs['Transmission Weight'].default_value = 0.0
_at = kelp_m.node_tree.nodes.new('ShaderNodeAttribute'); _at.attribute_name = 'kcol'
kelp_m.node_tree.links.new(_at.outputs['Color'], kb.inputs['Base Color'])
me = bpy.data.meshes.new('kelp'); bm = bmesh.new()
kcol = bm.loops.layers.color.new('kcol')
KPAL = [(0.075, 0.07, 0.03), (0.095, 0.09, 0.04), (0.06, 0.065, 0.035), (0.085, 0.065, 0.03), (0.105, 0.1, 0.05)]
def strand(x, y, h, w, ph):
    prev = None; segs = 22
    base = KPAL[rnd.randrange(len(KPAL))]; vary = 0.75 + rnd.random() * 0.5
    lean = (rnd.random() - 0.5) * 0.9, (rnd.random() - 0.5) * 0.9
    curl = 0.15 + rnd.random() * 0.5; freq = 2.0 + rnd.random() * 2.5
    top = 1.0 - (rnd.random() * 0.25 if rnd.random() < 0.4 else 0)     # some tips broken off
    for i in range(segs + 1):
        t = i / segs * top; z = t * h
        cx = x + lean[0] * t * t * h * 0.3 + math.sin(t * freq + ph) * curl * t + math.sin(t * 11 + ph * 2) * 0.04
        cy = y + lean[1] * t * t * h * 0.3 + math.cos(t * freq * 0.8 + ph) * curl * 0.8 * t
        ww = w * (0.3 + 0.7 * math.sin(math.pi * min(1, t * 1.1 + 0.05))) * (1 - t * 0.5) * (0.85 + 0.3 * math.sin(t * 17 + ph))
        if top < 1 and i == segs: ww *= 0.55
        a = ph + t * (1.2 + curl * 2)
        dx, dy = math.cos(a) * ww, math.sin(a) * ww
        v1 = bm.verts.new((cx - dx, cy - dy, z)); v2 = bm.verts.new((cx + dx, cy + dy, z))
        if prev:
            f = bm.faces.new((prev[0], prev[1], v2, v1))
            sh = (0.55 + 0.6 * t) * vary * (0.9 + 0.2 * rnd.random())   # dark stems, paler worn blades
            for l in f.loops: l[kcol] = (base[0] * sh * (1 + 0.25 * t), base[1] * sh, base[2] * sh, 1)
        prev = (v1, v2)
CLUSTERS = [(6.2 - 1.6, -4 + 1.5), (-6.2 + 1.5, 6 - 1.4), (-9.6, 2), (9.7, -10), (9.6, 13), (-9.7, 24), (3.5, 15),
            (5.2, 27.0), (-4.5, 29), (-8.8, -6.5), (8.9, -6.0)]
for cx, cy in CLUSTERS:
    for k in range(rnd.randint(16, 26)):
        a, d = rnd.random() * 6.28, math.sqrt(rnd.random()) * 1.1
        strand(cx + math.cos(a) * d, cy + math.sin(a) * d, 0.6 + rnd.random() ** 1.6 * 5.2, 0.07 + rnd.random() ** 2 * 0.2, rnd.random() * 6.28)
bm.to_mesh(me); bm.free()
k = obj('kelp', me, kelp_m)
k.modifiers.new('solid', 'SOLIDIFY').thickness = 0.004

# marine snow
me = bpy.data.meshes.new('snow'); bm = bmesh.new()
for i in range(2500):
    c = Vector((rnd.uniform(-HW, HW), rnd.uniform(-22, 30), rnd.uniform(0.2, H - 0.5)))
    r = rnd.uniform(0.006, 0.016)
    bmesh.ops.create_icosphere(bm, subdivisions=0, radius=r, matrix=Matrix.Translation(c))
bm.to_mesh(me); bm.free()
snow_m = bpy.data.materials.new('snow'); snow_m.use_nodes = True
sb = snow_m.node_tree.nodes['Principled BSDF']; sb.inputs['Base Color'].default_value = (0.7, 0.8, 0.8, 1); sb.inputs['Roughness'].default_value = 1
sb.inputs['Emission Color'].default_value = (0.6, 0.85, 0.9, 1); sb.inputs['Emission Strength'].default_value = 0.6
obj('snow', me, snow_m)

# =========================================================== light
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.022, 0.04, 0.06, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.3

# water: a volume filling the hall, so light becomes visible shafts
me = bpy.data.meshes.new('water'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts: v.co = Vector((v.co.x * (2 * HW + 1), v.co.y * (Y1 - Y0 + 30) + 0, v.co.z * (H + 14)))
bm.to_mesh(me); bm.free()
wm = bpy.data.materials.new('water'); wm.use_nodes = True
nt = wm.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
pv = nt.nodes.new('ShaderNodeVolumePrincipled')
pv.inputs['Color'].default_value = (0.35, 0.75, 0.85, 1); pv.inputs['Density'].default_value = 0.012
pv.inputs['Anisotropy'].default_value = 0.55; pv.inputs['Absorption Color'].default_value = (0.45, 0.85, 0.9, 1)
nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
w = obj('water', me, wm, (0, (Y0 + Y1) / 2, (H + 14) / 2 - 1))

# the surface light through the broken roof
sun = bpy.data.lights.new('surface', 'SUN'); sun.energy = 15.0; sun.angle = math.radians(3)
sun.color = (0.72, 0.92, 1.0)
so = bpy.data.objects.new('surface', sun); COL.objects.link(so); so.rotation_euler = (math.radians(14), math.radians(-9), 0)
# caustic gobo: a dappled sheet just under the surface, so the shaft lands in shimmering patterns
me = bpy.data.meshes.new('gobo'); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=12); bm.to_mesh(me); bm.free()
gm = bpy.data.materials.new('gobo'); gm.use_nodes = True; nt = gm.node_tree
nt.nodes.remove(nt.nodes['Principled BSDF'])
vor = nt.nodes.new('ShaderNodeTexVoronoi'); vor.feature = 'DISTANCE_TO_EDGE'; vor.inputs['Scale'].default_value = 3.2
mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.0; mr.inputs['From Max'].default_value = 0.09
nt.links.new(vor.outputs['Distance'], mr.inputs['Value'])
tr = nt.nodes.new('ShaderNodeBsdfTransparent'); hd = nt.nodes.new('ShaderNodeHoldout')
mix = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mr.outputs[0], mix.inputs[0])
# light passes through the bright web (1 - mask), blocked elsewhere -> dapples
bs = nt.nodes.new('ShaderNodeBsdfDiffuse'); bs.inputs['Color'].default_value = (0, 0, 0, 1)
inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
nt.links.new(mr.outputs[0], inv.inputs[1])
mix2 = nt.nodes.new('ShaderNodeMixShader'); mix2.inputs[0].default_value = 0.0
fl = nt.nodes.new('ShaderNodeMapRange'); fl.inputs['To Min'].default_value = 0.4; nt.links.new(inv.outputs[0], fl.inputs['Value'])
nt.links.new(fl.outputs[0], mix.inputs[0]); nt.links.new(bs.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2])
lp = nt.nodes.new('ShaderNodeLightPath'); mix3 = nt.nodes.new('ShaderNodeMixShader')
nt.links.new(lp.outputs['Is Camera Ray'], mix3.inputs[0]); nt.links.new(mix.outputs[0], mix3.inputs[1]); nt.links.new(tr.outputs[0], mix3.inputs[2])
nt.links.new(mix3.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
g = obj('gobo', me, gm, (1.2, 7, H + 3.2))
mm = g.modifiers  # (flat sheet, no modifiers)

# warm uplights at the pier bases, aimed up the faces (the bricelab trick)
def spot(loc, aim, color, energy, size_deg=60, blend=0.9, radius=0.08):
    l = bpy.data.lights.new('spot', 'SPOT'); l.energy = energy; l.color = color
    l.spot_size = math.radians(size_deg); l.spot_blend = blend; l.shadow_soft_size = radius
    o = bpy.data.objects.new('spot', l); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
WARM, TEAL = (1.0, 0.78, 0.56), (0.62, 0.84, 1.0)   # warm white + cool blue-white, not saturated
def panel(loc, aim, color, energy, w, h, spread=110):
    # a wide soft light source: big area = soft gradients and soft shadows
    l = bpy.data.lights.new('panel', 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h
    l.energy = energy; l.color = color; l.spread = math.radians(spread)
    o = bpy.data.objects.new('panel', l); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
LAMPS = []   # (position, colour) for the game's glow haze
for i, (x, y) in enumerate(PIERS):
    sx = 1 if x < 0 else -1   # face toward the aisle
    c = WARM if i % 2 == 0 else TEAL
    pos = (x + sx * 2.0, y, 0.15)
    panel(pos, (x + sx * 1.0, y, 5.0), c, 260 if i % 2 == 0 else 160, 1.6, 0.6)
    LAMPS.append((pos, c))
# the doorway glows teal from deeper inside
pt = bpy.data.lights.new('door', 'AREA'); pt.energy = 1200; pt.color = TEAL; pt.size = 4.5
o = bpy.data.objects.new('door', pt); COL.objects.link(o); o.location = (0, Y1 + 4.5, 9.5); o.rotation_euler = (math.radians(-130), 0, 0)
for x in (-3.4, 3.4):
    panel((x, -1.4, 0.5), (x * 0.4, 3.0, 1.2), WARM, 70, 1.4, 1.0, 140)
# the Heart's own glow
hl = bpy.data.lights.new('heart', 'POINT'); hl.energy = 60; hl.color = (1.0, 0.6, 0.25); hl.shadow_soft_size = 0.15
o = bpy.data.objects.new('heartL', hl); COL.objects.link(o); o.location = (0, 3, 2.3)

# =========================================================== camera + render
cams = {
    'main': ((0.6, -12.5, 2.5), (0.0, 8.0, 6.0)),
    'side': ((-4.6, -16.0, 2.4), (2.0, 10.0, 6.4)),
    'low':  ((1.5, -9.0, 1.1), (0.0, 6.0, 5.0)),
}
cpos, caim = cams[CAM]
cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(48)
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
S.cycles.transparent_max_bounces = 4; S.cycles.volume_step_rate = 2.0; S.cycles.volume_preview_step_rate = 2.0
S.cycles.sample_clamp_indirect = 6
S.render.resolution_x = W; S.render.resolution_y = int(W * 9 / 16)
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 1.0
S.render.filepath = OUT
if not os.environ.get('HALL_BAKE'):
    import time; _t = time.time(); bpy.ops.render.render(write_still=True); print('RENDER SECONDS', round(time.time() - _t))
    print('RENDERED', OUT)
