#!/bin/bash
# Re-bake the Atlantis lighting. Needs Blender (brew install --cask blender) and Node.
# Heavy on the GPU for ~15-20 min at the default quality.
#   ./bake.sh                 full quality
#   RES=1024 SPP_A=16 SPP_B=32 ./bake.sh     quick test
#   PREVIEW=preview ./bake.sh                also renders preview.png from the game camera
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="${TMPDIR:-/tmp}/atlantis-bake"
mkdir -p "$WORK"
if [ ! -d "$WORK/node_modules/three" ]; then (cd "$WORK" && npm init -y >/dev/null && npm install three@0.169.0 >/dev/null); fi
cp "$HERE/export.mjs" "$WORK/"
(cd "$WORK" && node export.mjs "$HERE/../main.js" scene)
blender -b --factory-startup -P "$HERE/bake.py" -- "$WORK/scene" "$WORK/out" "${RES:-2048}" "${SPP_A:-256}" "${SPP_B:-384}" ${PREVIEW:-} 2>&1 | grep -E '^\[bake|Error|Traceback'
cp "$WORK/out/ruins.glb" "$WORK/out/bake.json" "$WORK/out/"*_a.jpg "$WORK/out/"*_b.jpg "$HERE/../baked/"
echo "baked -> atlantis/baked/  (preview: $WORK/out/preview.png)"
