#!/bin/sh
# M-159: the new ending's song in one piece, and Sebi's cries as he burns. party.sh SONG.mp3 SOUNDSPACK_SHOUT_DIR OUTDIR (needs macOS ffmpeg)
# The song's file begins at second 6 of the ending. Song 41 s at 6, 42 at 7, on to 56 at 21: until 10 as it comes through the walls, opening
# little by little. Then 7.246 s of it in 7 s, and from 28 on, 12 beats further, its strongest part: 68.7 to 86.5. On the beat all through.
set -e
SONG="$1"; SHOUT="$2"; OUT="$3"
ffmpeg -v error -y -i "$SONG" -filter_complex "[0:a]aresample=44100,asplit=5[a][b][c][d][e];
[a]atrim=41:45.06,asetpts=PTS-STARTPTS,pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1,lowpass=f=420,lowpass=f=420,volume=1.5,afade=t=in:d=1.2:curve=qsin,afade=t=out:st=1.4:d=2.2:curve=qsin[m];
[b]atrim=41:45.06,asetpts=PTS-STARTPTS,pan=stereo|c0=0.6*c0+0.4*c1|c1=0.4*c0+0.6*c1,lowpass=f=900,lowpass=f=900,volume=1.2,afade=t=in:st=1.4:d=2.2:curve=qsin,afade=t=out:st=3.93:d=0.12[n];
[c]atrim=44.93:56.04,asetpts=PTS-STARTPTS,afade=t=in:d=0.12,afade=t=out:st=11.07:d=0.04,adelay=3930:all=1[o];
[d]atrim=56:63.30,asetpts=PTS-STARTPTS,atempo=1.03517,afade=t=in:d=0.04,afade=t=out:st=6.98:d=0.06,adelay=15000:all=1[p];
[e]atrim=68.68:86.5,asetpts=PTS-STARTPTS,afade=t=in:d=0.06,adelay=21980:all=1[q];
[m][n][o][p][q]amix=inputs=5:normalize=0:duration=longest,atrim=0:39.65,alimiter=limit=0.97:level=0[x]" -map "[x]" -map_metadata -1 -c:a aac_at -b:a 160k "$OUT/party-song.m4a"
# A man's cries, a little lower than recorded, without the edge above 2.6 kHz.
i=1
for n in 05 04 06; do
  ffmpeg -v error -y -i "$SHOUT/human-shout-scream-male-pain-$n.mp3" -af "aresample=48000,asetrate=44640,aresample=48000,highshelf=f=2600:g=-5,afade=t=in:d=0.01" -map_metadata -1 -ac 1 -c:a aac_at -b:a 96k "$OUT/burnt-$i.m4a"
  i=$((i+1))
done
