#!/bin/sh
# M-192: the two tunes of M-126 (5.2 s each, its 8 beats) one after the other: 1 2 1 (15.6 s), and 2 1 2 up to where the saxophone breaks
# (12.9 s, then saxSquawk). Run once, on M-126's files: tools/sax/long.sh FOLDER_WITH_THE_SHORT_ONES (saxTune1.m4a, saxTune2.m4a)
set -e
join() {
  ffmpeg -v error -y -i "$1" -i "$2" -i "$1" -filter_complex "[0]afade=t=out:st=5.2:d=0.12[a];[1]afade=t=out:st=5.2:d=0.12,adelay=5200:all=1[b];[2]adelay=10400:all=1[c];[a][b][c]amix=inputs=3:normalize=0:duration=longest$3" -ac 1 -ar 48000 -c:a aac -b:a 96k "$4"
}
join "$1/saxTune1.m4a" "$1/saxTune2.m4a" "" shared/audio/sfx/saxTune1.m4a
join "$1/saxTune2.m4a" "$1/saxTune1.m4a" ",atrim=end=12.95,afade=t=out:st=12.87:d=0.08" shared/audio/sfx/saxTune2.m4a
