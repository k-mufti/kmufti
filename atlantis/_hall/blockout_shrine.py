# Atlantis: the shrine, step 1 — BLOCKOUT. Shapes + camera only, grey clay, no textures.
# Judge composition from the exact game camera before anything else (Brice's step 1).
# blender -b --factory-startup -P blockout.py -- <out.png> [samples] [width] [view]
#   view: game (default) | wide (a step back, to see the whole room)
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/blockout.png'
SPP = int(argv[1]) if len(argv) > 1 else 96
W = int(argv[2]) if len(argv) > 2 else 1600
VIEW = argv[3] if len(argv) > 3 else 'game'

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
COL = S.collection

# ---------------------------------------------------------------- materials: clay + light
def mat(name, col, rough=0.8, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m
CLAY = mat('clay', (0.42, 0.42, 0.41))
SKY = mat('sky', (0, 0, 0), emit=(0.75, 0.92, 1.0), strength=6.0)
EMBER = mat('ember', (0, 0, 0), emit=(1.0, 0.45, 0.12), strength=30.0)

def box(name, x0, x1, y0, y1, z0, z1, m=CLAY):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(m)
    return o

# ---------------------------------------------------------------- the room (y = into the frame, z = up)
HW = 8.0          # half width
YF, YB = -16.0, 11.0  # front / back wall
H = 9.0           # ceiling (underside of the coffers)
FLOOR = 0.84      # hall floor, at the top of the three steps
T = 1.0           # wall thickness

# floors: the low entry (where the camera stands), three steps, the hall floor
box('floor_low', -HW, HW, YF, -6.0, -0.4, 0.0)
for i in range(3):
    box(f'step{i}', -HW, HW, -6.0 + i * 0.55, -6.0 + (i + 1) * 0.55 + 0.01, -0.4, (i + 1) * 0.28)
box('floor_hall', -HW, HW, -4.35, YB, -0.4, FLOOR)

# side walls
box('wall_l', -HW - T, -HW, YF, YB + T, -0.4, H + 2.5)
box('wall_r', HW, HW + T, YF, YB + T, -0.4, H + 2.5)
box('wall_front', -HW - T, HW + T, YF - T, YF, -0.4, H + 2.5)

# back wall: a tall dark doorway in the middle, two tall bright light slits either side
DW, DH = 1.4, 5.6           # doorway half width, height above hall floor
SX, SW, SZ0, SZ1 = 2.7, 0.35, FLOOR + 1.2, H - 0.6   # light slits: centre x, half width, bottom, top
def back_wall(y0, y1):
    box('back_a', -HW, -SX - SW, y0, y1, -0.4, H + 2.5)                       # left of the left slit
    box('back_b', -SX - SW, -SX + SW, y0, y1, -0.4, SZ0)                      # under the left slit
    box('back_b2', -SX - SW, -SX + SW, y0, y1, SZ1, H + 2.5)                  # over it
    box('back_c', -SX + SW, -DW, y0, y1, -0.4, H + 2.5)                       # between slit and door
    box('back_d', -DW, DW, y0, y1, FLOOR + DH, H + 2.5)                       # lintel over the door
    box('back_e', DW, SX - SW, y0, y1, -0.4, H + 2.5)
    box('back_f', SX - SW, SX + SW, y0, y1, -0.4, SZ0)
    box('back_f2', SX - SW, SX + SW, y0, y1, SZ1, H + 2.5)
    box('back_g', SX + SW, HW, y0, y1, -0.4, H + 2.5)
back_wall(YB, YB + T)
# beyond the doorway: a dark corridor; beyond the slits: bright water-light
box('beyond_floor', -DW - 0.5, DW + 0.5, YB, YB + 7, -0.4, FLOOR)
box('beyond_l', -DW - 1.5, -DW - 0.5, YB, YB + 7, -0.4, FLOOR + DH + 1)
box('beyond_r', DW + 0.5, DW + 1.5, YB, YB + 7, -0.4, FLOOR + DH + 1)
box('beyond_top', -DW - 1.5, DW + 1.5, YB, YB + 7, FLOOR + DH, FLOOR + DH + 1)
box('beyond_end', -DW - 1.5, DW + 1.5, YB + 7, YB + 8, -0.4, FLOOR + DH + 1)
for sx in (-SX, SX):
    box('slit_sky', sx - SW - 0.3, sx + SW + 0.3, YB + T + 0.6, YB + T + 0.7, SZ0 - 0.5, SZ1 + 0.5, SKY).visible_shadow = False

# the monoliths: two huge pillars in the foreground framing the shot, two pairs down the aisle
PILLARS = [(-4.6, -8.6, 2.8), (4.9, -9.4, 2.8),      # foreground monoliths, cut by the frame edges
           (-5.0, 0.6, 2.2), (5.0, 0.6, 2.2),          # mid, wide apart
           (-5.0, 7.0, 2.2), (5.0, 7.0, 2.2)]          # back
BROKEN = {2: FLOOR + 4.3}                           # the left mid pillar snapped off long ago
for i, (x, y, w) in enumerate(PILLARS):
    base = 0.0 if y < -6 else FLOOR
    box(f'pillar{i}', x - w / 2, x + w / 2, y - w / 2, y + w / 2, base - 0.4, BROKEN.get(i, H + 0.5))
def tilted(name, sx, sy, sz, loc, rot):
    o = box(name, -sx / 2, sx / 2, -sy / 2, sy / 2, -sz / 2, sz / 2)
    o.location = loc; o.rotation_euler = rot; return o
# ...its top half lies across the floor, and the stub of a ceiling rib came down with it
tilted('fallen_drum', 2.0, 2.0, 5.6, (-5.6, -1.4, FLOOR + 2.0), (math.radians(6), math.radians(-58), math.radians(18)))   # leans on the wall
tilted('fallen_slab', 3.2, 1.2, 0.5, (-6.4, 3.6, FLOOR + 0.6), (math.radians(-14), math.radians(22), math.radians(8)))

# galleries: heavy slabs cantilevered off the side walls at mid height, crossing behind the pillars
GZ = 5.4
# left: the gallery collapsed, only its far end still clings to the wall
box('gallery_l', -HW, -3.6, 5.0, YB, GZ - 0.55, GZ)
# right: intact, reached by a stair that climbs along the wall away from us
SY0, RUN, NST = -2.6, 0.45, 16
RISE = (GZ - FLOOR) / NST
for i in range(NST):
    box(f'stair{i}', 6.3, HW, SY0 + i * RUN, SY0 + (i + 1) * RUN, FLOOR - 0.4, FLOOR + (i + 1) * RISE)
box('gallery_r', 3.6, HW, SY0 + NST * RUN, YB, GZ - 0.55, GZ)

# the altar: a stepped plinth with a monolithic block, a bowl on top (the fire comes later)
AY = 2.2
box('plinth0', -2.6, 2.6, AY - 2.6, AY + 2.6, FLOOR - 0.1, FLOOR + 0.3)
box('plinth1', -1.9, 1.9, AY - 1.9, AY + 1.9, FLOOR + 0.3, FLOOR + 0.6)
box('altar', -1.0, 1.0, AY - 0.7, AY + 0.7, FLOOR + 0.6, FLOOR + 2.0)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.7, depth=0.18, location=(0, AY, FLOOR + 2.09))
bowl = bpy.context.active_object; bowl.data.materials.append(CLAY)
box('ember', -0.45, 0.45, AY - 0.45, AY + 0.45, FLOOR + 2.18, FLOOR + 2.21, EMBER)

