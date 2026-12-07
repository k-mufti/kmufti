# Tiling UVs that reproduce Cycles' BOX image projection of (object coords / scale + offset),
# so a sharp texture in the game lands exactly on the blurry copy baked into the lightmap.
import bmesh
def box_uv(o, layer='TILE'):
    me = o.data
    for l in list(me.uv_layers): me.uv_layers.remove(l)
    bm = bmesh.new(); bm.from_mesh(me)
    uvl = bm.loops.layers.uv.new(layer)
    r = float(o.get('rof', 0.0)) * 17.0
    mats = me.materials
    for f in bm.faces:
        m = mats[f.material_index] if f.material_index < len(mats) else None
        s = float(m.get('tscale', 1.0)) if m else 1.0
        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for lp in f.loops:
            c = lp.vert.co; x, y, z = c.x / s + r, c.y / s + r, c.z / s
            if ax == 0: uv = ((1 - y) if n.x < 0 else y, z)
            elif ax == 1: uv = ((1 - x) if n.y > 0 else x, z)
            else: uv = ((1 - y) if n.z > 0 else y, x)
            lp[uvl].uv = uv
    bm.to_mesh(me); bm.free()
