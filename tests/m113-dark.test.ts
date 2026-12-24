import test from 'node:test';
import assert from 'node:assert/strict';
import { EYES_NIGHT, eyesNight, roomLight, setCameras, setLook, setWatching } from '../shared/level/look.ts';

const DARK = ['living', 'hall'], gain = (id: 'living' | 'kitchen') => roomLight(id).tint.value.r;
/** The living room's light with `room` left of it, for whoever looks. */
function light(room: number, horror: boolean) {
  EYES_NIGHT.room = room;
  setLook(horror, DARK);
  return gain('living');
}

test('M-113: only a player in act 3 gets less light without the torch', () => {
  const was = { ...EYES_NIGHT };
  try {
    assert.equal(light(.5, true), light(1, true) / 2, 'a dark room');
    light(.5, true);
    const lit = gain('kitchen');
    light(1, true);
    assert.equal(lit, gain('kitchen'), 'not a room whose lamps are on (the fuse)');
    assert.equal(light(.5, false), light(1, false), 'nothing before 16 °C');
    assert.equal(eyesNight('stairs'), 1);
    setCameras(true);
    assert.equal(light(.5, true), light(1, true), 'not the TV');
    setCameras(false);
    setWatching(true);
    assert.equal(light(.5, true), light(1, true), 'not a ghost');
  } finally {
    setCameras(false); setWatching(false); Object.assign(EYES_NIGHT, was); setLook(false, []);
  }
});
