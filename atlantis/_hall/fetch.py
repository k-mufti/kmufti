# Download Poly Haven (CC0) textures + glTF models into ./assets
import json, os, sys, urllib.request, concurrent.futures as cf

TEX = ['large_sandstone_blocks_01', 'seaworn_stone_tiles', 'old_sandstone_02', 'mossy_sandstone', 'coast_sand_01',
       'rock_wall_10', 'concrete_slab_wall', 'white_sandstone_blocks_02',
       'rock_pitted_mossy', 'mossy_stone_wall', 'mossy_rock', 'mossy_cobblestone', 'concrete_moss', 'lichen_rock']
MOD = ['coast_rocks_01', 'coast_rocks_02', 'coast_rocks_05', 'boulder_01', 'gothic_statue', 'marble_bust_01',
       'bronze_shark_statue', 'lion_head', 'antique_ceramic_vase_01', 'ceramic_vase_02', 'dead_tree_trunk', 'rock_moss_set_01']
RES = '2k'
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets')
jobs = []
def api(a): return json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{a}', headers={'User-Agent': 'asset-fetch'})))
for a in TEX:
    d = api(a)
    for key, fmt in (('Diffuse', 'jpg'), ('nor_gl', 'jpg'), ('Rough', 'jpg'), ('AO', 'jpg'), ('Displacement', 'png')):
        if key in d: jobs.append((d[key][RES][fmt]['url'], os.path.join(root, 'tex', a, f'{key}.{fmt}')))
for a in MOD:
    g = api(a)['gltf'][RES]['gltf']
    base = os.path.join(root, 'mod', a)
    jobs.append((g['url'], os.path.join(base, os.path.basename(g['url']))))
    for rel, f in g['include'].items(): jobs.append((f['url'], os.path.join(base, rel)))
def get(j):
    url, out = j
    if os.path.exists(out): return
    os.makedirs(os.path.dirname(out), exist_ok=True)
    urllib.request.urlretrieve(url, out)
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(get, jobs))
print('files', len(jobs))
