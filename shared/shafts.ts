// M-146: the windows' light stands in the room as a soft wedge: by day the grey sky's, in act 3 the moon's. Each window has one
// slanted box, and a pixel adds up how much light its ray goes through, so there is no step in it. Laptops and the TV do that in
// the finished picture, up to what stands in the way (gpu/air.ts, the same sums); a phone, which has no depth to read, on the box
// itself. Numbers only at the flip.
import * as THREE from 'three';
import { balconyDoorway, windows, type RoomId } from './level/apartment.ts';
import { LIGHT } from './level/lighting.ts';
import { AIR } from './level/look.ts';

export const SHAFTS = {
  /** How far in and how far down it goes by there, metres; how many times a ray is looked at. */
  reach: 2.7, fall: 1.35, steps: 8,
  /** What the kitchen's blind lets through when it is down. */
  blind: .35,
  /** In the dust. */
  dust: { day: .5, night: .12 },
  /** Its light for each metre looked through: `level` before the picture's tone (laptop, TV), `shown` as a phone puts it on: none by
   *  day, it was hardly seen there and ended in a line on Marică's bed. `away`: what is left of it with the window straight behind
   *  the eye (M-148): dust sends light on, hardly back, and a black sofa seen from the window lay in a thick grey haze. */
  day: { colour: '#dfe9f5', level: .4, shown: 0, away: .04 }, night: { colour: '#8fb0ea', level: .11, shown: .26, away: 1 },
} as const;

const flat = windows.map(({ box }) => box.x), middle = (Math.min(...flat) + Math.max(...flat)) / 2;
/** The glass of each window: the wall's inner face, which way is in, from where to where. */
export const panes = windows.map(({ room, box, sill, top }) => {
  const inward = box.x > middle ? -1 : 1;
  // Sebi's is on the shut balcony: its light ends at the wall between that and his room.
  const reach = room === 'sebi' ? Math.abs(balconyDoorway.x - box.x - box.w) : SHAFTS.reach;
  return { room: room as RoomId, inward, reach, fall: SHAFTS.fall * reach / SHAFTS.reach, x: inward < 0 ? box.x : box.x + box.w, z0: box.z + .07, z1: box.z + box.d - .07, sill: sill + .07, top: top - .07 };
});
type Pane = (typeof panes)[number];

/** The box's own axes: across the room from the glass (0 to 1), up and along the wall (-1 to 1); it leans down. */
function lean(p: Pane) {
  const tall = (p.top - p.sill) / 2, half = (p.z1 - p.z0) / 2;
  return new THREE.Matrix4().set(p.inward * p.reach, 0, 0, p.x + p.inward * .02, -p.fall, tall, 0, (p.sill + p.top) / 2, 0, 0, half, (p.z0 + p.z1) / 2, 0, 0, 0, 1);
}

/** Which way a window's light goes, in the room. */
const travel = (p: Pane) => new THREE.Vector3(p.inward * p.reach, -p.fall, 0).normalize();

/** How much of a window's light is at a place: 0 to 1. */
export function inShaft(p: Pane, x: number, y: number, z: number) {
  const deep = (x - p.x) * p.inward / p.reach;
  if (deep <= 0 || deep >= 1) return 0;
  const up = (y - (p.sill + p.top) / 2 + deep * p.fall) / ((p.top - p.sill) / 2), side = (z - (p.z0 + p.z1) / 2) / ((p.z1 - p.z0) / 2);
  return Math.max(0, 1 - up * up) ** 2 * Math.max(0, 1 - side * side) ** 2 * (1 - deep) ** 2;
}

/** What a wall on WebGPU reads (scene.userData.air). `into`: from the room to each window's own box; `level`: 0 where the picture has none. */
export interface Air { into: THREE.Matrix4[]; level: number[]; light: THREE.Color; /** Which way each goes, and `away` of SHAFTS now. */ travel: THREE.Vector3[]; away: number; /** Walls that draw it: then no boxes. */ walls: number }

