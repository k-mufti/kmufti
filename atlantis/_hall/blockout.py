# Atlantis: Restore — ROOM I, "the Antechamber". A drowned dungeon hall you pass through:
# in at the steps, out through the great ring door at the back (it unlocks when the room is restored).
# Built Brice's way, one approved step at a time, always judged from the fixed game camera:
#   step 1 blockout (clay) -> step 2 materials (MAT=C) -> step 3 lighting (LIGHT=1) -> step 4 wet floor
# blender -b --factory-startup -P blockout.py -- <out.png> [samples] [width] [view]
# (the earlier shrine-with-altar version is kept in blockout_shrine.py)
import bpy, bmesh, math, sys, os, random
import numpy as np
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/blockout.png'
SPP = int(argv[1]) if len(argv) > 1 else 96
W = int(argv[2]) if len(argv) > 2 else 1600
VIEW = argv[3] if len(argv) > 3 else 'game'
MAT = os.environ.get('MAT', '')
LIGHT = bool(os.environ.get('LIGHT'))
DIRTY = float(os.environ.get('DIRTY', '0'))   # step 5: the buried state the player scrubs away (0..1)
TEX = os.environ.get('TEX', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'tex'))
A = os.path.dirname(TEX)       # the bake reads the stone photos from A/tex
BAKE = bool(os.environ.get('HALL_BAKE'))
# toothbrush step 1: what's under the grime. UNDER=<poly haven texture id> swaps the walls and pillars for that clean,
# pale stone (no moss) so the stills show what a scrubbed wall looks like. UNDER_SIZE = metres per texture tile.
UNDER = os.environ.get('UNDER', '')
UNDER_SIZE = float(os.environ.get('UNDER_SIZE', '4.0'))
UNDER_TINT = tuple(float(x) for x in os.environ.get('UNDER_TINT', '0.9,0.9,0.88').split(','))
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
COL = S.collection

# ---------------------------------------------------------------- materials
def mat(name, col, rough=0.8, emit=None, strength=0.0, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m
CLAY = mat('clay', (0.42, 0.42, 0.41))
SAND = mat('sand', (0.42, 0.42, 0.41)) if not MAT else mat('sand', (0.22, 0.2, 0.15), 0.95)
KELP = mat('kelp', (0.42, 0.42, 0.41)) if not MAT else mat('kelp', (0.1, 0.16, 0.05), 0.45)
if MAT:   # thin leaves: let the light through from behind
    _b = KELP.node_tree.nodes['Principled BSDF']; _b.inputs['Subsurface Weight'].default_value = 0.0
    _tr = KELP.node_tree.nodes.new('ShaderNodeBsdfTranslucent'); _tr.inputs['Color'].default_value = (0.25, 0.4, 0.08, 1)
    _ms = KELP.node_tree.nodes.new('ShaderNodeMixShader'); _ms.inputs['Fac'].default_value = 0.4
    KELP.node_tree.links.new(_b.outputs[0], _ms.inputs[1]); KELP.node_tree.links.new(_tr.outputs[0], _ms.inputs[2])
    KELP.node_tree.links.new(_ms.outputs[0], KELP.node_tree.nodes['Material Output'].inputs['Surface'])
SKY = mat('sky', (0, 0, 0), emit=(0.75, 0.92, 1.0), strength=6.0)
ORI = mat('orichalcum', (0.42, 0.42, 0.41)) if not MAT else mat('orichalcum', (0.86, 0.42, 0.2), 0.32, metal=1.0)
NOLAMPS = os.environ.get('NOLAMPS') == '1'                          # the game lights the lamps itself (live, tunable)
LAMP = mat('lamp', (0, 0, 0), emit=(1.0, 0.62, 0.3), strength=(4.0 if NOLAMPS or not LIGHT else 25.0))

def box(name, x0, x1, y0, y1, z0, z1, m=CLAY):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(m)
    return o
def tilted(name, sx, sy, sz, loc, rot, m=CLAY):
    o = box(name, -sx / 2, sx / 2, -sy / 2, sy / 2, -sz / 2, sz / 2, m); o.location = loc; o.rotation_euler = rot; return o
def disc(name, x, y, z, r, depth, m, axis='Y', verts=96):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=(x, y, z))
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m)
    if axis == 'Y': o.rotation_euler = (math.pi / 2, 0, 0)
    return o
def annulus(name, cx, cy, z, r, w, m, vertical=False, n=160, thick=0.05):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    def P(rr, a): return (cx + math.cos(a) * rr, cy, z + math.sin(a) * rr) if vertical else (cx + math.cos(a) * rr, cy + math.sin(a) * rr, z)
    outer = [bm.verts.new(P(r, 2 * math.pi * i / n)) for i in range(n)]
    inner = [bm.verts.new(P(r - w, 2 * math.pi * i / n)) for i in range(n)]
    for i in range(n): bm.faces.new((outer[i], outer[(i + 1) % n], inner[(i + 1) % n], inner[i]))
    ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    off = Vector((0, thick, 0)) if vertical else Vector((0, 0, -thick))
    bmesh.ops.translate(bm, verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)], vec=off)
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(m); return o

# ---------------------------------------------------------------- step 6: real props (Poly Haven scans, CC0)
def model(asset, height, loc, rz=0.0, rx=0.0, ry=0.0, by_max=False, tint=None):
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
    size = mx - mn; sc = height / (max(size) if by_max else size.z)
    for o in new:
        if o.parent is root: o.location -= Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    root.scale = (sc, sc, sc); root.location = loc; root.rotation_euler = (rx, ry, rz)
    for o in new:
        if o.type != 'MESH': continue
        o.name = asset                                   # so the bake can tell what it is
        if not MAT:
            o.data.materials.clear(); o.data.materials.append(CLAY); continue
        for slot in o.material_slots:
            m = slot.material
            if not m or not tint or m.get('_tinted'): continue
            b = m.node_tree.nodes.get('Principled BSDF')
            if not b: continue
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
            mm = m.node_tree.nodes.new('ShaderNodeMix'); mm.data_type = 'RGBA'; mm.blend_type = 'MULTIPLY'; mm.inputs['Factor'].default_value = 1
            if src: m.node_tree.links.new(src, mm.inputs['A'])
            else: mm.inputs['A'].default_value = b.inputs['Base Color'].default_value
            mm.inputs['B'].default_value = (*tint, 1); m.node_tree.links.new(mm.outputs['Result'], b.inputs['Base Color']); m['_tinted'] = 1
    return root

