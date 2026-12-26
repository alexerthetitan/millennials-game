#!/bin/bash
# M-125: the retro game's sounds, from Xer's Soundspack previews (private play only, like the rest). bash tools/arcade/sounds.sh
P="$HOME/Downloads/unity packs/Soundspack"; A="$P/arcade-previews-organized/ARCADE/FX/game-fx-"; G="$P/survival-previews-organized/FARMLIFE & HOUSING/DEBRIS/object-glass-"; O="$(dirname "$0")/../../shared/audio/arcade"
make() { ffmpeg -v error -y -i "$2" -ac 1 -ar 44100 -af "$3" -c:a aac -b:a "$4" -movflags +faststart "$O/$1.m4a"; }
# 120 beats a minute, 20 s that repeat (shared/arcade/sound.ts LOOP); no lows, so a phone's speaker carries it.
make tune "${A}level-music-09.mp3" "atrim=0.1:22.6,asetpts=PTS-STARTPTS,highpass=f=170,volume=-6dB" 80k
i=0; for it in open:retro-ui-button-single-01 shut:retro-ui-button-single-05 caught:8-bit-chiptune-impact-03 hide:retro-ui-button-single-03; do
  make "${it%%:*}" "${A}${it#*:}.mp3" "silenceremove=start_periods=1:start_threshold=-50dB,volume=-3dB" 64k; done
# Xer (2026-12-26): nothing shrill, anywhere. The two that were high go down: two octaves, as long as before.
lower() { ffmpeg -v error -y -i "$2" -ac 1 -ar 44100 -af "silenceremove=start_periods=1:start_threshold=-50dB,aresample=44100,asetrate=11025,aresample=44100,atempo=2,atempo=2,$3" -c:a aac -b:a 64k -movflags +faststart "$O/$1.m4a"; }
lower seen "${A}8-bit-chiptune-glitch-fast-vibrato-short-03.mp3" "lowpass=f=1400,volume=-4dB"
lower won "${A}points-count-01.mp3" "atrim=0:2.6,afade=t=out:st=2.2:d=0.4,lowpass=f=1500,volume=-1dB"
# The glass: M-116's low hit under a short hard crack of wood; the glass itself only falls, dull and quiet, a moment later. Nothing over 1.5 kHz to speak of.
W="$(find "$P" -name destruction-wood-big-break-hard-01.mp3 | head -1)"; H="$(dirname "$0")/../../shared/audio/horror/hit.m4a"
ffmpeg -v error -y -i "$H" -i "$W" -i "${G}smash-debris-02.mp3" -filter_complex "[0:a]aformat=channel_layouts=mono:sample_rates=44100,atrim=0:1.7,lowpass=f=1500,lowpass=f=1500,volume=2dB[h];[1:a]aformat=channel_layouts=mono:sample_rates=44100,silenceremove=start_periods=1:start_threshold=-40dB,atrim=0:0.6,afade=t=out:st=0.25:d=0.35,lowpass=f=1300,lowpass=f=1300,volume=4dB[w];[2:a]aformat=channel_layouts=mono:sample_rates=44100,silenceremove=start_periods=1:start_threshold=-40dB,lowpass=f=700,lowpass=f=700,lowpass=f=700,volume=-8dB,adelay=70[g];[h][w][g]amix=inputs=3:normalize=0:duration=longest,atrim=0:1.7,afade=t=out:st=1.1:d=0.6,alimiter=limit=0.85:level=0" -ac 1 -ar 44100 -c:a aac -b:a 96k -movflags +faststart "$O/glass.m4a"
# With the black fingers, very quietly: several voices whispering at once, five semitones lower than they were and one of them backwards, so that
# nobody can make out a word; no hiss. There from the first moment, full for as long as the fingers are, then gone over 1.8 s.
C="$(find "$P" -name cinematic-horror-creepy-whispers-corridor-02.mp3 | head -1)"; D="$(find "$P" -name cinematic-horror-creepy-whispers-corridor-01.mp3 | head -1)"; M="$(find "$P" -name human-crowd-male-crowd-whispering-01.mp3 | head -1)"
low="aformat=channel_layouts=mono:sample_rates=44100,asetrate=33000,aresample=44100"
ffmpeg -v error -y -ss 0.8 -t 2.5 -i "$C" -ss 1 -t 2.5 -i "$D" -ss 2 -t 2.5 -i "$M" -filter_complex "[0:a]$low[a];[1:a]$low,areverse,volume=2dB[b];[2:a]$low,highpass=f=180,volume=1dB[c];[a][b][c]amix=inputs=3:normalize=0,lowpass=f=1500,lowpass=f=1500,acompressor=threshold=-30dB:ratio=4:attack=5:release=80,atrim=0:2.5,afade=t=in:d=0.015,afade=t=out:st=0.7:d=1.8:curve=qsin,volume=9dB" -ac 1 -ar 44100 -c:a aac -b:a 80k -movflags +faststart "$O/whisper.m4a"
