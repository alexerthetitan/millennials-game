#!/bin/sh
# M-159: the new ending's song in one piece, and Sebi's cries as he burns. party.sh SONG.mp3 SOUNDSPACK_SHOUT_DIR OUTDIR (needs macOS ffmpeg)
# The song's file begins at second 12.4 of the ending (M-204). Song 37.2 s there, on to 56 at 31.2; then 7.246 s of it in 7 s, and from 38.2 on,
# 12 beats further, its strongest part: 68.7 to 86.5. On the beat all through. As it is heard: through two walls in Sebi's room, nearer in the hall
# (17.1), all of it in the kitchen (20.2), behind the shut door while he knocks (28.2), and back as that opens (31.5 to 32.7).
set -e
SONG="$1"; SHOUT="$2"; OUT="$3"
ffmpeg -v error -y -i "$SONG" -filter_complex "[0:a]aresample=44100,asplit=3[c][d][e];
[c]atrim=37.2:56.04,asetpts=PTS-STARTPTS,afade=t=out:st=18.80:d=0.04[o];
[d]atrim=56:63.30,asetpts=PTS-STARTPTS,atempo=1.03517,afade=t=in:d=0.04,afade=t=out:st=6.98:d=0.06,adelay=18800:all=1[p];
[e]atrim=68.68:86.5,asetpts=PTS-STARTPTS,afade=t=in:d=0.06,adelay=25780:all=1[q];
[o][p][q]amix=inputs=3:normalize=0:duration=longest[bed]" -map "[bed]" -c:a pcm_f32le "$OUT/bed.wav"
ffmpeg -v error -y -i "$OUT/bed.wav" -filter_complex "[0:a]asplit=3[x][y][z];
[x]pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1,lowpass=f=420,lowpass=f=420,volume='1.5*(1-clip((t-4.6)/0.3,0,1))':eval=frame[far];
[y]pan=stereo|c0=0.6*c0+0.4*c1|c1=0.4*c0+0.6*c1,lowpass=f=900,lowpass=f=900,volume='1.2*(clip((t-4.6)/0.3,0,1)*(1-clip((t-7.74)/0.12,0,1))+clip((t-15.74)/0.12,0,1)*(1-clip((t-19.1)/1.2,0,1)))':eval=frame[near];
[z]volume='clip((t-7.74)/0.12,0,1)*(1-clip((t-15.74)/0.12,0,1))+clip((t-19.1)/1.2,0,1)':eval=frame[in];
[far][near][in]amix=inputs=3:normalize=0:duration=longest,atrim=0:43.45,alimiter=limit=0.97:level=0[out]" -map "[out]" -map_metadata -1 -c:a aac_at -b:a 160k "$OUT/party-song.m4a"
rm "$OUT/bed.wav"
# M-204: one fist on the kitchen's door: the game's own fistKnock (shared/sound.ts) as a file.
ffmpeg -v error -y -f lavfi -i "aevalsrc='0.6*exp(-t*38)*sin(2*PI*(78*t+(165-78)*(1-exp(-t*30))/30))':s=48000:d=0.3" -f lavfi -i "anoisesrc=c=brown:s=7:r=48000:d=0.3" \
  -filter_complex "[1:a]lowpass=f=520,volume='1.2*exp(-t*70)':eval=frame[n];[0:a][n]amix=inputs=2:normalize=0,afade=t=out:st=0.25:d=0.05" -map_metadata -1 -ac 1 -c:a aac_at -b:a 96k "$OUT/knock.m4a"
# A man's cries, a little lower than recorded, without the edge above 2.6 kHz.
i=1
for n in 05 04 06; do
  ffmpeg -v error -y -i "$SHOUT/human-shout-scream-male-pain-$n.mp3" -af "aresample=48000,asetrate=44640,aresample=48000,highshelf=f=2600:g=-5,afade=t=in:d=0.01" -map_metadata -1 -ac 1 -c:a aac_at -b:a 96k "$OUT/burnt-$i.m4a"
  i=$((i+1))
done
