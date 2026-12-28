// M-159: the opening's films out of the live scene's own pictures, to make again whenever the people in it change. The sound stays the approved one.
//   host/opening/intro_fallback.mp4 (the TV's fallback), client/film/open.mp4 (the players' pages, without sound)
// Run: node tools/sound/open-film.mjs FRAMES_DIR   (needs ffmpeg)
//   FRAMES_DIR: f00000.jpg and on, 1280x720, 24 a second, held at each time on the TV's page, four players.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openingPlan } from '../../shared/opening.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), dir = resolve(process.argv[2]), film = ROOT + 'host/opening/intro_fallback.mp4';
const frames = Math.round(openingPlan(['alex', 'rada', 'marica', 'klax']).seconds * 24), there = readdirSync(dir).filter((f) => /^f\d{5}\.jpg$/.test(f)).length;
if (there !== frames) throw new Error(`${there} pictures, not ${frames}`);
const run = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args.map(String)], { stdio: 'inherit' });
const temp = mkdtempSync(join(tmpdir(), 'open-film-')), colour = 'out_color_matrix=bt709:out_range=tv', pictures = ['-framerate', 24, '-i', dir + '/f%05d.jpg'];
const x264 = ['-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-g', 48];
run(...pictures, '-i', film, '-map', '0:v', '-map', '1:a', '-vf', `scale=${colour}`, ...x264, '-crf', 20, '-c:a', 'copy', join(temp, 'tv.mp4'));
run(...pictures, '-vf', `scale=960:540:${colour}`, ...x264, '-an', '-crf', 27, ROOT + 'client/film/open.mp4');
renameSync(join(temp, 'tv.mp4'), film);
rmSync(temp, { recursive: true });
