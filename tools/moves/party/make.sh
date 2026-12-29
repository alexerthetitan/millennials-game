#!/bin/sh
# M-204: writes host/win/moves/adita.glb and bring.glb. CMU=<folder with the .bvh> GLTF=<tools/gltf with node_modules> sh tools/moves/party/make.sh
set -e
cd "$(dirname "$0")/../../.."
node tools/moves/party/films.mjs
node --disable-warning=ExperimentalWarning tools/moves/party/bring.ts