def kelp_plant(x, y, n, hmax, lean=(0.0, 0.0), z=None):
    """A clump of sea-kelp: long ruffled ribbons that rise, twist and bend with the current."""
    me = bpy.data.meshes.new('kelp'); bm = bmesh.new(); z = (sz(x, y, FLOOR) - 0.05) if z is None else z
    for _ in range(n):
        h = rnd.uniform(0.45, 1.0) * hmax; seg = 18; wmax = rnd.uniform(0.1, 0.2)
        a0 = rnd.random() * math.tau; tw = rnd.uniform(-2.5, 2.5); ph = rnd.random() * math.tau
        bx, by = x + rnd.uniform(-0.35, 0.35), y + rnd.uniform(-0.35, 0.35)
        ldx, ldy = lean[0] + rnd.uniform(-0.5, 0.5), lean[1] + rnd.uniform(-0.5, 0.5)
        rows = []
        for i in range(seg + 1):
            t = i / seg
            c = Vector((bx + ldx * t * t + 0.12 * math.sin(t * 5 + ph), by + ldy * t * t + 0.12 * math.cos(t * 4 + ph), z + h * t))
            w = wmax * (0.25 + 0.75 * math.sin(math.pi * min(t * 1.15, 1.0)) ** 0.6) * (1 + 0.18 * math.sin(t * 37 + ph))
            a = a0 + tw * t; dv = Vector((math.cos(a), math.sin(a), 0)) * w / 2
            mid = c + Vector((-math.sin(a), math.cos(a), 0)) * 0.03 * math.sin(t * 23 + ph)   # the ruffled midrib
            rows.append((bm.verts.new(c - dv), bm.verts.new(mid), bm.verts.new(c + dv)))
        for i in range(seg):
            for k in range(2): bm.faces.new((rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('kelp', me); COL.objects.link(o); me.materials.append(KELP)
    for p_ in me.polygons: p_.use_smooth = True
    return o

# ---------------------------------------------------------------- the hall (y = into the frame, z = up)
HW = 6.5            # half width (the walls' inner face)
YF, YB = -16.0, 12.0
H = 8.0             # ceiling (underside of the coffers)
FLOOR = 0.84        # hall floor, at the top of the entry steps
T = 1.0

box('floor_low', -HW - 2, HW + 2, YF, -6.0, -0.4, 0.0)
for i in range(3):
    box(f'step{i}', -HW, HW, -6.0 + i * 0.55, -6.0 + (i + 1) * 0.55 + 0.01, -0.4, (i + 1) * 0.28)
box('floor_hall', -HW - 3, HW + 3, -4.35, YB, -0.4, FLOOR)
box('wall_front', -HW - 3, HW + 3, YF - T, YF, -0.4, H + 2.5)

# side walls with three deep alcoves each; a guardian statue and an ancient lamp in every alcove
AD, AW, AH = 1.6, 2.4, 4.4          # alcove depth, width, height
ALCOVES = [-0.6, 4.4, 9.2]          # alcove centres along y
LAMPS = []
for s in (-1, 1):
    x0, x1 = sorted((s * HW, s * (HW + T)))
    edges = [YF] + sum([[c - AW / 2, c + AW / 2] for c in ALCOVES], []) + [YB + T]
    for k in range(0, len(edges), 2):                                   # solid wall between alcoves
        box('wall', x0, x1, edges[k], edges[k + 1], -0.4, H + 2.5)
    for c in ALCOVES:
        box('wall', x0, x1, c - AW / 2, c + AW / 2, FLOOR + AH, H + 2.5)                        # lintel
        box('wall', *sorted((s * (HW + AD), s * (HW + AD + T))), c - AW / 2, c + AW / 2, -0.4, FLOOR + AH + 0.5)  # alcove back
        box('wall', *sorted((s * (HW + T), s * (HW + AD + T))), c - AW / 2, c + AW / 2, FLOOR + AH, FLOOR + AH + 0.5)  # alcove roof (behind the lintel, not overlapping it)
        sx = s * (HW + AD * 0.5)
        box('plinth', sx - 0.55, sx + 0.55, c - 0.55, c + 0.55, FLOOR - 0.1, FLOOR + 0.45)
        model('gothic_statue', 2.95, (sx + s * 0.1, c, FLOOR + 0.45), rz=-s * (math.pi / 2 - 0.35), tint=(0.3, 0.33, 0.29))   # the guardian, turned a little toward you
        lx = s * (HW - 0.2)
        LAMPS.append(((lx, c - AW / 2 - 0.35, FLOOR + 3.0), (1.0, 0.62, 0.3)))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(lx, c - AW / 2 - 0.35, FLOOR + 3.0))   # the flame
        bpy.context.active_object.name = 'lamp'; bpy.context.active_object.data.materials.append(LAMP)
        model('brass_diya_lantern', 0.95, (lx, c - AW / 2 - 0.35, FLOOR + 2.72), rz=rnd.random() * 3)   # the lantern around it
        box('bracket', *sorted((s * HW, lx)), c - AW / 2 - 0.41, c - AW / 2 - 0.29, FLOOR + 2.78, FLOOR + 2.84, ORI)
# walls past the alcove depth, closing the alcove sides
for s in (-1, 1):
    for c in ALCOVES:
        for e in (c - AW / 2 - T, c + AW / 2):
            # starts behind the wall between the alcoves (it used to overlap it: the shared front face rendered pure black)
            box('wall', *sorted((s * (HW + T), s * (HW + AD + T))), e, e + T, -0.4, H + 2.5)

# the back wall: the great ring door to the next room, flanked by two tall slits of sea-light
DR, DZ = 2.7, FLOOR + 2.85            # door radius, centre height
SX, SW, SZ0, SZ1 = 4.4, 0.32, FLOOR + 0.8, H - 0.4
def back_wall(y0, y1):
    box('back', -HW - 3, -SX - SW, y0, y1, -0.4, H + 2.5)
    box('back', -SX - SW, -SX + SW, y0, y1, -0.4, SZ0); box('back', -SX - SW, -SX + SW, y0, y1, SZ1, H + 2.5)
    box('back', -SX + SW, SX - SW, y0, y1, -0.4, H + 2.5)
    box('back', SX - SW, SX + SW, y0, y1, -0.4, SZ0); box('back', SX - SW, SX + SW, y0, y1, SZ1, H + 2.5)
    box('back', SX + SW, HW + 3, y0, y1, -0.4, H + 2.5)
back_wall(YB, YB + T)
for sx in (-SX, SX):
    box('slit_sky', sx - SW - 0.3, sx + SW + 0.3, YB + T + 0.6, YB + T + 0.7, SZ0 - 0.5, SZ1 + 0.5, SKY).visible_shadow = False
# a square stone frame stepped out of the wall, the round door set in it
box('door_frame', -DR - 0.7, DR + 0.7, YB - 0.35, YB, FLOOR - 0.05, DZ + DR + 0.7)
disc('door', 0, YB - 0.45, DZ, DR, 0.3, CLAY)
for r, w in ((DR - 0.05, 0.18), (DR * 0.68, 0.14), (DR * 0.36, 0.12)):      # Plato's three rings
    annulus('door_ring', 0, YB - 0.66, DZ, r, w, ORI, vertical=True)
disc('door_hub', 0, YB - 0.64, DZ, 0.3, 0.06, ORI)
# Poseidon's trident relief over the door
yt = YB - 0.42; tz = DZ + DR + 0.1
box('trident', -0.09, 0.09, yt, yt + 0.06, tz - 0.25, tz + 0.55, ORI)
box('trident', -1.05, 1.05, yt, yt + 0.06, tz + 0.5, tz + 0.68, ORI)
for px in (-0.98, 0.0, 0.98):
    box('trident', px - 0.09, px + 0.09, yt, yt + 0.06, tz + 0.5, tz + (1.7 if px == 0 else 1.45), ORI)

# pillars: two huge monoliths framing the shot, then a pair between the alcoves (the left one broken)
PILLARS = [(-4.4, -8.8, 2.6), (4.7, -9.6, 2.6), (-3.4, 2.0, 1.5), (3.4, 2.0, 1.5), (-3.4, 6.8, 1.5), (3.4, 6.8, 1.5)]
BROKEN = {2: FLOOR + 2.4}
for i, (x, y, w) in enumerate(PILLARS):
    base = 0.0 if y < -6 else FLOOR
    box(f'pillar{i}', x - w / 2, x + w / 2, y - w / 2, y + w / 2, base - 0.4, BROKEN.get(i, H + 0.5))
    if i not in BROKEN:
        box('band', x - w / 2 - 0.03, x + w / 2 + 0.03, y - w / 2 - 0.03, y + w / 2 + 0.03, H - 1.2, H - 0.98, ORI)
    box('band', x - w / 2 - 0.03, x + w / 2 + 0.03, y - w / 2 - 0.03, y + w / 2 + 0.03, base + 0.6, base + 0.72, ORI)
tilted('rubble', 1.4, 1.2, 0.5, (-3.3, 2.1, FLOOR + 2.55), (0.25, -0.2, 0.4))             # a cracked chunk still sitting on the stump
for k in range(12):                                                                       # rubble around it (scanned stones)
    model(('rock_07', 'stone_01')[k % 2], rnd.uniform(0.5, 1.1), (rnd.uniform(-4.8, -0.2), rnd.uniform(-2.6, 3.6), FLOOR - 0.04),
          rz=rnd.random() * 6, by_max=True, tint=(0.5, 0.55, 0.6))

# coffered ceiling, 2.6 m grid — and it's coming down (step 10): four coffers gone, two cracked in half and
# hanging, one beam snapped with its end dangling, and a lot of the rest sagging out of line
G = 2.6; RIB = 0.45; DEPTH = 1.3
xs = [-HW + i * G for i in range(6)]
ys = [YF + i * G for i in range(12)]
OPEN = {(2, 7), (1, 6), (3, 9), (4, 5)}
HOLE = float(os.environ.get('HOLE', '2.6'))                        # roof hole size; 2.6 = the whole coffer is gone
HINGED = {(3, 4): math.radians(34), (0, 8): math.radians(42)}     # cracked in two, both halves swung down
SNAP_IY, SNAP_X = 8, (-0.9, 0.8)                                    # the beam that broke
for x in xs:
    box('rib_x', x - RIB / 2, x + RIB / 2, YF, YB, H, H + DEPTH)
for iy, y in enumerate(ys):
    if iy != SNAP_IY:
        box('rib_y', -HW, HW, y - RIB / 2, y + RIB / 2, H, H + DEPTH); continue
    box('rib_y', -HW, SNAP_X[0], y - RIB / 2, y + RIB / 2, H, H + DEPTH)
    box('rib_y', SNAP_X[1], HW, y - RIB / 2, y + RIB / 2, H, H + DEPTH)
    L_, a_ = 1.8, math.radians(48)                                   # its broken end hangs off the left stub
    tilted('rib_y', L_, RIB, DEPTH * 0.85, (SNAP_X[0] + math.cos(a_) * L_ / 2 - 0.1, y, H + DEPTH * 0.55 - math.sin(a_) * L_ / 2), (0.05, a_, 0.04))
for ix, x in enumerate(xs[:-1]):
    for iy, y in enumerate(ys):
        if y >= YB: continue
        if (ix, iy) in OPEN:
            if HOLE < G - 0.05:                                      # a smaller break punched through the coffer
                hh = HOLE / 2; cx_, cy_ = x + G / 2, y + G / 2; zc0, zc1 = H + DEPTH, H + DEPTH + 0.4
                box('ceil_coffer', x, cx_ - hh, y, y + G, zc0, zc1); box('ceil_coffer', cx_ + hh, x + G, y, y + G, zc0, zc1)
                box('ceil_coffer', cx_ - hh, cx_ + hh, y, cy_ - hh, zc0, zc1); box('ceil_coffer', cx_ - hh, cx_ + hh, cy_ + hh, y + G, zc0, zc1)
            continue
        y1 = min(y + G, YB); cx_, cy_ = x + G / 2, (y + y1) / 2
        if (ix, iy) in HINGED:
            a_ = HINGED[(ix, iy)]; hl = G / 2 - 0.06
            for sg in (-1, 1):                                       # each half hinged on its own beam, free end down
                hx = cx_ + sg * G / 2
                tilted('ceil_coffer', hl, G - 0.12, 0.34, (hx - sg * math.cos(a_) * hl / 2, cy_, H + DEPTH + 0.17 - math.sin(a_) * hl / 2),
                       (rnd.uniform(-0.06, 0.06), -sg * a_ * rnd.uniform(0.75, 1.0), 0))
            continue
        if rnd.random() < 0.3:                                       # sagging out of line
            tilted('ceil_coffer', G, y1 - y, 0.4, (cx_, cy_, H + DEPTH + 0.2 - rnd.uniform(0.08, 0.4)), (rnd.uniform(-0.09, 0.09), rnd.uniform(-0.09, 0.09), rnd.uniform(-0.04, 0.04)))
        else:
            box('ceil_coffer', x, x + G, y, y1, H + DEPTH, H + DEPTH + 0.4)
for s in (-1, 1):
    box('ceil_side', *sorted((s * HW, s * (HW + AD + T + 1))), YF, YB + T, H, H + DEPTH + 0.4)
box('roof_sky', -HW, HW, YF, YB, H + DEPTH + 3.0, H + DEPTH + 3.1, SKY).visible_shadow = False
OPEN_C = [(xs[ix] + G / 2, ys[iy] + G / 2) for ix, iy in OPEN]

# the sea got in: sand drifted against the walls and around the pillar feet, kelp, a spill of amphorae
def drift(x, y, rx, ry, h, z=FLOOR):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.0, location=(x, y, z))
    o = bpy.context.active_object; o.name = 'sand'; o.scale = (rx, ry, h); o.data.materials.append(SAND)
    bpy.ops.object.shade_smooth(); return o
