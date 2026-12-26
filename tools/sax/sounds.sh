#!/bin/sh
# M-126: the saxophone's three sounds from the card's files (MP3) to what the game plays: mono AAC, the loudest 100 ms at -20 dBFS like the
# other sounds. Usage: tools/sax/sounds.sh SOURCE_FOLDER (from the repo's root)
set -e
T=$(mktemp -d)
for pair in sax_play_1:saxTune1 sax_play_2:saxTune2 sax_play_3_fails:saxSquawk; do
  ffmpeg -v error -y -i "$1/${pair%%:*}.mp3" -ac 1 -ar 48000 "$T/a.wav"
  G=$(node -e '
const b=require("fs").readFileSync(process.argv[1]),o=b.indexOf("data")+8,n=(b.length-o)>>1,s=Array.from({length:n},(_,i)=>b.readInt16LE(o+i*2)/32768);
let best=0;for(let i=0;i+4800<n;i+=480){let e=0;for(let k=0;k<4800;k++)e+=s[i+k]**2;best=Math.max(best,Math.sqrt(e/4800));}
console.log((-20-20*Math.log10(best)).toFixed(2))' "$T/a.wav")
  ffmpeg -v error -y -i "$T/a.wav" -af "volume=${G}dB" -c:a aac -b:a 96k "shared/audio/sfx/${pair##*:}.m4a"
  echo "${pair##*:} ${G} dB"
done
rm -r "$T"
