#!/bin/sh
# M-204: writes host/win/moves/adita.glb and bring.glb, and lays the friends' slow walks and last steps
# into their own files there (ends.mjs; after tools/moves/ending.mjs, which writes those anew). CMU=<folder with the .bvh> GLTF=<tools/gltf with node_modules> sh tools/moves/party/make.sh
set -e
cd "$(dirname "$0")/../../.."
node tools/moves/party/films.mjs
node --disable-warning=ExperimentalWarning tools/moves/party/bring.ts
node tools/moves/party/ends.mjs