# step 9, sand: one sculpted sand field over the whole floor (not pillows). Banked up against the walls and into
# the alcoves, heaped in cones under the holes where it poured in from above, piled behind the pillars,
# thin wind-ripple patches across the open floor; where it thins out it simply sinks under the paving.
from mathutils import noise as _nz
def sand_h(x, y):
    n1 = _nz.noise(Vector((x * 0.35, y * 0.35, 1.7))); n2 = _nz.noise(Vector((x * 1.1, y * 1.1, 4.2)))
    ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(min(1.0, max(0.0, (v - a) / (b - a))))
    dw = HW - abs(x)                                                            # distance from the side wall (negative = in an alcove)
    h = 0.62 * ss(1.9, -0.2, dw) * (0.65 + 0.5 * n1)
    if dw < 0: h = max(h, 0.3 + 0.12 * n2)                                       # the alcove floors are sanded in
    h += 0.55 * ss(2.4, 0.0, YB - y) * (0.5 + 0.5 * ss(1.0, 3.2, abs(x))) * (0.7 + 0.4 * n1)   # banked against the back wall, less at the door
    for cx, cy in OPEN_C:                                                        # cones under the holes
        d = math.hypot(x - cx, y - cy); h += 0.75 * math.exp(-(d / 1.15) ** 2) * (0.8 + 0.3 * n2)
    for i, (px, py, w) in enumerate(PILLARS):
        if py < -6: continue
        d = max(abs(x - px) - w / 2, abs(y - py) - w / 2, 0.0)
        h += 0.38 * math.exp(-(d / 0.55) ** 2) * (1.0 if y > py else 0.45)        # piled on the lee side
    h += 0.09 * max(0.0, n1 - 0.05) + 0.05 * max(0.0, n2 - 0.25)                 # thin patches across the open floor
    if h > 0.04: h += 0.012 * math.sin((x * 0.35 + y) * 8.5 + 3 * n2)            # wind ripples
    return h - 0.035
def sand_field(x0, x1, y0, y1, step=0.09):
    nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1
    me = bpy.data.meshes.new('sand'); bm = bmesh.new()
    V = [[bm.verts.new((x0 + i * step, y0 + j * step, FLOOR + sand_h(x0 + i * step, y0 + j * step))) for i in range(nx)] for j in range(ny)]
    for j in range(ny - 1):
        for i in range(nx - 1):
            if max(V[j][i].co.z, V[j][i + 1].co.z, V[j + 1][i].co.z, V[j + 1][i + 1].co.z) < FLOOR - 0.005: continue   # under the paving: drop it
            bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(me); bm.free()
    for p_ in me.polygons: p_.use_smooth = True
    o = bpy.data.objects.new('sand', me); COL.objects.link(o); me.materials.append(SAND); return o
sand_field(-HW - AD, HW + AD, -4.3, YB - 0.02)
def sz(x, y, z):   # sit on the sand where there is any
    return z + max(0.0, sand_h(x, y)) if abs(z - FLOOR) < 1e-3 else z
# what came down: broken coffer slabs under every hole, and the missing piece of the snapped beam, half sunk in the sand
for cx_, cy_ in OPEN_C:
    for k in range(rnd.randint(2, 3)):
        w_, d_ = rnd.uniform(0.8, 1.6), rnd.uniform(0.7, 1.3); px_, py_ = cx_ + rnd.uniform(-1.3, 1.3), cy_ + rnd.uniform(-1.6, 0.8)
        tilted('ceil_chunk', w_, d_, 0.34, (px_, py_, sz(px_, py_, FLOOR) - 0.06), (rnd.uniform(-0.45, 0.45), rnd.uniform(-0.45, 0.45), rnd.random() * 3))
yb_ = ys[SNAP_IY]
tilted('ceil_chunk', 1.5, RIB, DEPTH * 0.8, (0.5, yb_ + 0.9, sz(0.5, yb_ + 0.9, FLOOR) + 0.25), (0.25, 0.12, 0.9))

kelp_plant(4.1, 1.0, 11, 3.4, lean=(-0.5, 0.3)); kelp_plant(-5.6, 10.6, 9, 3.0, lean=(0.6, -0.2)); kelp_plant(5.7, -3.2, 8, 2.6, lean=(-0.4, 0.2))
kelp_plant(-5.9, -3.4, 7, 2.2, lean=(0.4, 0.3)); kelp_plant(2.4, 10.8, 6, 2.0, lean=(0.0, -0.4)); kelp_plant(-3.6, 7.4, 5, 1.6)
# a spill of amphorae: some standing, some tipped over and half in the sand
for k, (dx, dy, tip) in enumerate(((4.0, -1.4, 0), (4.6, -2.1, 0), (3.5, -2.3, 1.5), (4.9, -1.0, 1.4), (3.9, -0.6, 0), (5.2, -2.6, 0))):
    model(('ceramic_vase_01', 'ceramic_vase_04')[k % 2], rnd.uniform(0.6, 0.85), (dx, dy, FLOOR - 0.02 + (0.18 if tip else 0)),
          rz=rnd.random() * 6, rx=tip, tint=(0.62, 0.36, 0.22))
# Poseidon's bulls guarding the door
for s in (-1, 1):
    box('pedestal', s * 3.75 - 0.32, s * 3.75 + 0.32, YB - 0.9, YB - 0.26, FLOOR - 0.05, FLOOR + 1.5)
    model('bull_head', 0.95, (s * 3.75, YB - 0.58, FLOOR + 1.5), rz=s * 0.25)
# ---------------------------------------------------------------- step 8: real growth, with depth (not paint)
# A lost city the sea took back: leafy vines spilling off every ledge and down through the broken ceiling,
# moss beards hanging off the lintels and ribs, fuzzy moss tufts on everything flat, seagrass and giant kelp.
VEG = float(os.environ.get('VEG', '1'))
LEAF = bpy.data.materials.new('leaf'); LEAF.use_nodes = True; _nt = LEAF.node_tree
_lb = _nt.nodes['Principled BSDF']; _lb.inputs['Roughness'].default_value = 0.42; _lb.inputs['Specular IOR Level'].default_value = 0.45
_at = _nt.nodes.new('ShaderNodeAttribute'); _at.attribute_name = 'lcol'; _nt.links.new(_at.outputs['Color'], _lb.inputs['Base Color'])
_tr = _nt.nodes.new('ShaderNodeBsdfTranslucent'); _nt.links.new(_at.outputs['Color'], _tr.inputs['Color'])
_mx = _nt.nodes.new('ShaderNodeMixShader'); _mx.inputs['Fac'].default_value = 0.35
_nt.links.new(_lb.outputs[0], _mx.inputs[1]); _nt.links.new(_tr.outputs[0], _mx.inputs[2]); _nt.links.new(_mx.outputs[0], _nt.nodes['Material Output'].inputs['Surface'])
gm = bpy.data.meshes.new('plants'); gb = bmesh.new(); LCOL = gb.loops.layers.color.new('lcol')
Z = Vector((0, 0, 1))
GREENS = [(0.07, 0.17, 0.03), (0.1, 0.22, 0.035), (0.05, 0.13, 0.025), (0.12, 0.2, 0.04), (0.08, 0.16, 0.045), (0.15, 0.18, 0.05)]
def quad(a, b_, c, d, col):
    f = gb.faces.new([gb.verts.new(v) for v in (a, b_, c, d)])
    for l in f.loops: l[LCOL] = (*col, 1)
