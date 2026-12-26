// M-078: the TV's cameras in act 3 have a weak light of their own; phones, acts 1-2, the win scene and ?look=old do not.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { rooms } from '../shared/level/apartment.ts';
import { CAMERA, feeds, feedView } from '../shared/level/cameras.ts';
import { createKeyLight, NIGHT_LIGHT } from '../shared/level/keylight.ts';
import { BOUNCE, CAMERA_LIT, CAMERA_LOOK, cameraNight, flicker, HORROR_LOOK, lampsOn, leafLight, roomLight, setCameras, setCleanFloor, setLook, setOldLook, setTheme, steadiness, TONE, watched } from '../shared/level/look.ts';

const all = rooms.map(({ id }) => id), curve = () => roomLight('living').curve.value, cap = () => roomLight('living').cap.value;

test('M-078: only the TV lifts its night, and only in act 3', () => {
  try {
    setCameras(false); setLook(true, all);
    assert.deepEqual([cameraNight(), curve()], [false, HORROR_LOOK.curve], 'a phone');
    setCameras(true); setLook(false, all);
    assert.deepEqual([cameraNight(), curve(), TONE.value], [false, 1, 1], 'acts 1-2, lamps off');
    setLook(true, all);
    assert.deepEqual([cameraNight(), curve()], [true, CAMERA_LOOK.curve]);
    assert.ok(cap() > 0, 'the windows stay down');
    setCleanFloor(true);
    assert.ok(cap() > 0 && curve() === CAMERA_LOOK.curve, 'floor 23 too');
    setCleanFloor(false);
    setLook(true, []);
    // M-115a: the lamps' bake under the night grade was white walls: held down as well.
    assert.deepEqual([watched('living'), lampsOn('living'), curve(), cap(), leafLight()], [false, true, CAMERA_LIT.curve, CAMERA_LIT.cap, CAMERA_LIT.doors], 'the fuse is in, or the ending begins');
    setCameras(false); setLook(true, []);
    assert.deepEqual([lampsOn('living'), curve(), cap(), leafLight()], [false, HORROR_LOOK.curve, 0, 0], 'not on a phone');
    setCameras(true); setLook(true, all);
    assert.equal(leafLight(), 0, 'dark again: the film pictures too');
    setLook(true, all.filter((id) => id !== 'living'));
    setTheme('bunica');
    const lit = roomLight('living').tint.value.r;
    setCameras(false); setLook(true);
    assert.equal(roomLight('living').tint.value.r, lit, 'Bunica\'s lamp is as bright as ever');
    setTheme(undefined); setCameras(true);
    setLook(true, all, false);
    assert.deepEqual([cameraNight(), curve(), cap()], [false, HORROR_LOOK.curve, 0], 'the win scene');
    setLook(true, all); setOldLook(true);
    assert.deepEqual([cameraNight(), curve()], [false, HORROR_LOOK.curve], '?look=old');
  } finally { setTheme(undefined); setOldLook(false); setCleanFloor(false); setCameras(false); setLook(false, []); }
});

test('M-078: the camera\'s light comes from behind it, a torch keeps most of it, and it fails with the room', () => {
  const lamp = createKeyLight(new THREE.Scene(), false), feed = feedView(feeds[0], 3);
  try {
    setCameras(true); setLook(true, all);
    lamp.aim(feed.id, false);
    assert.equal(BOUNCE.level.value, 0);
    lamp.watch(feed, CAMERA.height, 1);
    const { x, z } = BOUNCE.at.value;
    assert.ok((feed.tx - feed.x) * (x - feed.x) + (feed.tz - feed.z) * (z - feed.z) < 0, 'behind the camera');
    lamp.torch({ x: 9, z: 3, yaw: 0 }, 1, false);
    assert.ok(Math.abs(BOUNCE.level.value - NIGHT_LIGHT.level * NIGHT_LIGHT.torch) < 1e-9);
    assert.deepEqual([BOUNCE.at.value.x, BOUNCE.at.value.z], [x, z]);
    lamp.aim(feed.id, false);
    lamp.torch({ x: 9, z: 3, yaw: 0 }, 1, false);
    assert.ok(BOUNCE.level.value > 0 && BOUNCE.at.value.x !== x, 'alone, a torch lights the room as before');
    flicker('living', .15);
    assert.deepEqual([steadiness('living'), steadiness('hall')], [.15, 1]);
    flicker(undefined, 1);
    setTheme('gore', .4);
    assert.equal(steadiness('living'), .4);
  } finally { setTheme(undefined); flicker(undefined, 1); lamp.aim(undefined); lamp.dispose(); setCameras(false); setLook(false, []); }
});
