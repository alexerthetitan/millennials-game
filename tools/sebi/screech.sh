#!/bin/sh
# M-055: his screech when the light hits him, about a second, from his own possessed K1 and the cry of U1 (sebiAuHorror): a stretch
# of each played faster, two voices a little apart, a tremble on top. Loudest 100 ms at about -13 dBFS: above the other sounds
# (-20), under his voice (-10) and far under the scare on the stairs. Usage: tools/sebi/screech.sh (from the repo's root).
set -e
V=shared/audio/sebi/horror/ogg/K1.ogg; A=shared/audio/sfx/sebiAuHorror.m4a; OUT=shared/audio/sfx/sebiScreech.m4a
ffmpeg -v error -y -ss 0.1 -t 2.3 -i "$V" -i "$A" -filter_complex "
[0:a]aresample=48000,asplit=2[v1][v2];
[v1]asetrate=48000*2.25,aresample=48000[h1];
[v2]asetrate=48000*2.42,aresample=48000,adelay=18[h2];
[1:a]aresample=48000,asetrate=48000*1.7,aresample=48000,volume=1.2[cry];
[h1][h2][cry]amix=inputs=3:normalize=0,highpass=f=420,acrusher=bits=9:mix=0.25,tremolo=f=27:d=0.45,equalizer=f=2600:t=q:w=1:g=5,
atrim=0:1.05,afade=t=in:d=0.015,afade=t=out:st=0.72:d=0.33,acompressor=threshold=0.1:ratio=5:attack=3:release=60[mix]" \
  -map "[mix]" -ac 1 /tmp/screech.wav
G=$(node -e '
const b=require("fs").readFileSync("/tmp/screech.wav"),o=b.indexOf("data")+8,n=(b.length-o)>>1,s=Array.from({length:n},(_,i)=>b.readInt16LE(o+i*2)/32768);
let best=0;for(let i=0;i+4800<n;i+=480){let e=0;for(let k=0;k<4800;k++)e+=s[i+k]**2;best=Math.max(best,Math.sqrt(e/4800));}
console.log((-13-20*Math.log10(best)).toFixed(2))')
ffmpeg -v error -y -i /tmp/screech.wav -af "volume=${G}dB,alimiter=limit=0.8:level=0" -ac 1 -ar 48000 -c:a aac -b:a 96k "$OUT"
rm /tmp/screech.wav
ffmpeg -hide_banner -i "$OUT" -af volumedetect -f null - 2>&1 | grep -E "Duration|max_vol|mean_vol"