def shade(col, k): return tuple(min(1.0, c * k) for c in col)
def leaf(p, d, ln, w, col):
    sd = d.cross(Z)
    if sd.length < 1e-3: sd = Vector((1, 0, 0))
    sd.normalize(); up = sd.cross(d).normalized()
    dr = Vector((0, 0, -0.5 * ln)); tw = rnd.uniform(-0.4, 0.4)
    pts = [p, p + d * ln * 0.3 + dr * 0.1, p + d * ln * 0.6 + dr * 0.4, p + d * ln * 0.85 + dr * 0.8, p + d * ln + dr * 1.1]
    ws = [0.1, 0.85, 1.0, 0.55, 0.0]
    rows = []
    for i, (q, k) in enumerate(zip(pts, ws)):
        s2 = (sd + up * tw * i / 4).normalized()
        rows.append((q - s2 * w * k, q + up * w * 0.4 * k, q + s2 * w * k))      # folded along the midrib
    for i in range(4):
        for j in range(2):
            quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], shade(col, 0.8 + 0.25 * i / 3))
    return pts
# every vine's stem written down as it's made, so the game knows exactly where each vine runs
# (saved as vines.json by vines_json(); the scissors use it to snip them)
VINES = []
def vines_json():   # three.js coordinates (y up) in whole millimetres: 'o' = the way the vine's wall faces, 's' = its stem, top down
    mm = lambda v: [round(v[0] * 1000), round(v[2] * 1000), round(-v[1] * 1000)]
    return {'vines': [{'o': [round(v['out'].x, 3), round(-v['out'].y, 3)], 's': [c for q in v['stem'] for c in mm(q)]} for v in VINES]}
def vine(top, length, out, leafy=1.0, big=1.0, hug=True):
    col0 = GREENS[rnd.randrange(len(GREENS))]; kk = rnd.uniform(1.3, 2.3)
    if rnd.random() < 0.12: col0 = (0.17, 0.14, 0.05)                                      # some leaves dying off
    seg = 0.09; n = max(3, int(length / seg)); p = Vector(top) + out * 0.05; ph = rnd.random() * 6.28
    peel = rnd.uniform(0.3, 1.0) if hug else 0.0; sd = out.cross(Z)
    if sd.length < 1e-3: sd = Vector((1, 0, 0))
    sd.normalize()
    vi = len(VINES); VINES.append({'out': out.copy(), 'stem': [p.copy()]})
    for i in range(n):
        t = i / n
        q = p + sd * math.sin(t * 6 + ph) * 0.02 + Vector((0, 0, -seg)) + (out * 0.02 if t > peel else Vector())
        quad(p - sd * 0.008, p + sd * 0.008, q + sd * 0.008, q - sd * 0.008, shade(col0, 0.5))
        if rnd.random() < 0.85 * leafy:
            for sgn in (-1, 1):
                d = (out * 0.85 + sd * sgn * rnd.uniform(0.2, 0.9) + Z * rnd.uniform(-0.3, 0.45)).normalized()
                ln = rnd.uniform(0.17, 0.36) * (0.7 + 0.5 * (1 - t)) * big
                leaf(p, d, ln, ln * rnd.uniform(0.25, 0.36), shade(col0, kk * rnd.uniform(0.75, 1.25)))
        p = q
        VINES[vi]['stem'].append(p.copy())
def strand(top, length, w=0.02, col=(0.06, 0.09, 0.03)):
    """moss beards: thin dark strands hanging off ledges"""
    a = rnd.random() * 6.28; sd = Vector((math.cos(a), math.sin(a), 0)); p = Vector(top); n = 7; ph = rnd.random() * 6
    for i in range(n):
        t = (i + 1) / n; ww = w * (1 - t * 0.8)
        q = Vector(top) + Vector((math.sin(t * 4 + ph) * 0.04, math.cos(t * 3 + ph) * 0.04, -length * t))
        quad(p - sd * ww, p + sd * ww, q + sd * ww * 0.8, q - sd * ww * 0.8, shade(col, 0.7 + 0.6 * t)); p = q
def fuzz(cx, cy, cz, rx, ry, n, hmax=0.1):
    """moss tufts: a carpet of short blades on anything flat"""
    for _ in range(n):
        a, r = rnd.random() * 6.28, math.sqrt(rnd.random())
        b0 = Vector((cx + math.cos(a) * r * rx, cy + math.sin(a) * r * ry, 0)); b0.z = sz(b0.x, b0.y, cz) - 0.01; h = hmax * rnd.uniform(0.3, 1.0) * (1.1 - 0.5 * r)
        lean = Vector((rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), 0)) * h; ang = rnd.random() * 3.14
        sd = Vector((math.cos(ang), math.sin(ang), 0)) * rnd.uniform(0.006, 0.014)
        c = GREENS[rnd.randrange(len(GREENS))]; m_ = b0 + Z * h * 0.55 + lean * 0.3; t_ = b0 + Z * h + lean
        quad(b0 - sd, b0 + sd, m_ + sd * 0.7, m_ - sd * 0.7, shade(c, 0.45)); quad(m_ - sd * 0.7, m_ + sd * 0.7, t_ + sd * 0.1, t_ - sd * 0.1, shade(c, 1.5))
def grass(cx, cy, cz, count, hmax, spread=0.4):
    for _ in range(count):
        a, d = rnd.random() * 6.28, math.sqrt(rnd.random()) * spread
        b0 = Vector((cx + math.cos(a) * d, cy + math.sin(a) * d, 0)); b0.z = sz(b0.x, b0.y, cz) - 0.02; h = rnd.uniform(0.3, 1.0) * hmax
        lean = Vector((rnd.uniform(-0.35, 0.35), rnd.uniform(-0.35, 0.35), 0)); w = rnd.uniform(0.015, 0.035)
        col = GREENS[rnd.randrange(len(GREENS))]; ang = rnd.random() * 3.14; sd = Vector((math.cos(ang), math.sin(ang), 0)); prev = None
        for i in range(8):
            t = i / 7; p_ = b0 + Z * t * h + lean * t * t * h; ww = w * (1 - t * 0.9); pair = (p_ - sd * ww, p_ + sd * ww)
            if prev: quad(prev[0], prev[1], pair[1], pair[0], shade(col, 0.5 + 0.9 * t))
            prev = pair
def giant_kelp(x, y, h, lean=(0.0, 0.0)):
    """a tall kelp stalk rising toward the light, blades all the way up"""
    col = (0.2, 0.17, 0.05); ph = rnd.random() * 6; base = Vector((x, y, sz(x, y, FLOOR) - 0.05)); prev = None; n = int(h / 0.12)
    def at(t): return base + Vector((lean[0] * t * t + math.sin(t * 5 + ph) * 0.2, lean[1] * t * t + math.cos(t * 4 + ph) * 0.2, h * t))
    for i in range(n + 1):
        t = i / n; p_ = at(t); sd = Vector((0.015, 0, 0)); pair = (p_ - sd, p_ + sd)
        if prev: quad(prev[0], prev[1], pair[1], pair[0], shade(col, 0.6))
        prev = pair
        if i % 2 == 0 and t > 0.08:
            a = rnd.random() * 6.28; d = (Vector((math.cos(a), math.sin(a), 0)) + Z * rnd.uniform(0.3, 1.0)).normalized()
            L_ = rnd.uniform(0.5, 1.0) * (1.1 - 0.4 * t); wd = rnd.uniform(0.06, 0.12); s2 = d.cross(Z).normalized(); r0 = None
            for k in range(7):
                u = k / 6; q = p_ + d * L_ * u + Vector((0, 0, -0.15 * u * u)) + s2 * math.sin(u * 9 + a) * 0.03
                ww = wd * math.sin(math.pi * min(u * 1.1 + 0.05, 1)) ** 0.6; row = (q - s2 * ww, q + s2 * ww)
                if r0: quad(r0[0], r0[1], row[1], row[0], shade(col, rnd.uniform(1.0, 1.6)))
                r0 = row
