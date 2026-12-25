// M-125: the pixel scare's clip and the turn in the real game (logs/m125/turn.ts) as one. node tools/arcade/join.mjs OUT CLIP FRAMES
import { execFileSync } from 'node:child_process';
const [out, clip, frames] = process.argv.slice(2), repo = new URL('../..', import.meta.url).pathname;
const H = '/Users/xer/Downloads/unity packs/Soundspack/all-humans-previews-organized/ALL HUMANS/';
// Seconds: CUT, where the dead screen ends; the rest as T in turn.ts.
const CUT = 22.9, SCREAM = 1.42, GONE = 1.72, LONG = 4.2;
const sounds = [
  // The pixel game's own track, its last glass still falling.
  { f: clip, at: 0, cut: `atrim=0:${CUT + .6},afade=t=out:st=${CUT}:d=0.6,`, db: 0 },
  // The scream breaks off once there is nothing to scream at.
  { f: H + 'Shout/human-shout-scream-male-pain-01.mp3', at: CUT + SCREAM, cut: 'atrim=0.09:1.1,asetpts=PTS-STARTPTS,afade=t=out:st=0.78:d=0.22,', db: 9 },
  { f: repo + 'shared/audio/horror/hit.m4a', at: CUT + SCREAM - .12, cut: '', db: -6 },
  { f: H + 'Breath/human-breath-male-constricted-01.mp3', at: CUT + GONE + 1, cut: 'atrim=0:1.4,afade=t=out:st=1:d=0.4,', db: -2 },
];
const filter = `[0:v]trim=0:${CUT},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[v0];[1:v]format=yuv420p,setsar=1,setpts=PTS-STARTPTS[v1];[v0][v1]concat=n=2:v=1:a=0[v];`
  + sounds.map((it, i) => `[${i + 2}:a]${it.cut}asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${it.db}dB,adelay=${Math.round(it.at * 1000)}:all=1[a${i}]`).join(';') + ';'
  + sounds.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${sounds.length}:normalize=0:duration=longest,alimiter=limit=.89:level=0,atrim=0:${CUT + LONG}[a]`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-framerate', '30', '-i', frames + '/%05d.jpg', ...sounds.flatMap((it) => ['-i', it.f]), '-filter_complex', filter, '-map', '[v]', '-map', '[a]', '-r', '30', '-c:v', 'libx264', '-crf', '17', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { stdio: 'inherit' });
