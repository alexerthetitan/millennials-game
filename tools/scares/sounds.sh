#!/bin/sh
# M-033 B: the sounds of the catch and of the jumpscares, made only from sounds the repo has (shared/audio). Loudest 100 ms of each as
# given in `level`: the other sounds lie at -20 dBFS, Sebi's voice at -10. Usage: tools/scares/sounds.sh (from the repo's root).
set -e
S=shared/audio/sfx; V=shared/audio/sebi/horror/ogg; T=$(mktemp -d)
# level NAME dBFS: the mix in $T/NAME.wav to that loudness, into the game's folder.
level() {
  G=$(node -e '
const b=require("fs").readFileSync(process.argv[1]),o=b.indexOf("data")+8,n=(b.length-o)>>1,s=Array.from({length:n},(_,i)=>b.readInt16LE(o+i*2)/32768);
let best=0;for(let i=0;i+4800<n;i+=480){let e=0;for(let k=0;k<4800;k++)e+=s[i+k]**2;best=Math.max(best,Math.sqrt(e/4800));}
console.log((Number(process.argv[2])-20*Math.log10(best)).toFixed(2))' "$T/$1.wav" "$2")
  ffmpeg -v error -y -i "$T/$1.wav" -af "volume=${G}dB,alimiter=limit=0.8:level=0" -ac 1 -ar 48000 -c:a aac -b:a 80k "$S/$1.m4a"
  printf '%s ' "$1"; ffmpeg -hide_banner -i "$S/$1.m4a" -af volumedetect -f null - 2>&1 | grep -E "max_vol" | sed 's/.*max/max/'
}
# The blood: a heavy thud with something wet in it.
ffmpeg -v error -y -i $S/dropThud.m4a -i $S/clothesDrop.m4a -i $S/waterRun.m4a -filter_complex "
[0:a]aresample=48000,asetrate=48000*0.62,aresample=48000,lowpass=f=900,volume=2.2[thud];
[1:a]aresample=48000,asetrate=48000*0.8,aresample=48000,volume=1.6[cloth];
[2:a]aresample=48000,atrim=0.35:0.95,asetpts=PTS-STARTPTS,asetrate=48000*0.7,aresample=48000,highpass=f=300,lowpass=f=3200,afade=t=in:d=0.01,afade=t=out:st=0.12:d=0.6,volume=1.3,adelay=25[wet];
[thud][cloth][wet]amix=inputs=3:normalize=0:duration=longest,atrim=0:1.1,afade=t=out:st=0.7:d=0.4[mix]" -map "[mix]" -ac 1 -ar 48000 $T/bloodHit.wav
level bloodHit -15
# A floorboard behind you: the red door's creak, short and low.
ffmpeg -v error -y -i $S/redDoorCreak.m4a -filter_complex "[0:a]aresample=48000,atrim=0.15:1.1,asetpts=PTS-STARTPTS,asetrate=48000*0.72,aresample=48000,highpass=f=140,lowpass=f=2400,afade=t=in:d=0.03,afade=t=out:st=0.55:d=0.5,atrim=0:1.1" -ac 1 -ar 48000 $T/omenCreak.wav
level omenCreak -26
# One slow breath at your ear: in, a stop, out (the running water is the noise).
ffmpeg -v error -y -i $S/waterRun.m4a -i $S/waterRun.m4a -filter_complex "
[0:a]aresample=48000,atrim=0.3:1.3,asetpts=PTS-STARTPTS,highpass=f=700,lowpass=f=2600,afade=t=in:d=0.75:curve=qsin,afade=t=out:st=0.8:d=0.2,volume=0.8[in];
[1:a]aresample=48000,atrim=0.3:1.8,asetpts=PTS-STARTPTS,asetrate=48000*0.8,aresample=48000,highpass=f=260,lowpass=f=1500,afade=t=in:d=0.12,afade=t=out:st=0.3:d=1.3:curve=qsin,volume=1.2,adelay=1250[out];
[in][out]amix=inputs=2:normalize=0:duration=longest,atrim=0:3" -ac 1 -ar 48000 $T/omenBreath.wav
level omenBreath -24
# The hit: a drop, teeth, his voice an octave down. Under a second. (M-136: the screech that was in it is gone from the whole game.)
ffmpeg -v error -y -i $S/powerCut.m4a -i $S/sebiAuHorror.m4a -i $S/teethGrind.m4a -filter_complex "
[0:a]aresample=48000,asetrate=48000*0.7,aresample=48000,volume=1.4[drop];
[1:a]aresample=48000,asetrate=48000*0.5,aresample=48000,atrim=0:0.9,volume=1.2[voice];
[2:a]aresample=48000,asetrate=48000*1.3,aresample=48000,atrim=0:0.6,volume=0.7[teeth];
[drop][voice][teeth]amix=inputs=3:normalize=0:duration=longest,atrim=0:0.95,afade=t=out:st=0.5:d=0.45" -ac 1 -ar 48000 $T/omenHit.wav
level omenHit -13
# M-136, in place of his screech: the same cry of U1, slow and low, rough at the edges, nothing high in it.
ffmpeg -v error -y -i $S/sebiAuHorror.m4a -filter_complex "[0:a]aresample=48000,asetrate=48000*0.6,aresample=48000,volume=14,asoftclip=type=tanh,tremolo=f=23:d=0.35,
highpass=f=260,lowpass=f=1600,afade=t=in:d=0.02,afade=t=out:st=0.75:d=0.35,atrim=0:1.1" -ac 1 -ar 48000 $T/sebiGrowl.wav
level sebiGrowl -15
# A hand against the wardrobe's door.
ffmpeg -v error -y -i $S/doorClose.m4a -i $S/dropThud.m4a -filter_complex "
[0:a]aresample=48000,asetrate=48000*0.8,aresample=48000,volume=1.4[door];
[1:a]aresample=48000,asetrate=48000*0.9,aresample=48000,volume=1.6[thud];
[door][thud]amix=inputs=2:normalize=0:duration=longest,atrim=0:0.9,afade=t=out:st=0.5:d=0.4" -ac 1 -ar 48000 $T/omenSlam.wav
level omenSlam -14
rm -r "$T"