if VEG:
    TOPZ = H - 0.08
    in_alcove = lambda y: any(abs(y - c) < AW / 2 for c in ALCOVES)
    for s_ in (-1, 1):                                   # side walls: curtains from the ceiling, and over every alcove
        out = Vector((-s_, 0, 0)); y = -9.0
        while y < YB - 0.3:
            y += rnd.uniform(0.2, 0.55)
            if in_alcove(y):
                vine((s_ * HW, y, FLOOR + AH - 0.02), rnd.uniform(0.3, 2.4), out, hug=False)
                if rnd.random() < 0.5: vine((s_ * HW, y, TOPZ), rnd.uniform(0.5, H - FLOOR - AH - 0.3), out)
            else:
                vine((s_ * HW, y, TOPZ), rnd.uniform(1.2, 5.8) * (0.6 if y > 9 else 1.0), out)
        for c in ALCOVES:                                # moss beards off the alcove lintel
            for _ in range(14): strand((s_ * (HW + rnd.uniform(0.05, AD)), c + rnd.uniform(-AW / 2, AW / 2), FLOOR + AH), rnd.uniform(0.15, 0.7))
            fuzz(s_ * (HW + AD * 0.5), c, FLOOR + 0.45, 0.5, 0.5, 260, 0.08)                # the guardian's plinth
            fuzz(s_ * (HW + AD * 0.5), c, FLOOR, AD * 0.5, AW * 0.5, 320, 0.09)             # the alcove floor
        y = -4.0
        while y < YB:                                    # moss creeping out from the wall foot
            y += 0.5; fuzz(s_ * (HW - 0.15), y, FLOOR, 0.3, 0.5, 70, 0.1)
    for i, (x, y, w) in enumerate(PILLARS):             # pillars: vines down the faces you see, fuzz around the foot
        base = 0.0 if y < -6 else FLOOR; top = BROKEN.get(i, TOPZ); big = 1.35 if y < -6 else 1.0
        faces = [(Vector((-math.copysign(1, x), 0, 0)), x - math.copysign(w / 2, x), None), (Vector((0, -1, 0)), None, y - w / 2)]
        for out, fx_, fy_ in faces:
            for _ in range(int(w * (5 if y < -6 else 4))):
                px = fx_ if fx_ is not None else x + rnd.uniform(-w / 2, w / 2)
                py = fy_ if fy_ is not None else y + rnd.uniform(-w / 2, w / 2)
                vine((px, py, top - rnd.uniform(0, 0.3)), rnd.uniform(1.0, min(5.5, top - base - 0.3)), out, big=big)
        for k in range(8): fuzz(x + rnd.uniform(-w / 2, w / 2) * 1.1, y + rnd.uniform(-w / 2, w / 2) * 1.1, base, 0.35, 0.35, 70, 0.1)
        grass(x - math.copysign(w / 2 + 0.2, x), y - w / 2 - 0.2, base, 14, 0.9)
    fuzz(-3.3, 2.1, FLOOR + 2.85, 0.6, 0.5, 300, 0.1)       # the top of the broken pillar
    for cx, cy in OPEN_C:                                # vines hanging down through the broken coffers, into the sun
        for _ in range(16):
            e = rnd.randrange(4); u = rnd.uniform(-G / 2, G / 2)
            px, py = (cx + u, cy + (G / 2 if e == 0 else -G / 2)) if e < 2 else (cx + (G / 2 if e == 2 else -G / 2), cy + u)
            vine((px, py, H + DEPTH - 0.1), rnd.uniform(1.0, 4.8), Vector((cx - px, cy - py, 0)).normalized(), hug=False)
    for k in range(90):                                  # vines off the beams, all over the ceiling
        if rnd.random() < 0.5: px_, py_ = xs[rnd.randrange(len(xs))] + rnd.uniform(-RIB / 2, RIB / 2), rnd.uniform(-10, YB)
        else: px_, py_ = rnd.uniform(-HW, HW), ys[rnd.randrange(2, len(ys) - 1)] + rnd.uniform(-RIB / 2, RIB / 2)
        a_ = rnd.random() * 6.28; vine((px_, py_, H - 0.02), rnd.uniform(0.3, 2.4), Vector((math.cos(a_), math.sin(a_), 0)), hug=False, leafy=0.8)
    for cx_, cy_ in OPEN_C + [(xs[ix] + G / 2, ys[iy] + G / 2) for ix, iy in HINGED]:   # roots pushing through the broken edges
        for _ in range(12):
            e = rnd.randrange(4); u = rnd.uniform(-G / 2, G / 2)
            px_, py_ = (cx_ + u, cy_ + (G / 2 if e == 0 else -G / 2)) if e < 2 else (cx_ + (G / 2 if e == 2 else -G / 2), cy_ + u)
            strand((px_, py_, H + DEPTH * 0.5), rnd.uniform(0.6, 2.2), w=rnd.uniform(0.025, 0.05), col=(0.1, 0.075, 0.04))
    for k in range(70):                                  # moss beards off the ceiling ribs
        if rnd.random() < 0.5: strand((xs[rnd.randrange(len(xs))] + rnd.uniform(-RIB / 2, RIB / 2), rnd.uniform(-8, YB), H), rnd.uniform(0.2, 1.1))
        else: strand((rnd.uniform(-HW, HW), ys[rnd.randrange(3, len(ys) - 1)] + rnd.uniform(-RIB / 2, RIB / 2), H), rnd.uniform(0.2, 1.1))
    x = -HW                                              # the back wall: curtains either side of the door, over the sea-slits
    while x < HW:
        x += rnd.uniform(0.25, 0.6)
        if abs(x) < DR + 0.5: continue
        vine((x, YB - 0.05, TOPZ), rnd.uniform(1.0, 5.5), Vector((0, -1, 0)))
    for k in range(6): vine((rnd.choice((-1, 1)) * rnd.uniform(1.2, DR + 0.6), YB - 0.4, DZ + DR + 0.68), rnd.uniform(0.3, 1.2), Vector((0, -1, 0)))   # over the frame, clear of the trident   # over the door frame
    fuzz(0, YB - 0.2, DZ + DR + 0.7, DR + 0.6, 0.12, 300, 0.08)
    for gx, gy in ((-5.4, 10.9), (5.5, 10.6), (-1.6, 9.6), (5.7, 3.3), (-5.8, -1.9), (3.6, 9.2)):
        giant_kelp(gx, gy, rnd.uniform(4.5, 7.0), lean=(rnd.uniform(-0.6, 0.6), rnd.uniform(-0.8, 0.2)))
    for c_ in [(-2.4, 1.0), (2.4, 2.6), (1.8, 6.6), (-1.6, 6.8), (5.8, 1.2), (-5.9, 3.4), (0.9, -2.8), (-4.6, 8.4), (4.8, 8.0), (-0.8, 10.6)]:
        grass(c_[0], c_[1], FLOOR, 16, 1.1)
    gb.to_mesh(gm); gb.free()
    _pl = bpy.data.objects.new('plants', gm); COL.objects.link(_pl); gm.materials.append(LEAF)
    print('PLANT FACES', len(gm.polygons))

# Plato's rings inlaid in the floor where the sun lands
for r in (1.5, 2.3, 3.1):
    annulus('floor_ring', 0, 4.4, FLOOR + 0.012, r, 0.12, ORI, thick=0.02)

# ---------------------------------------------------------------- step 2: materials (MAT=C)
def stone(name, tex, size, tint=(1, 1, 1), calm=0.4, bump=0.25, wet=0.0):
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
    if wet:   # step 4, the wet floor: puddles in the low spots (dark + mirror coat), a damp sheen everywhere else
        wc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 0.32; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = 0.55
        L.new(wc.outputs['Object'], nz.inputs['Vector'])
        hollow = nt.nodes.new('ShaderNodeMath'); hollow.operation = 'SUBTRACT'; hollow.inputs[0].default_value = 1.0
        L.new(ao.outputs['Color'], hollow.inputs[1])                                  # grout and worn dips hold water first
        add = nt.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = 0.35
        L.new(hollow.outputs[0], add.inputs[0]); L.new(nz.outputs['Fac'], add.inputs[2])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.56; mr.inputs['From Max'].default_value = 0.62
        L.new(add.outputs[0], mr.inputs['Value'])
        damp = nt.nodes.new('ShaderNodeMath'); damp.operation = 'MAXIMUM'; damp.inputs[1].default_value = 0.22 * wet
        mw = nt.nodes.new('ShaderNodeMath'); mw.operation = 'MULTIPLY'; mw.inputs[1].default_value = wet
        L.new(mr.outputs['Result'], mw.inputs[0]); L.new(mw.outputs[0], damp.inputs[0])
        dk = nt.nodes.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'
        dk.inputs['B'].default_value = (0.5, 0.52, 0.52, 1)
        L.new(damp.outputs[0], dk.inputs['Factor']); L.new(mt.outputs['Result'], dk.inputs['A']); L.new(dk.outputs['Result'], b.inputs['Base Color'])
        L.new(damp.outputs[0], b.inputs['Coat Weight']); b.inputs['Coat Roughness'].default_value = 0.025
        b.inputs['Coat IOR'].default_value = 1.33
        nm2 = nt.nodes.new('ShaderNodeMath'); nm2.operation = 'SUBTRACT'; nm2.inputs[0].default_value = 1.0
        L.new(mw.outputs[0], nm2.inputs[1])
        bs = nt.nodes.new('ShaderNodeMath'); bs.operation = 'MULTIPLY'; bs.inputs[1].default_value = bump
        L.new(nm2.outputs[0], bs.inputs[0])                                            # standing water flattens the bumps
    m['tex'] = tex; m['tscale'] = size                          # for the bake's sharp detail maps
    nmap = nt.nodes.new('ShaderNodeNormalMap'); nmap.inputs['Strength'].default_value = bump
    if wet: L.new(bs.outputs[0], nmap.inputs['Strength'])
    L.new(nm.outputs['Color'], nmap.inputs['Color']); L.new(nmap.outputs['Normal'], b.inputs['Normal'])
    return m
