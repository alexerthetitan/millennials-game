// M-136: Xer had Sebi's high screech taken out of the whole game for good. A join with an older branch must not bring it back.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// Not in dist: an old build is no part of the game's source, and git leaves it out.
const ROOT = join(import.meta.dirname, '..'), GONE = 'sebi' + 'Screech';
const files = ['client', 'host', 'server', 'shared', 'public', 'tests', 'tools/snatch', 'tools/scares', 'tools/sebi']
  .flatMap((dir) => readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && !/[\\/](node_modules|dist)([\\/]|$)/.test(f.parentPath)).map((f) => join(f.parentPath, f.name));

test('nothing in the game names the screech, and its file is gone', () => {
  assert.deepEqual(files.filter((f) => f.includes(GONE)), []);
  assert.deepEqual(files.filter((f) => /\.(ts|js|json|html|css|py|sh)$/.test(f) && readFileSync(f, 'utf8').includes(GONE)), []);
});

test('the mixes that held it are not the old ones', () => {
  const old: Record<string, string> = {
    'shared/audio/sfx/omenHit.m4a': '2d777848e5d79389',
    'shared/audio/horror/hit.m4a': '9eaf6dddc88eb6a3',
    'host/losing/audio/visit.m4a': 'e70e19134a0797b3',
    'host/losing/lose_cutscene.mp4': '306fc497c69f82c0',
    'shared/snatch/sound/alex-1.m4a': '2536f47673b290d4',
    'shared/snatch/sound/alex-2.m4a': 'ddfb089fc59e7220',
    'shared/snatch/sound/alex-3.m4a': '9e09bfdd2cac029f',
    'shared/snatch/sound/alex-4.m4a': '9adb837f11d2c24d',
    'shared/snatch/sound/klax-1.m4a': '0484ed8ba9373284',
    'shared/snatch/sound/klax-2.m4a': '5d4cb5ea6be199f5',
    'shared/snatch/sound/klax-3.m4a': '4f3a41347661790b',
    'shared/snatch/sound/klax-4.m4a': '4d573250b4e99f97',
    'shared/snatch/sound/marica-1.m4a': '89792f81d2773e16',
    'shared/snatch/sound/marica-2.m4a': 'f98070b06e5da9cf',
    'shared/snatch/sound/marica-3.m4a': '3ecacbea3446896c',
    'shared/snatch/sound/marica-4.m4a': 'a30e44cb75d1fd7a',
    'shared/snatch/sound/rada-1.m4a': '42b7f5a8ef4ef70e',
    'shared/snatch/sound/rada-2.m4a': 'dd1056aba3fb16e5',
    'shared/snatch/sound/rada-3.m4a': '4e3c91b703a94a0f',
    'shared/snatch/sound/rada-4.m4a': '68eba6ef6142280d',
  };
  for (const [path, hash] of Object.entries(old)) assert.notEqual(createHash('sha256').update(readFileSync(join(ROOT, path))).digest('hex').slice(0, 16), hash, path + ' holds the screech again');
});
