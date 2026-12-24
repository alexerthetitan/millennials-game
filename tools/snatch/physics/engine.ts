// Physics as looks (JoltPhysics.js, single-threaded WASM). The server keeps every rule: this only decides how a leaf, a
// drawer, a thing on the floor or a falling body gets to where the snapshot says it is. Nothing here is ever sent back.
import type JoltModule from 'jolt-physics/wasm';
import * as THREE from 'three';

type J = Awaited<ReturnType<typeof JoltModule>>;
export type Body = InstanceType<J['Body']>;
export type Shape = InstanceType<J['Shape']>;
type Constraint = InstanceType<J['Constraint']>;
export interface Box { x: number; y: number; z: number; w: number; h: number; d: number }

/** Who touches whom. People are kinematic ghosts of the snapshot's players: they push loose things, nothing pushes them. */
export const LAYER = { still: 0, leaf: 1, loose: 2, person: 3, body: 4 } as const;
const TOUCH: [number, number][] = [[0, 2], [0, 4], [1, 2], [1, 4], [2, 2], [2, 3], [2, 4], [4, 4]];
const STEP = 1 / 60, MOST_STEPS = 4;

/** `wasm`: where the .wasm file is served from. */
export async function createPhysics(load: typeof JoltModule, wasm: string) {
  const jolt = await load({ locateFile: () => wasm });
  const settings = new jolt.JoltSettings();
  // A flat, a handful of moving things: small pools instead of the library's defaults (10240 bodies).
  settings.mMaxBodies = 512; settings.mMaxBodyPairs = 1024; settings.mMaxContactConstraints = 512; settings.mMaxWorkerThreads = 0;
  const pairs = new jolt.ObjectLayerPairFilterTable(5);
  for (const [a, b] of TOUCH) pairs.EnableCollision(a, b);
  const broad = new jolt.BroadPhaseLayerInterfaceTable(5, 2), low = new jolt.BroadPhaseLayer(0), high = new jolt.BroadPhaseLayer(1);
  for (let i = 0; i < 5; i++) broad.MapObjectToBroadPhaseLayer(i, i ? high : low);
  settings.mObjectLayerPairFilter = pairs;
  settings.mBroadPhaseLayerInterface = broad;
  settings.mObjectVsBroadPhaseLayerFilter = new jolt.ObjectVsBroadPhaseLayerFilterTable(broad, 2, pairs, 5);
  const world = new jolt.JoltInterface(settings);
  jolt.destroy(settings); jolt.destroy(low); jolt.destroy(high);
  const system = world.GetPhysicsSystem(), bodies = system.GetBodyInterface();
  // Things may sink 2 cm into each other by default; 4 mm is what an eye forgives.
  const fine = system.GetPhysicsSettings();
  fine.mPenetrationSlop = .004;
  system.SetPhysicsSettings(fine);
  // Reused for every call into the WASM side: new Vec3() there is a leak unless destroyed.
  const v = new jolt.Vec3(0, 0, 0), r = new jolt.RVec3(0, 0, 0), q = new jolt.Quat(0, 0, 0, 1);
  const vec = (p: THREE.Vector3Like) => { v.Set(p.x, p.y, p.z); return v; };
  const pos = (p: THREE.Vector3Like) => { r.Set(p.x, p.y, p.z); return r; };
  const quat = (p: THREE.QuaternionLike) => { q.Set(p.x, p.y, p.z, p.w); return q; };

  interface Linked { body: Body; at: THREE.Vector3; turn: THREE.Quaternion; wasAt: THREE.Vector3; wasTurn: THREE.Quaternion; ran: boolean }
  const linked = new Set<Linked>();
  const before = new Set<(dt: number) => void>();
  let rest = 0, spent = 0;

  function box(w: number, h: number, d: number): Shape {
    const half = new jolt.Vec3(w / 2, h / 2, d / 2), shape = new jolt.BoxShape(half, Math.min(.01, w / 4, h / 4, d / 4));
    jolt.destroy(half);
    return shape;
  }
  /** The tightest solid around some points. */
  function hull(points: THREE.Vector3Like[]): Shape {
    const s = new jolt.ConvexHullShapeSettings();
    for (const q of points) s.mPoints.push_back(vec(q));
    s.mMaxConvexRadius = .005;
    const shape = s.Create().Get();
    shape.AddRef();
    jolt.destroy(s);
    return shape;
  }
  /** Several boxes in one body (a tray with its rim), each around its own middle. */
  function boxes(list: { at: [number, number, number]; size: [number, number, number] }[]): Shape {
    const all = new jolt.StaticCompoundShapeSettings(), none = new jolt.Quat(0, 0, 0, 1);
    for (const { at, size } of list) { vec({ x: at[0], y: at[1], z: at[2] }); all.AddShapeShape(v, none, box(...size), 0); }
    const shape = all.Create().Get();
    shape.AddRef();
    jolt.destroy(all); jolt.destroy(none);
    return shape;
  }

  function add(shape: Shape, at: THREE.Vector3Like, turn: THREE.QuaternionLike, o: { layer: number; mass?: number; friction?: number; bounce?: number; kinematic?: boolean; damp?: number; spin?: number }) {
    const still = o.layer === LAYER.still;
    const s = new jolt.BodyCreationSettings(shape, pos(at), quat(turn),
      still ? jolt.EMotionType_Static : o.kinematic ? jolt.EMotionType_Kinematic : jolt.EMotionType_Dynamic, o.layer);
    s.mFriction = o.friction ?? .6; s.mRestitution = o.bounce ?? .15;
    s.mLinearDamping = o.damp ?? .05; s.mAngularDamping = o.spin ?? .1;
    if (o.mass) { s.mOverrideMassProperties = jolt.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = o.mass; }
    const body = bodies.CreateBody(s);
    jolt.destroy(s);
    bodies.AddBody(body.GetID(), still ? jolt.EActivation_DontActivate : jolt.EActivation_Activate);
    return body;
  }

  /** A body whose pose the pictures want: the last two steps, blended by `pose()`. */
  function link(body: Body): Linked {
    const it = { body, at: new THREE.Vector3(), turn: new THREE.Quaternion(), wasAt: new THREE.Vector3(), wasTurn: new THREE.Quaternion(), ran: true };
    read(it); it.wasAt.copy(it.at); it.wasTurn.copy(it.turn);
    linked.add(it);
    return it;
  }
  function read(it: Linked) {
    const p = it.body.GetPosition(), t = it.body.GetRotation();
    it.at.set(p.GetX(), p.GetY(), p.GetZ());
    it.turn.set(t.GetX(), t.GetY(), t.GetZ(), t.GetW());
  }
  function pose(it: Linked, at: THREE.Vector3, turn: THREE.Quaternion) {
    const k = rest / STEP;
    at.lerpVectors(it.wasAt, it.at, k);
    turn.slerpQuaternions(it.wasTurn, it.turn, k);
  }

  /** Once a frame, with the seconds since the last one. Does nothing at all while everything sleeps. */
  function update(dt: number) {
    const from = performance.now();
    rest += Math.min(dt, STEP * MOST_STEPS);
    while (rest >= STEP) {
      rest -= STEP;
      for (const run of before) run(STEP);
      if (!system.GetNumActiveBodies(jolt.EBodyType_RigidBody)) { for (const it of linked) if (it.ran) { it.wasAt.copy(it.at); it.wasTurn.copy(it.turn); it.ran = false; } continue; }
      for (const it of linked) { it.wasAt.copy(it.at); it.wasTurn.copy(it.turn); }
      world.Step(STEP, 1);
      for (const it of linked) if ((it.ran = it.body.IsActive())) read(it);
    }
    spent = performance.now() - from;
  }

  return {
    jolt, world, system, bodies, vec, pos, quat, box, boxes, hull, add, link, pose, update, before,
    unlink(it: Linked) { linked.delete(it); },
    remove(body: Body) { const id = body.GetID(); bodies.RemoveBody(id); bodies.DestroyBody(id); },
    fixed: (box: Box) => add(boxShape(box), { x: box.x + box.w / 2, y: box.y + box.h / 2, z: box.z + box.d / 2 }, { x: 0, y: 0, z: 0, w: 1 }, { layer: LAYER.still, friction: .7 }),
    join(c: Constraint) { system.AddConstraint(c); return c; },
    part(c: Constraint) { system.RemoveConstraint(c); },
    /** For the frame counter: milliseconds of the last update, bodies awake, bytes of the WASM heap. */
    get stats() { return { ms: spent, awake: system.GetNumActiveBodies(jolt.EBodyType_RigidBody), all: system.GetNumBodies(), heap: jolt.HEAPU8.length, used: jolt.HEAPU8.length - world.sGetFreeMemory() }; },
  };
  function boxShape(b: Box) { return box(b.w, b.h, b.d); }
}
export type Physics = Awaited<ReturnType<typeof createPhysics>>;
export type Link = ReturnType<Physics['link']>;
