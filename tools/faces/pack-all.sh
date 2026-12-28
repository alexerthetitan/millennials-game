#!/bin/sh
# M-163: every solved face into the game. Run from the worktree's root: sh tools/faces/pack-all.sh <folder with act-*.json>
set -e
for who in marica rada klax; do node tools/faces/pack-take.mjs "$1/act-rat-$who.json" "shared/players/$who-rat.json"; done
node tools/faces/pack-take.mjs "$1/act-cry.json" host/win/cry.json
for who in alex marica rada klax; do node tools/faces/pack-take.mjs "$1/act-cold-$who.json" "$1/packed-$who.json"; done
node -e 'const f=require("fs");f.writeFileSync("host/opening/afraid.json",JSON.stringify(Object.fromEntries(["alex","marica","rada","klax"].map(w=>[w,JSON.parse(f.readFileSync(process.argv[1]+"/packed-"+w+".json","utf8"))])))+"\n")' "$1"
