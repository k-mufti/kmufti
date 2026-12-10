# Re-download the room's CC0 Poly Haven assets into _hall/assets (stone photos at 2K, scanned models at 1K).
# They're build-time only (gitignored): the bake reads them, the game never does.
# usage: python3 fetch_assets.py [extra texture ids...]
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, 'assets')
TEXTURES = ['large_sandstone_blocks_01', 'old_sandstone_02', 'rock_wall_10', 'seaworn_stone_tiles', 'coast_sand_01'] + sys.argv[1:]
MODELS = ['gothic_statue', 'brass_diya_lantern', 'rock_07', 'stone_01', 'ceramic_vase_01', 'ceramic_vase_04', 'bull_head']
UA = {'User-Agent': 'asset-fetch/1.0'}
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
def save(url, path):
    if os.path.exists(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(get(url)); print('  ', os.path.relpath(path, A))
for t in TEXTURES:
    f = json.loads(get(f'https://api.polyhaven.com/files/{t}')); print(t)
    for m in ('Diffuse', 'AO', 'Rough', 'nor_gl'):
        if m in f: save(f[m]['2k']['jpg']['url'], os.path.join(A, 'tex', t, m + '.jpg'))
for m in MODELS:
    g = json.loads(get(f'https://api.polyhaven.com/files/{m}'))['gltf']['1k']['gltf']; print(m)
    d = os.path.join(A, 'mod', m); save(g['url'], os.path.join(d, os.path.basename(g['url'])))
    for rel, inc in g.get('include', {}).items(): save(inc['url'], os.path.join(d, rel))