def moss(m, amount, low_h=3.0):
    """Step 7, moss: a living ruin. Thick on everything that faces up, climbing the walls from the floor,
    packed into the cracks and joints (the AO map), in big soft patches; fuzzy, dark green, brighter at the tips."""
    nt = m.node_tree; L = nt.links; b = nt.nodes['Principled BSDF']
    src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    def noise(scale, detail, rough=0.6):
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough; L.new(geo.outputs['Position'], n.inputs['Vector']); return n.outputs['Fac']
    def mr(v, a, b_, lo=0.0, hi=1.0):
        n = nt.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; L.new(v, n.inputs['Value'])
        n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b_
        n.inputs['To Min'].default_value = lo; n.inputs['To Max'].default_value = hi; return n.outputs['Result']
    def mth(op, a, b_):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = op != 'SUBTRACT'
        for i, v in enumerate((a, b_)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    nrm = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], nrm.inputs[0])
    pos = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], pos.inputs[0])
    big = noise(0.7, 6); mid = noise(3.2, 8); fine = noise(24.0, 10, 0.8)
    up = mr(nrm.outputs['Z'], 0.3, 0.9, 0.0, 0.55)
    sq = nt.nodes.new('ShaderNodeMapping'); sq.inputs['Scale'].default_value = (2.2, 2.2, 0.18)     # long streaks running down the walls
    L.new(geo.outputs['Position'], sq.inputs['Vector'])
    sn = nt.nodes.new('ShaderNodeTexNoise'); sn.inputs['Scale'].default_value = 1.6; sn.inputs['Detail'].default_value = 4
    L.new(sq.outputs[0], sn.inputs['Vector'])
    side = mr(nrm.outputs['Z'], 0.6, 0.2)
    streak = mth('MULTIPLY', mr(sn.outputs['Fac'], 0.52, 0.68, 0.0, 0.4), side)
    low = mr(pos.outputs['Z'], FLOOR, FLOOR + low_h, 0.45, 0.0)
    aon = next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.filepath.endswith('AO.jpg')), None)
    cav = mth('MULTIPLY', mth('SUBTRACT', 1.0, aon.outputs['Color']), 1.0) if aon else 0.0
    field = mth('ADD', mth('ADD', mth('ADD', mth('MULTIPLY', mr(big, 0.36, 0.64), 0.65), mth('MULTIPLY', mid, 0.3)), mth('ADD', up, streak)), mth('ADD', low, cav))
    cover = mth('MULTIPLY', mr(field, 0.9, 1.06), amount)
    edge = mth('MULTIPLY', mr(field, 0.76, 0.92), amount)                  # thin fuzz at the edge of every patch
    mc = nt.nodes.new('ShaderNodeMix'); mc.data_type = 'RGBA'; L.new(fine, mc.inputs['Factor'])
    mc.inputs['A'].default_value = (0.012, 0.024, 0.008, 1); mc.inputs['B'].default_value = (0.1, 0.15, 0.04, 1)
    stain = nt.nodes.new('ShaderNodeMix'); stain.data_type = 'RGBA'; stain.blend_type = 'MULTIPLY'; L.new(edge, stain.inputs['Factor'])
    if src: L.new(src, stain.inputs['A'])
    else: stain.inputs['A'].default_value = b.inputs['Base Color'].default_value
    stain.inputs['B'].default_value = (0.62, 0.68, 0.55, 1)                 # green stain where moss is about to grow
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(cover, mx.inputs['Factor'])
    L.new(stain.outputs['Result'], mx.inputs['A']); L.new(mc.outputs['Result'], mx.inputs['B'])
    L.new(mx.outputs['Result'], b.inputs['Base Color'])
    rsrc = b.inputs['Roughness'].links[0].from_socket if b.inputs['Roughness'].links else None
    rm = nt.nodes.new('ShaderNodeMix'); rm.data_type = 'FLOAT'; L.new(cover, rm.inputs['Factor'])
    if rsrc: L.new(rsrc, rm.inputs['A'])
    else: rm.inputs['A'].default_value = b.inputs['Roughness'].default_value
    rm.inputs['B'].default_value = 0.9; L.new(rm.outputs['Result'], b.inputs['Roughness'])
    hb = nt.nodes.new('ShaderNodeBump'); hb.inputs['Strength'].default_value = 0.7; hb.inputs['Distance'].default_value = 0.06
    L.new(mth('ADD', mth('MULTIPLY', cover, 0.8), mth('MULTIPLY', mth('MULTIPLY', fine, cover), 0.9)), hb.inputs['Height'])
    old = b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else None
    if old: L.new(old, hb.inputs['Normal'])
    L.new(hb.outputs['Normal'], b.inputs['Normal'])
    return m
MOSS = float(os.environ.get('MOSS', '0.6'))   # painted moss is only the base now; the growth is real geometry
if MAT:
    M = {'wall': stone('wall', 'large_sandstone_blocks_01', 6.5, (0.86, 0.85, 0.8), calm=0.5, bump=0.4),
         'pillar': stone('pillar', 'large_sandstone_blocks_01', 5.5, (0.82, 0.8, 0.75), calm=0.5, bump=0.4),
         'ceil': stone('ceil', 'old_sandstone_02', 4.5, (0.3, 0.33, 0.32), calm=0.35, bump=0.45),
         'floor': stone('floor', 'seaworn_stone_tiles', 4.0, (0.6, 0.6, 0.57), calm=0.45, bump=0.35, wet=float(os.environ.get('WET', '1'))),
         'dark': stone('dark', 'rock_wall_10', 2.2, (0.34, 0.33, 0.32), calm=0.25, bump=0.4),
         'sand': stone('sand', 'coast_sand_01', 2.0, (0.5, 0.48, 0.42), calm=0.3, bump=0.5),
         'pot': stone('pot', 'old_sandstone_02', 1.2, (0.7, 0.45, 0.32), calm=0.3)}
    if UNDER:
        M['wall'] = M['pillar'] = stone('under', UNDER, UNDER_SIZE, UNDER_TINT, calm=0.4, bump=0.4)
    # the bake's third pass: the clean stone under the grime, swapped onto the walls and pillars by hall_bake.py
    UNDER_PASS = os.environ.get('UNDER_PASS', '')
    UNDER_MAT = stone('under_pass', UNDER_PASS, UNDER_SIZE, UNDER_TINT, calm=0.4, bump=0.4) if UNDER_PASS else None
    def pick(n):
        if n.startswith(('floor', 'step')): return M['floor']
        if n.startswith(('pillar', 'fallen', 'rubble', 'plinth', 'pedestal')): return M['pillar']
        if n.startswith(('rib', 'coffer', 'ceil')): return M['ceil']
        if n.startswith(('door', 'statue')): return M['dark']
        if n.startswith('amphora'): return M['pot']
        return M['wall']
    if MOSS:
        for k, amt, lh in (('wall', 0.95, 3.5), ('pillar', 0.85, 3.0), ('ceil', 0.7, 0.0), ('floor', 0.55, 0.0), ('dark', 0.45, 2.0), ('sand', 0.12, 0.0)):
            if not (UNDER and k in ('wall', 'pillar')): moss(M[k], amt * MOSS, lh)
        for m in bpy.data.materials:                                         # the scanned guardians, stones and jars too
            if m.get('_tinted') and 'Principled BSDF' in m.node_tree.nodes: moss(m, 0.6 * MOSS, 1.5)
    for o in COL.objects:
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] == SAND: o.data.materials[0] = M['sand']
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] == CLAY:
            o.data.materials[0] = pick(o.name)