# coffered ceiling: deep ribs on a 2 m grid; a big open square right over the altar (the hero light),
# and a few broken coffers scattered across the room
G = 3.0; RIB = 0.5; DEPTH = 1.6
xs = [-7.5 + i * G for i in range(6)]
ys = [AY - 1.5 + i * G for i in range(-6, 4)]
OPEN = {(-1, 1), (5, 1), (-4, 7)}                  # hero opening over the altar + two broken coffers
for x in xs:
    box('rib_x', x - RIB / 2, x + RIB / 2, YF, YB, H, H + DEPTH)
box('ceil_l', -HW, -7.5, YF, YB, H, H + DEPTH + 0.4); box('ceil_r', 7.5, HW, YF, YB, H, H + DEPTH + 0.4)
for y in ys:
    if y > YB or y < YF: continue
    box('rib_y', -HW, HW, y - RIB / 2, y + RIB / 2, H, H + DEPTH)
box('ceil_f', -HW, HW, YF, ys[0], H, H + DEPTH + 0.4)
for x in xs[:-1]:
    for y in ys[:-1]:
        if y >= YB: continue
        key = (int(math.floor(x + 0.5)), int(math.floor(y + 0.5)))
        if key in OPEN: continue
        box('coffer', x, x + G, max(y, YF), min(y + G, YB), H + DEPTH, H + DEPTH + 0.4)
