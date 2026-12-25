#!/bin/bash
# M-125: the retro game's sounds, from Xer's Soundspack previews (private play only, like the rest). bash tools/arcade/sounds.sh
P="$HOME/Downloads/unity packs/Soundspack"; A="$P/arcade-previews-organized/ARCADE/FX/game-fx-"; G="$P/survival-previews-organized/FARMLIFE & HOUSING/DEBRIS/object-glass-"; O="$(dirname "$0")/../../shared/audio/arcade"
make() { ffmpeg -v error -y -i "$2" -ac 1 -ar 44100 -af "$3" -c:a aac -b:a "$4" -movflags +faststart "$O/$1.m4a"; }
# 120 beats a minute, 20 s that repeat (shared/arcade/sound.ts LOOP); no lows, so a phone's speaker carries it.
make tune "${A}level-music-09.mp3" "atrim=0.1:22.6,asetpts=PTS-STARTPTS,highpass=f=170,volume=-6dB" 80k
i=0; for it in open:retro-ui-button-single-01 shut:retro-ui-button-single-05 seen:8-bit-chiptune-glitch-fast-vibrato-short-03 caught:8-bit-chiptune-impact-03 hide:retro-ui-button-single-03; do
  make "${it%%:*}" "${A}${it#*:}.mp3" "silenceremove=start_periods=1:start_threshold=-50dB,volume=-3dB" 64k; done
make won "${A}points-count-01.mp3" "silenceremove=start_periods=1:start_threshold=-50dB,atrim=0:2.6,afade=t=out:st=2.2:d=0.4,volume=-3dB" 64k
make glass "${G}smash-debris-01.mp3" "silenceremove=start_periods=1:start_threshold=-50dB,volume=9dB,alimiter=limit=0.89:level=0" 80k
# The player's own scream when the fingers are there: the men's, and Rada's.
S="$P/all-humans-previews-organized/ALL HUMANS/Shout/human-shout-"
make scream "${S}scream-male-pain-01.mp3" "atrim=0.09:1.1,asetpts=PTS-STARTPTS,afade=t=out:st=0.69:d=0.22,volume=9dB,alimiter=limit=0.89:level=0" 80k
make scream-her "$P/all-humans-previews-organized/ALL HUMANS/Vocal/human-vocal-female-scream-horror-03.mp3" "silenceremove=start_periods=1:start_threshold=-35dB,atrim=0:1.02,afade=t=out:st=0.8:d=0.22,volume=4dB,alimiter=limit=0.89:level=0" 80k