# ---------------------------------------------------------------- light
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.35, 0.55, 0.6, 1); bg.inputs['Strength'].default_value = 0.12
sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = 9.0; sd.angle = math.radians(1.0); sd.color = (1.0, 0.97, 0.9)
sun = bpy.data.objects.new('sun', sd); COL.objects.link(sun)
SUN_DIR = Vector((0.06, -0.3, -1)).normalized()
sun.rotation_euler = SUN_DIR.to_track_quat('-Z', 'Y').to_euler()
def area(name, loc, aim, energy, col, sx, sy=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = col; l.shape = 'RECTANGLE'
    l.size = sx; l.size_y = sy if sy is not None else sx
    o = bpy.data.objects.new(name, l); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def point(name, loc, energy, col, r=0.2):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = energy; l.color = col; l.shadow_soft_size = r
    o = bpy.data.objects.new(name, l); COL.objects.link(o); o.location = loc; return o
WARM, SEA = (1.0, 0.8, 0.58), (0.45, 0.85, 1.0)
if LIGHT:
    bg.inputs['Color'].default_value = (0.12, 0.4, 0.45, 1); bg.inputs['Strength'].default_value = 0.04
    sd.energy = float(os.environ.get('SUN', '24')); sd.angle = math.radians(0.7); sd.color = (1.0, 0.95, 0.85)
    CAUST = float(os.environ.get('CAUST', '1'))
    if CAUST:
        # step 11, caustics: sunlight that came through a moving sea surface, focused into a bright crawling net.
        # An invisible filter sheet above the ceiling (only shadow rays see it) lets the sun through fully on the
        # net's lines and only a little between them, so wherever the sun lands, it lands as caustics.
        # The net, matched to the values Kareem tuned live in _lab/caustics.html (2026-12-08).
        CB = float(os.environ.get('CB', '0.43'))                                # light between the lines
        CC = float(os.environ.get('CC', '1.26'))                                # cell size, metres
        CW, CSH, CHOT, CBR, CGL = 0.13, 4.3, 2.15, 1.6, 0.23                    # line width, sharpness, crossing hot spots, brightness, glow
        CSPREAD = float(os.environ.get('CSPREAD', '2.2'))                       # how far the light reaches past each hole's edge
        TINT = (0.2, 0.388, 0.256)                                              # #00854b at 80%, linear
        CNORM = CB + CBR * (1 + 2 * CHOT) * 0.5 + CGL                           # the sheet can only let 100% through, so scale down…
        gm_ = bpy.data.materials.new('caustic_gobo'); gm_.use_nodes = True; nt = gm_.node_tree; L = nt.links
        nt.nodes.remove(nt.nodes['Principled BSDF'])
        tc = nt.nodes.new('ShaderNodeTexCoord')
        def M(op, a, b=None, c=None, clamp=False):
            n_ = nt.nodes.new('ShaderNodeMath'); n_.operation = op; n_.use_clamp = clamp
            for i_, v_ in enumerate((a, b, c)):
                if v_ is None: continue
                if isinstance(v_, (int, float)): n_.inputs[i_].default_value = v_
                else: L.new(v_, n_.inputs[i_])
            return n_.outputs[0]
        def edge(cell, off, warp):
            nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.35 / cell; nz.inputs['Detail'].default_value = 2
            L.new(tc.outputs['Object'], nz.inputs['Vector'])
            wob = nt.nodes.new('ShaderNodeMix'); wob.data_type = 'VECTOR'; wob.inputs['Factor'].default_value = warp
            L.new(tc.outputs['Object'], wob.inputs['A']); L.new(nz.outputs['Color'], wob.inputs['B'])
            ad = nt.nodes.new('ShaderNodeVectorMath'); ad.inputs[1].default_value = off; L.new(wob.outputs['Result'], ad.inputs[0])
            v = nt.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.voronoi_dimensions = '2D'
            v.inputs['Scale'].default_value = 1.0 / cell; L.new(ad.outputs[0], v.inputs['Vector']); return v.outputs['Distance']
        d1 = edge(CC, (0.3, 0.7, 0.1), 0.1 * CC); d2 = edge(CC * 0.7, (1.7, 0.2, 0.9), 0.1 * CC)
        line = lambda d: M('POWER', M('SUBTRACT', 1.0, M('DIVIDE', d, CW), clamp=True), CSH)
        l1, l2 = line(d1), line(d2)
        net = M('MULTIPLY_ADD', M('MULTIPLY', l1, l2), 2 * CHOT, M('MAXIMUM', l1, l2))
        glow = M('POWER', M('SUBTRACT', 1.0, M('DIVIDE', M('MINIMUM', d1, d2), CW * 4), clamp=True), 2.0)
        lum = M('DIVIDE', M('ADD', M('MULTIPLY_ADD', net, CBR, CB), M('MULTIPLY', glow, CGL)), CNORM, clamp=True)
        # …and only near the holes: a soft square around each, fading out over CSPREAD
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
        mask = None
        for hx_, hy_ in [(xs[ix] + G / 2, ys[iy] + G / 2) for ix, iy in OPEN]:
            qx = M('MAXIMUM', M('SUBTRACT', M('ABSOLUTE', M('SUBTRACT', sep.outputs['X'], hx_ - 0.06)), HOLE / 2), 0.0)
            qy = M('MAXIMUM', M('SUBTRACT', M('ABSOLUTE', M('SUBTRACT', sep.outputs['Y'], hy_ + 0.3)), HOLE / 2), 0.0)
            dq = M('SQRT', M('ADD', M('MULTIPLY', qx, qx), M('MULTIPLY', qy, qy)))
            mr = nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
            mr.inputs['From Min'].default_value = 0.0; mr.inputs['From Max'].default_value = max(CSPREAD, 0.01)
            mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 0.0; L.new(dq, mr.inputs['Value'])
            mask = mr.outputs['Result'] if mask is None else M('MAXIMUM', mask, mr.outputs['Result'])
        tb = nt.nodes.new('ShaderNodeBsdfTransparent')
        tv = nt.nodes.new('ShaderNodeVectorMath'); tv.operation = 'SCALE'; tv.inputs[0].default_value = TINT
        L.new(M('MULTIPLY', lum, mask), tv.inputs['Scale'])
        L.new(tv.outputs[0], tb.inputs['Color']); L.new(tb.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        gp = box('caustic_gobo', -HW - 4, HW + 4, YF - 4, YB + 6, H + DEPTH + 1.0, H + DEPTH + 1.001, gm_)
        for attr in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'): setattr(gp, attr, False)
        sd.angle = math.radians(0.25)                                         # a sharper sun keeps the net crisp
        sd.energy *= CNORM / 0.3 * float(os.environ.get('CBOOST', '1.7'))      # give back what the sheet and tint take away
    for sx in (-SX, SX):                                                    # sea-light through the slits
        area('slit', (sx, YB - 0.2, (SZ0 + SZ1) / 2), (sx, YB - 6, (SZ0 + SZ1) / 2 - 1.5), 150, SEA, SW * 2, SZ1 - SZ0)
    for s in (-1, 1):
        for c in ALCOVES:
            lx = s * (HW - 0.2)
            if not NOLAMPS: point('lamp', (lx - s * 0.1, c - AW / 2 - 0.35, FLOOR + 3.25), float(os.environ.get('LAMPW', '40')), (1.0, 0.6, 0.28), 0.12)   # the lamps (LAMPW = watts)
            sx = s * (HW + AD * 0.5)
            area('strip', (sx - s * 0.8, c, sz(sx - s * 0.8, c, FLOOR) + 0.06), (sx, c, FLOOR + 4.5), 70, WARM, 0.06, AW * 0.8)   # graze the guardian
            area('alc_key', (s * (HW - 1.2), c - 1.4, FLOOR + 3.6), (sx, c, FLOOR + 2.4), 60, WARM, 0.6, 0.6)
    for i, (x, y, w) in enumerate(PILLARS):                                 # Brice's strips at the pillar feet
        base = 0.0 if y < -6 else FLOOR
        fy = y - w / 2 - 0.25
        area('strip', (x, fy, sz(x, fy, base) + 0.06), (x, fy + 0.35, base + 6), 40 if y > -6 else 30, WARM, w * 0.9, 0.06)
    area('strip_door', (0, YB - 1.0, FLOOR + 0.06), (0, YB - 0.5, DZ + 2), 90, WARM, 2 * DR + 1, 0.06)   # the door, lit from below
    area('door_key', (0, YB - 5.0, FLOOR + 5.5), (0, YB, DZ), 60, WARM, 1.0, 1.0)                     # and a soft key so the rings read
    # pass 2: light the sea gives back — a big dim cyan bounce up into the coffers (kills the black checkerboard),
    # a soft pool of sun on the floor under each hole, and a cool rim down the side walls from the slits
    area('ceil_bounce', (0, (YF + YB) / 2 + 4, FLOOR + 1.0), (0, (YF + YB) / 2 + 4, H + 3), 200, SEA, 2 * HW - 1, YB - YF - 10)
    for cx, cy in OPEN_C:
        area('sunpool', (cx, cy - 2.2, FLOOR + 0.05), (cx, cy - 2.2, H + 2), 60 * min(1, HOLE / G) ** 2, (1.0, 0.92, 0.78), 1.8 * HOLE / G, 1.8 * HOLE / G)
    for s_ in (-1, 1):
        area('wallwash', (s_ * (HW - 2.5), YB - 1.5, H - 0.5), (s_ * HW, 0, FLOOR + 1), 80, SEA, 0.5, 3.0)
    wm = bpy.data.materials.new('water'); wm.use_nodes = True; nt = wm.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    pv = nt.nodes.new('ShaderNodeVolumePrincipled'); pv.inputs['Color'].default_value = (0.35, 0.8, 0.75, 1)
    pv.inputs['Density'].default_value = float(os.environ.get('WD', '0.035')); pv.inputs['Anisotropy'].default_value = 0.6
    pv.inputs['Absorption Color'].default_value = (0.4, 0.85, 0.8, 1)
    nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    box('water', -HW - AD - 1, HW + AD + 1, YF, YB, -0.4, H + DEPTH + 2.5, wm).visible_shadow = False


# ---------------------------------------------------------------- step 5: buried (DIRTY=1) — what the player finds
# Silt settles on everything that faces up, algae and grime creep up the walls from the floor, the orichalcum
# goes green-black, the puddles are gone under the mud, the lamps are dead and the room's own warm lights are out:
# only the sea's light gets in. Restoring the room brings back the clean version above.
def ON_DIRT(v):                                                     # the bake calls this between the clean and buried passes
    LAMP.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.0 if v > 0.5 else (25.0 if LIGHT else 4.0)
    LAMP.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.05, 0.07, 0.05, 1) if v > 0.5 else (0, 0, 0, 1)
    for o in COL.objects:                                                    # the room's own lights are out
        if o.type != 'LIGHT': continue
        nm = o.name.split('.')[0]
        if nm in ('lamp', 'strip', 'strip_door', 'alc_key', 'graze_fallen', 'sunpool'): o.hide_render = v > 0.5
        elif nm == 'door_key':                                               # only the sea finds the door now: a cold glint on the rings
            o.data.color = SEA if v > 0.5 else WARM; o.data.energy = 45 if v > 0.5 else 60
NOEXPORT = ('roof_sky', 'slit_sky')
CULL_X = HW + AD + T + 0.2          # keep the alcove backs
if DIRTY or BAKE:
    def dirt_over(m, tarnish=False):
        nt = m.node_tree; L = nt.links; out = nt.nodes['Material Output']; b = nt.nodes['Principled BSDF']
        dv = nt.nodes.new('ShaderNodeValue'); dv.name = 'DIRT'; dv.outputs[0].default_value = DIRTY; amount = dv.outputs[0]
        geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
        sp = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sp.inputs[0])
        def mrange(src, a, b_, lo=0.0, hi=1.0):
            n = nt.nodes.new('ShaderNodeMapRange'); n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b_
            n.inputs['To Min'].default_value = lo; n.inputs['To Max'].default_value = hi; L.new(src, n.inputs['Value']); return n.outputs['Result']
        def noise(scale, detail=8):
            n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
            n.inputs['Roughness'].default_value = 0.6; L.new(geo.outputs['Position'], n.inputs['Vector']); return n.outputs['Fac']
        def op(o, a, b_):
            n = nt.nodes.new('ShaderNodeMath'); n.operation = o
            for i, v in enumerate((a, b_)):
                if isinstance(v, (int, float)): n.inputs[i].default_value = v
                else: L.new(v, n.inputs[i])
            return n.outputs[0]
        up = mrange(sep.outputs['Z'], 0.25, 0.85)
        silt = op('MULTIPLY', up, op('MAXIMUM', mrange(noise(0.45), 0.4, 0.56), 0.78))
        side = op('SUBTRACT', 1.0, up)
        low = mrange(sp.outputs['Z'], FLOOR + 0.2, FLOOR + 5.5, 1.0, 0.25)                   # grime climbs from the floor
        grime = op('MULTIPLY', op('MULTIPLY', side, low), mrange(noise(1.3, 10), 0.42, 0.62))
        mask = op('MULTIPLY', op('MAXIMUM', silt, grime), amount)
        if tarnish: mask = op('MAXIMUM', mask, op('MULTIPLY', amount, 0.6))
        d = nt.nodes.new('ShaderNodeBsdfPrincipled')
        cm = nt.nodes.new('ShaderNodeMix'); cm.data_type = 'RGBA'; L.new(up, cm.inputs['Factor'])
        cm.inputs['A'].default_value = (0.05, 0.085, 0.05, 1) if not tarnish else (0.07, 0.16, 0.12, 1)   # algae / verdigris
        cm.inputs['B'].default_value = (0.17, 0.155, 0.11, 1)                                              # silt
        vary = nt.nodes.new('ShaderNodeMix'); vary.data_type = 'RGBA'; vary.blend_type = 'MULTIPLY'
        L.new(noise(3.0, 12), vary.inputs['Factor']); L.new(cm.outputs['Result'], vary.inputs['A']); vary.inputs['B'].default_value = (0.6, 0.6, 0.6, 1)
        L.new(vary.outputs['Result'], d.inputs['Base Color']); d.inputs['Roughness'].default_value = 0.97
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.05
        L.new(noise(6.0, 12), bp.inputs['Height']); L.new(bp.outputs['Normal'], d.inputs['Normal'])
        ms = nt.nodes.new('ShaderNodeMixShader'); L.new(mask, ms.inputs['Fac'])
        L.new(b.outputs['BSDF'], ms.inputs[1]); L.new(d.outputs['BSDF'], ms.inputs[2]); L.new(ms.outputs[0], out.inputs['Surface'])
    skip = {'sky', 'lamp', 'water', 'sand', 'kelp', 'leaf'}
    for m in list(bpy.data.materials):
        if m.name in skip or not m.use_nodes or 'Principled BSDF' not in m.node_tree.nodes: continue
        dirt_over(m, tarnish=(m.name == 'orichalcum'))