/** One for all windows. `shown`: the light a phone puts on, which has its tone already. `tv`: a picture that gets its tone later. */
function airMaterial(shown: THREE.Color, away: { value: number }, tv: boolean) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.airLight = { value: shown };
    shader.uniforms.airAway = away;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vEye; varying vec3 vWay; varying vec3 vTravel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vEye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; vWay = ( modelMatrix * vec4( position, 1.0 ) ).xyz - cameraPosition; vTravel = normalize( modelMatrix[ 0 ].xyz );');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vEye; varying vec3 vWay; varying vec3 vTravel; uniform vec3 airLight; uniform float airAway;')
      .replace('#include <tonemapping_fragment>', '')
      .replace('#include <colorspace_fragment>', `{
	vec3 ray = vAt - vEye, one = 1.0 / ( ray + 1e-6 );
	vec3 a = ( vec3( 0.0, - 1.0, - 1.0 ) - vEye ) * one, b = ( 1.0 - vEye ) * one, in3 = min( a, b );
	float from = clamp( max( in3.x, max( in3.y, in3.z ) ), 0.0, 1.0 ), sum = 0.0;
	for ( int i = 0; i < ${SHAFTS.steps}; i ++ ) {
		vec3 p = vEye + ray * mix( from, 1.0, ( float( i ) + 0.5 ) / ${SHAFTS.steps}.0 );
		vec2 s = max( vec2( 0.0 ), 1.0 - p.yz * p.yz );
		float d = clamp( 1.0 - p.x, 0.0, 1.0 );
		sum += s.x * s.x * s.y * s.y * d * d;
	}
	float against = 0.5 - 0.5 * dot( normalize( vWay ), vTravel );
	sum *= mix( airAway, 1.0, against * against );
	// A grain of less than one level hides the steps of a dark picture.
	float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
	gl_FragColor = vec4( airLight * sum / ${SHAFTS.steps}.0 * ( 1.0 - from ) * length( vWay )${tv ? '' : ' + grain / 255.0'}, 1.0 );
}`);
  };
  material.customProgramCacheKey = () => tv ? 'm146-air-tv' : 'm146-air';
  return material;
}

/** `tv`: the page of the room cameras. */
export function createShafts(tv: boolean) {
  const group = new THREE.Group(), shown = new THREE.Color(), away = { value: 1 }, box = new THREE.BoxGeometry(1, 2, 2).translate(.5, 0, 0), material = airMaterial(shown, away, tv);
  // The kitchen's own: its blind.
  const behind = new THREE.Color(), dim = airMaterial(behind, away, tv);
  group.name = 'shafts';
  const air: Air = { into: panes.map((pane) => lean(pane).invert()), level: panes.map(() => 0), light: new THREE.Color(), travel: panes.map(travel), away: 1, walls: 0 };
  const beams = panes.map((pane) => {
    const mesh = new THREE.Mesh(box, pane.room === 'kitchen' ? dim : material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(lean(pane));
    mesh.visible = false;
    mesh.renderOrder = 3;
    group.add(mesh);
    return mesh;
  });
  let night = false, blind: number = SHAFTS.blind;
  return {
    group, air,
    /** What the next picture shows: `rooms`, none given: all. `gain`: 1, or less where the page shows the night darker. `rolled`: how far the kitchen's blind is up, 0 to 1. */
    show(horror: boolean, gain: number, rooms?: ReadonlySet<RoomId>, rolled = 0) {
      night = horror;
      blind = SHAFTS.blind + (1 - SHAFTS.blind) * rolled;
      const from = night ? SHAFTS.night : SHAFTS.day;
      air.away = away.value = LIGHT.haze.value ? from.away : 1;
      air.light.set(from.colour);
      shown.set(from.colour);
      if (tv) shown.multiplyScalar(from.level * gain * AIR.value);
      else shown.convertLinearToSRGB().multiplyScalar(from.shown * gain * AIR.value);
      behind.copy(shown).multiplyScalar(blind);
      panes.forEach((pane, i) => {
        const on = AIR.value > 0 && (!rooms || rooms.has(pane.room));
        air.level[i] = on ? from.level * gain * AIR.value * (pane.room === 'kitchen' ? blind : 1) : 0;
        beams[i].visible = on && from.shown > 0 && !air.walls;
      });
    },
    /** For the dust around an eye in `room`. */
    at(room: RoomId | undefined) {
      const pane = panes.find((p) => p.room === room), share = SHAFTS.dust[night ? 'night' : 'day'] * (room === 'kitchen' ? blind : 1);
      return pane && ((x: number, y: number, z: number) => inShaft(pane, x, y, z) * share);
    },
    /** A phone's mirror gets its tone later than the page: no boxes in it. */
    reflect(on: boolean) { group.visible = on; },
    dispose() { box.dispose(); material.dispose(); dim.dispose(); },
  };
}
