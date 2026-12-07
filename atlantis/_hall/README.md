# The sunken hall (`?hall`)

Built entirely by script in Blender (headless) from Poly Haven CC0 scans, then the full Cycles
lighting (light, bounce, grime, colour) is baked into the surfaces. The game shows that bake
when the city is relit, and nothing but the echo when it's dark.

```
python3 fetch.py                                   # ~300 MB of CC0 textures + models into ./assets
blender -b -P hall.py -- out.png 160 1280 main     # a still render (main | side | low)
HALL_BAKE=1 blender -b -P hall_bake.py -- x 1 640 main <outdir> 192 1.0
cp <outdir>/hall.glb <outdir>/hall.json <outdir>/hall_*.jpg ../baked/
```