if DIRTY:
    ON_DIRT(DIRTY)
    if LIGHT:
        wv = bpy.data.materials['water'].node_tree.nodes['Principled Volume']
        wv.inputs['Density'].default_value *= 1.7; wv.inputs['Color'].default_value = (0.3, 0.6, 0.45, 1)
        wv.inputs['Absorption Color'].default_value = (0.35, 0.7, 0.5, 1)

if LIGHT and CAUST:
    # The spill: a second, dimmer sun that ignores the roof (shadow linking: only pillars, walls, plants and props
    # block it, never the ceiling), filtered through the same sheet, whose mask fades it out CSPREAD past each hole.
    # Light scattered by the water carries the net a little way beyond the opening.
    bc = bpy.data.collections.new('caustic_blockers'); S.collection.children.link(bc)
    for o in list(COL.objects):
        if o.type != 'MESH' or o.name.split('.')[0] in ('rib_x', 'rib_y', 'ceil_coffer', 'ceil_side', 'roof_sky', 'slit_sky', 'water'): continue
        bc.objects.link(o)
    c2 = bpy.data.lights.new('caustic_sun', 'SUN'); c2.energy = float(os.environ.get('CF', '130')); c2.angle = math.radians(0.25)
    c2.color = (1.0, 0.97, 0.9)
    c2o = bpy.data.objects.new('caustic_sun', c2); COL.objects.link(c2o)
    c2o.rotation_euler = SUN_DIR.to_track_quat('-Z', 'Y').to_euler()     # same angle as the sun, so the two nets line up
    c2o.light_linking.blocker_collection = bc
    c2o.visible_volume_scatter = False                                   # it shouldn't light up the haze under the roof

# toothbrush step 1: a soft sea-blue wash on the left wall so the piers between the alcoves aren't pitch black
FILL = float(os.environ.get('FILL', '0'))
if FILL:
    area('fill_left', (-2.5, 1.0, 6.0), (-6.5, 1.0, 2.5), 400 * FILL, (0.9, 0.95, 1.0), 10.0, 4.0)
# ---------------------------------------------------------------- camera: the game's fixed shot
cams = {'caust': ((-0.6, -6.2, 2.5), (0.6, 0.6, 0.6), 62), 'side': ((0.0, -2.5, 3.0), (6.5, 4.4, 2.6), 70), 'game': ((0.15, -13.0, 1.7), (0.2, 4.0, 4.4), 74), 'wide': ((0.0, -15.2, 4.5), (0.0, 4.0, 3.0), 90),
        'zoom': ((-0.5, 0.5, 3.4), (-7.0, 1.5, 3.1), 75)}   # the toothbrush close-up: square on to the left wall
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
S.view_settings.exposure = 0.55 if DIRTY else 0.0
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
S.render.resolution_x = W; S.render.resolution_y = int(W * 842 / 1500)
S.render.filepath = OUT; S.render.image_settings.file_format = 'PNG'
if not BAKE:
    if os.environ.get('DBG_FLAT'):   # debug: no room lights, no haze, even daylight, so every surface shows its true colour
        for _o in list(COL.objects):
            if _o.type == 'LIGHT' or _o.name.split('.')[0] == 'water': _o.hide_render = True
        bg.inputs['Color'].default_value = (1, 1, 1, 1); bg.inputs['Strength'].default_value = 1.5
        S.view_settings.look = 'None' if 'None' in [l.identifier for l in S.view_settings.bl_rna.properties['look'].enum_items] else S.view_settings.look
        _tl = bpy.data.lights.new('dbg_torch', 'POINT'); _tl.energy = 4000; _tl.shadow_soft_size = 1.0   # a torch at the camera
        _to = bpy.data.objects.new('dbg_torch', _tl); COL.objects.link(_to); _to.location = cam.location
    if os.environ.get('DBG_RED'):   # debug: paint the named objects glowing red
        _rm = bpy.data.materials.new('dbg_red'); _rm.use_nodes = True; _e = _rm.node_tree.nodes.new('ShaderNodeEmission')
        _e.inputs[0].default_value = (1, 0, 0, 1); _e.inputs[1].default_value = 5; _rm.node_tree.links.new(_e.outputs[0], _rm.node_tree.nodes['Material Output'].inputs[0])
        if os.environ.get('DBG_WHITE'): _rm = mat('dbg_white', (0.8, 0.8, 0.8), 0.8)
        for _o in COL.objects:
            if _o.name in os.environ['DBG_RED'].split(','): _o.data.materials.clear(); _o.data.materials.append(_rm); print('DBG red', _o.name, _o.visible_camera, _o.hide_render)
    bpy.ops.render.render(write_still=True)
    print('WROTE', OUT)
