# Baked lighting

The ruins' soft light, contact shadows and bounce light are pre-computed in Blender
(headless, no need to open it) and saved to `atlantis/baked/`:

- `ruins.glb`: the stone architecture with a second UV set for the lightmaps (Draco-compressed)
- `struct_a/b.jpg`, `seabed_a/b.jpg`, `plaza_a/b.jpg`: lightmaps. `a` = sky + sun, `b` = the city's lamps
- `bake.json`: brightness scale for each map + a version number for cache-busting

How it works:
1. `export.mjs` runs the game's own world code in Node (no browser) and dumps the static scene + lights.
2. `bake.py` rebuilds it in Blender, unwraps lightmap UVs, bakes with Cycles on the GPU, cleans up the maps, exports.
3. `main.js` loads `baked/`, swaps in the baked geometry by name (`userData.bakeId`), and drives the maps with the relight.

**Re-bake whenever you change the ruins' layout** in `main.js` (columns, walls, statues, lights).
Pieces that no longer match get skipped (a console warning says so) and fall back to realtime light.

```
./bake.sh
```

In `?lab`, press **B** to compare baked vs realtime-only.