box('roof_sky', -HW, HW, YF, YB, H + DEPTH + 3.0, H + DEPTH + 3.1, SKY).visible_shadow = False   # daylight above the openings (lets the sun through)

# ---------------------------------------------------------------- step 2: materials (MAT=A | B; default clay)
# A "temple": pale sandstone blocks, worn sea-stone floor, darker altar
# B "brutalist": one cast-concrete everywhere (Brice's choice), dark floor, black-stone altar
TEX = os.environ.get('TEX', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'tex'))
MAT = os.environ.get('MAT', '')
import numpy as np
def stone(name, tex, size, tint=(1, 1, 1), calm=0.4, bump=0.25):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; L = nt.links
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / size,) * 3
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    def img(f, data):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(TEX, tex, f), check_existing=True)
        if data: n.image.colorspace_settings.name = 'Non-Color'
        n.projection = 'BOX'; n.projection_blend = 0.3; L.new(mp.outputs[0], n.inputs['Vector']); return n
    d = img('Diffuse.jpg', False); ao = img('AO.jpg', True); r = img('Rough.jpg', True); nm = img('nor_gl.jpg', True)
    im = d.image; px = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(px); avg = px.reshape(-1, 4)[::131, :3].mean(0)
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['Factor'].default_value = calm      # calm the photo's contrast
    L.new(d.outputs['Color'], mx.inputs['A']); mx.inputs['B'].default_value = (*avg, 1)
    ml = nt.nodes.new('ShaderNodeMix'); ml.data_type = 'RGBA'; ml.blend_type = 'MULTIPLY'; ml.inputs['Factor'].default_value = 1
    L.new(mx.outputs['Result'], ml.inputs['A']); L.new(ao.outputs['Color'], ml.inputs['B'])
    mt = nt.nodes.new('ShaderNodeMix'); mt.data_type = 'RGBA'; mt.blend_type = 'MULTIPLY'; mt.inputs['Factor'].default_value = 1
    L.new(ml.outputs['Result'], mt.inputs['A']); mt.inputs['B'].default_value = (*tint, 1)
    L.new(mt.outputs['Result'], b.inputs['Base Color'])
    L.new(r.outputs['Color'], b.inputs['Roughness'])
    nmap = nt.nodes.new('ShaderNodeNormalMap'); nmap.inputs['Strength'].default_value = bump
    L.new(nm.outputs['Color'], nmap.inputs['Color']); L.new(nmap.outputs['Normal'], b.inputs['Normal'])
    return m
