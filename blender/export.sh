#!/usr/bin/env bash
# Rebuilds the site's 3D files from blender/build_world.py, reusing the baked light in blender/work. Run from the project folder in Git Bash.
#   blender/export.sh metal     after changing metalwork, people, plants or moving parts (about 3 minutes)
#   blender/export.sh colour    after changing colours or materials of walls, floors and rocks (about 7 minutes)
# New or moved concrete needs a new light bake first (over 30 minutes, see blender/README.md).
set -e -o pipefail
# Blender needs full paths; it reads relative ones from the root of the drive
W="$(cygpath -m "$PWD")/blender/work"; B="${BLENDER:-/d/blender.exe} -b --factory-startup"; PY="${PYTHON:-.venv/Scripts/python}"
if [ "$1" = colour ]; then
  $B -P blender/bake.py -- "$W" high colour 2048 8 | grep -E "^BAKE.*done|Error"
  $B -P blender/denoise.py -- "$W" | grep -E "^DENOISE|Error"
  "$PY" blender/pack.py "$W" public/textures
  rm -f "$W"/*_noisy.exr "$W"/*_clean.exr "$W"/light_?.npy "$W"/colour_?.npy   # large, and remade every time
fi
for v in high low; do
  $B -P blender/bake.py -- "$W" $v metal 0 20 | grep -E "^BAKE.*exported|Error"
  node scripts/optimize-model.mjs "$W/$v.glb" public/models/world-$v.glb | tail -1
done
echo "Now copy the new file sizes into src/config/assets.ts and, if the shape changed, remake the loader drawings (README.md)."
