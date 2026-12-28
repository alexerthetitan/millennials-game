import { CHARACTERS } from '../../shared/constants.ts';
import { createFace } from '../../shared/characters/face.ts';
import { MOOD_TABLE } from '../../shared/players/moods.ts';
import { CUTS } from '../../shared/vermin.ts';

// Pre-roll the washer at the same fixed cadence as the film. Seeking never rolls
// the game's random generator again. The new close-up starts on the hall cut.
export function current(rig, fps, count) {
  const face = createFace(rig.model, CHARACTERS.indexOf('alex') + 1);
  const start = Math.round(CUTS.hall * fps);
  const frames = [];
  for (let i = 0; i < start + count; i++) {
    if (i === 0 || i === Math.round(CUTS.leap * fps)) {
      const row = (i === 0 ? MOOD_TABLE.washer : MOOD_TABLE.rat)[0];
      face.setMood(row.mood, row.strength, 0, row.pace);
    }
    face.update(1 / fps);
    if (i >= start) frames.push(rig.read());
  }
  return frames;
}

// M-159 wire format. Head is held still in this comparison. The eye angles
// are resolved to Alex's measured look morphs in the solver, never eye bones.
export function player({ range, shapes, fps, data }) {
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  const stride = range.length, count = bytes.length / stride;
  if (stride !== shapes.length + 5 || !Number.isInteger(count) || count < 2) throw Error('Invalid track');
  function sample(seconds) {
    const t = Math.max(0, Math.min(count - 1, seconds * fps));
    const i = Math.min(count - 2, Math.floor(t)), weight = t - i;
    const values = range.map(([low, span], channel) => {
      const j = stride * i + channel;
      return low + span * (bytes[j] + weight * (bytes[j + stride] - bytes[j])) / 255;
    });
    return { head: values.slice(0, 3), eyes: values.slice(3, 5),
      shapes: Object.fromEntries(shapes.map((name, j) => [name, values[j + 5]])) };
  }
  return { fps, count, sample };
}