if MAT:
    if MAT == 'A':
        M = {'wall': stone('wall', 'white_sandstone_blocks_02', 3.2, (0.92, 0.9, 0.85)),
             'pillar': stone('pillar', 'large_sandstone_blocks_01', 3.0, (0.9, 0.88, 0.82)),
             'ceil': stone('ceil', 'old_sandstone_02', 3.5, (0.85, 0.85, 0.8)),
             'floor': stone('floor', 'seaworn_stone_tiles', 3.5, (0.8, 0.8, 0.76), calm=0.35),
             'altar': stone('altar', 'old_sandstone_02', 2.0, (0.55, 0.52, 0.48), calm=0.2)}
    elif MAT == 'C':   # temple stone, but calm: big ashlar blocks, plus orichalcum inlays (below)
        M = {'wall': stone('wall', 'large_sandstone_blocks_01', 6.5, (0.86, 0.85, 0.8), calm=0.5),
             'pillar': stone('pillar', 'large_sandstone_blocks_01', 5.5, (0.82, 0.8, 0.75), calm=0.5),
             'ceil': stone('ceil', 'old_sandstone_02', 4.5, (0.78, 0.77, 0.72), calm=0.5),
             'floor': stone('floor', 'seaworn_stone_tiles', 4.0, (0.6, 0.6, 0.57), calm=0.45),
             'altar': stone('altar', 'rock_wall_10', 2.2, (0.32, 0.31, 0.3), calm=0.25)}
    else:
        M = {'wall': stone('wall', 'concrete_slab_wall', 3.5, (0.85, 0.85, 0.85)),
             'pillar': stone('pillar', 'concrete_slab_wall', 3.0, (0.8, 0.8, 0.8)),
             'ceil': stone('ceil', 'concrete_slab_wall', 3.5, (0.75, 0.75, 0.75)),
             'floor': stone('floor', 'seaworn_stone_tiles', 3.5, (0.42, 0.42, 0.42), calm=0.5),
             'altar': stone('altar', 'rock_wall_10', 2.0, (0.35, 0.34, 0.33), calm=0.2)}
    def pick(n):
        if n.startswith(('floor', 'step', 'beyond_floor')): return M['floor']
        if n.startswith(('pillar', 'fallen', 'stair', 'gallery')): return M['pillar']
        if n.startswith(('rib', 'coffer', 'ceil')): return M['ceil']
        if n.startswith(('plinth', 'altar', 'Cylinder')): return M['altar']
        return M['wall']
    for o in COL.objects:
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] == CLAY:
            o.data.materials[0] = pick(o.name)

# ---------------------------------------------------------------- Atlantis: orichalcum, Plato's rings, Poseidon's trident
if MAT == 'C' or os.environ.get('SYMBOLS'):
    ORI = bpy.data.materials.new('orichalcum'); ORI.use_nodes = True
    ob = ORI.node_tree.nodes['Principled BSDF']; ob.inputs['Base Color'].default_value = (0.86, 0.42, 0.2, 1)
    ob.inputs['Metallic'].default_value = 1.0; ob.inputs['Roughness'].default_value = 0.32
    def annulus(name, cx, cy, z, r, w, n=160):
        me = bpy.data.meshes.new(name); bm = bmesh.new()
        outer = [bm.verts.new((cx + math.cos(a) * r, cy + math.sin(a) * r, z)) for a in (2 * math.pi * i / n for i in range(n))]
        inner = [bm.verts.new((cx + math.cos(a) * (r - w), cy + math.sin(a) * (r - w), z)) for a in (2 * math.pi * i / n for i in range(n))]
        for i in range(n): bm.faces.new((outer[i], outer[(i + 1) % n], inner[(i + 1) % n], inner[i]))
        bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(ORI); return o
    # the city's rings of land and water, inlaid in the floor around the altar (three rings, like Plato's)
    for r in (3.1, 4.3, 5.5):
        annulus('ring', 0, AY, FLOOR + 0.004, r, 0.14)
    # Poseidon's trident above the doorway, between the two light slits
    TZ0, TZ1 = FLOOR + DH + 0.25, H - 0.45
    y0 = YB - 0.04
    # U-shaped head: two outer prongs and a taller centre prong on a short shaft (no cross-bar overhang)
    box('trident_shaft', -0.1, 0.1, y0, YB, TZ0 - 0.1, TZ0 + 0.55, ORI)
    box('trident_bar', -1.05, 1.05, y0, YB, TZ0 + 0.55, TZ0 + 0.78, ORI)
    for px, top in ((-0.95, TZ1 - 0.35), (0.95, TZ1 - 0.35), (0.0, TZ1)):
        box('trident_prong', px - 0.1, px + 0.1, y0, YB, TZ0 + 0.55, top, ORI)
        tip = bpy.data.objects.new('trident_tip', bpy.data.meshes.new('tip')); COL.objects.link(tip)
        bm = bmesh.new(); vs = [bm.verts.new(v) for v in ((px - 0.18, y0, top), (px + 0.18, y0, top), (px, y0, top + 0.35),
                                                        (px - 0.18, YB, top), (px + 0.18, YB, top), (px, YB, top + 0.35))]
        bm.faces.new((vs[0], vs[1], vs[2])); bm.faces.new((vs[3], vs[5], vs[4]))
        for i, j in ((0, 1), (1, 2), (2, 0)): bm.faces.new((vs[i], vs[j], vs[j + 3], vs[i + 3]))
        bm.to_mesh(tip.data); bm.free(); tip.data.materials.append(ORI)
    # an orichalcum band near the top of each standing pillar
    for i, (x, y, w) in enumerate(PILLARS):
        if i in BROKEN: continue
        box('band', x - w / 2 - 0.03, x + w / 2 + 0.03, y - w / 2 - 0.03, y + w / 2 + 0.03, H - 1.4, H - 1.15, ORI)
    # and a band around the altar block
    box('altar_band', -1.03, 1.03, AY - 0.73, AY + 0.73, FLOOR + 1.7, FLOOR + 1.82, ORI)

# ---------------------------------------------------------------- light: just enough to read the shapes
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.35, 0.55, 0.6, 1); bg.inputs['Strength'].default_value = 0.12
sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = 9.0; sd.angle = math.radians(1.0); sd.color = (1.0, 0.97, 0.9)
sun = bpy.data.objects.new('sun', sd); COL.objects.link(sun)
SUN_DIR = Vector((0.05, -0.35, -1)).normalized()
sun.rotation_euler = SUN_DIR.to_track_quat('-Z', 'Y').to_euler()
fire = bpy.data.lights.new('fire', 'POINT'); fire.energy = 35; fire.color = (1.0, 0.5, 0.18); fire.shadow_soft_size = 0.3
fo = bpy.data.objects.new('fire', fire); COL.objects.link(fo); fo.location = (0, AY, FLOOR + 2.6)

# ---------------------------------------------------------------- step 3: lighting (LIGHT=1)
def area(name, loc, aim, energy, col, sx, sy=None, shape='RECTANGLE'):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = col; l.shape = shape
    l.size = sx; l.size_y = sy if sy is not None else sx
    o = bpy.data.objects.new(name, l); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
if os.environ.get('LIGHT'):
    bg.inputs['Color'].default_value = (0.12, 0.4, 0.45, 1); bg.inputs['Strength'].default_value = 0.04
    # the hero: hard warm-white sunlight down through the skylight, scattered by the water into shafts
    sd.energy = float(os.environ.get('SUN', '24')); sd.angle = math.radians(0.7); sd.color = (1.0, 0.95, 0.85)
    fire.energy = 260; fire.color = (1.0, 0.46, 0.14); fire.shadow_soft_size = 0.45
    # a stand-in flame so the fire reads in the still (the game draws its own)
    fm = bpy.data.materials.new('flame'); fm.use_nodes = True; fnt = fm.node_tree; fnt.nodes.remove(fnt.nodes['Principled BSDF'])
    fv = fnt.nodes.new('ShaderNodeVolumePrincipled'); fv.inputs['Density'].default_value = 0.0
    fv.inputs['Emission Color'].default_value = (1.0, 0.45, 0.12, 1); fv.inputs['Emission Strength'].default_value = 6.0
    # soft falloff from the core so it reads as a glow, not a shape
    gr = fnt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
    tc2 = fnt.nodes.new('ShaderNodeTexCoord'); fnt.links.new(tc2.outputs['Object'], gr.inputs['Vector'])
    mm = fnt.nodes.new('ShaderNodeMath'); mm.operation = 'POWER'; mm.inputs[1].default_value = 2.0; fnt.links.new(gr.outputs['Fac'], mm.inputs[0])
    m2 = fnt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; m2.inputs[1].default_value = 14.0; fnt.links.new(mm.outputs[0], m2.inputs[0])
    fnt.links.new(m2.outputs[0], fv.inputs['Emission Strength'])
    fnt.links.new(fv.outputs[0], fnt.nodes['Material Output'].inputs['Volume'])
    for k, (sz, zo) in enumerate(((0.42, 0.35), (0.3, 0.75), (0.18, 1.05))):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, location=(0, AY, FLOOR + 2.2 + zo))
        fl = bpy.context.active_object; fl.name = 'flame'; fl.scale = (sz, sz, sz * 1.5); fl.data.materials.append(fm); fl.visible_shadow = False
    # the ceiling sits in cool shadow so the skylight pops (it was catching the warm strips and read as wood)
    if MAT: M['ceil'].node_tree.nodes['Mix.002'].inputs['B'].default_value = (0.42, 0.48, 0.5, 1)
    # the fallen pillar gets a warm strip along its foot and a cool rim from the slits' side
    area('strip_fallen', (-4.0, -0.6, FLOOR + 0.06), (-4.4, -0.2, FLOOR + 4), 45, (1.0, 0.82, 0.62), 2.4, 0.06)
    area('rim_fallen', (-2.6, 3.5, FLOOR + 3.0), (-5.6, -1.4, FLOOR + 2.0), 60, (0.45, 0.85, 1.0), 1.0, 1.0)
    area('graze_fallen', (-2.8, -5.2, FLOOR + 0.15), (-5.6, -1.4, FLOOR + 2.6), 70, (1.0, 0.8, 0.6), 0.6, 0.6)
    # the slits glow sea-blue and spill that light into the room
    for sx in (-SX, SX):
        area('slit', (sx, YB - 0.2, (SZ0 + SZ1) / 2), (sx, YB - 6, (SZ0 + SZ1) / 2 - 1.5), 140, (0.45, 0.85, 1.0), SW * 2, SZ1 - SZ0)
    # Brice's trick: hidden strip lights at the foot of the monoliths, grazing up their faces
    for i, (x, y, w) in enumerate(PILLARS):
        base = 0.0 if y < -6 else FLOOR
        fy = y - w / 2 - 0.25                                   # the face toward the camera
        area('strip', (x, fy, base + 0.06), (x, fy + 0.35, base + 6), 55 if y > -6 else 35, (1.0, 0.82, 0.62), w * 0.9, 0.06)
    # and along the foot of the back wall, so the trident wall glows from below
    area('strip_back', (0, YB - 0.3, FLOOR + 0.06), (0, YB - 0.05, H), 120, (1.0, 0.82, 0.62), 2 * HW - 1, 0.06)
    # under the gallery slabs
    area('strip_gal', (6.9, 7.5, GZ - 0.6), (6.9, 7.5, 0), 45, (1.0, 0.82, 0.62), 1.6, 5.0)
    # the water itself: a faint teal scattering volume (this is what turns sunlight into god rays)
    wm = bpy.data.materials.new('water'); wm.use_nodes = True; nt = wm.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    pv = nt.nodes.new('ShaderNodeVolumePrincipled'); pv.inputs['Color'].default_value = (0.35, 0.8, 0.75, 1)
    pv.inputs['Density'].default_value = float(os.environ.get('WD', '0.04')); pv.inputs['Anisotropy'].default_value = 0.6
    pv.inputs['Absorption Color'].default_value = (0.4, 0.85, 0.8, 1)
    nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    vol = box('water', -HW, HW, YF, YB, -0.4, H + DEPTH + 2.5, wm)
    vol.visible_shadow = False

# ---------------------------------------------------------------- camera: the game's fixed shot
cams = {'game': ((0.15, -13.0, 1.7), (0.2, 4.0, 4.4), 74), 'wide': ((0.0, -15.2, 4.5), (0.0, 4.0, 3.0), 90)}
cpos, caim, fov = cams.get(VIEW, cams['game'])
cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'HORIZONTAL'; cd.angle = math.radians(fov)
cam = bpy.data.objects.new('cam', cd); COL.objects.link(cam); cam.location = cpos
cam.rotation_euler = (Vector(caim) - Vector(cpos)).to_track_quat('-Z', 'Y').to_euler(); S.camera = cam

S.render.engine = 'CYCLES'
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d_ in p.devices: d_.use = True
    S.cycles.device = 'GPU'
except Exception: pass
S.cycles.samples = SPP; S.cycles.use_denoising = True
S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 4
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
S.render.resolution_x = W; S.render.resolution_y = int(W * 842 / 1500)
S.render.filepath = OUT; S.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
print('WROTE', OUT)
