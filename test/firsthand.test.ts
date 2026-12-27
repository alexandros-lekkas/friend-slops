/** What a survivor's hands do in his own view: the punch, the hands of emotes, small things taken and fed, and what is let go. */
import * as THREE from 'three';
import { beforeAll, expect, it, vi } from 'vitest';
import './measure';
import type { IslandHands } from '../src/render/islandhands';
import type { Player } from '../src/sim/game';
import { Emote } from '../src/sim/emotes';

const { FirstPerson, leaving, sizeOf, EYE_AT } = await import('../src/render/firstperson');
const { makeBody, bodiesReady } = await import('../src/render/person');
const { Motion } = await import('../src/render/motion');
const { outfitFor } = await import('../src/render/mould');

const DT = 1 / 60;
type Inside = { hands?: IslandHands; things?: Map<string, THREE.Object3D>; food: Record<string, THREE.Object3D>; pass?: (...a: unknown[]) => void };
async function eyes(more: Partial<Player> = {}) {
  const body = makeBody('0');
  while (!bodiesReady()) await new Promise((r) => setTimeout(r, 5));
  const person = new THREE.Group();
  const own = new FirstPerson('0', undefined, body as never);
  person.add(own.root);
  const m = new Motion(outfitFor('0').frame, '0', 1);
  const cam = new THREE.PerspectiveCamera(72, 16 / 9, 0.06, 100);
  cam.position.set(0, 1.5, 0.1);
  cam.rotation.y = Math.PI;
  cam.updateMatrixWorld(true);
  const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, aim: 0, speed: 0, status: 'up', role: 'survivor', limp: 0, carry: -1, grip: -1, lantern: false, food: 0, stun: 0, windup: 0, hold: 0, grounded: true, pose: 0, emote: 0, fuse: 0, ram: 0, ...more } as unknown as Player;
  let time = 0;
  const go = () => { time += DT; m.punch += DT; own.update(p, m, person, cam, DT, time, 'coconut'); person.updateMatrixWorld(true); };
  const inside = own as unknown as Inside;
  go();
  expect(inside.hands).toBeDefined();
  for (let i = 0; i < 60; i++) go();
  const seen = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()).project(cam);
  return { own, m, p, go, cam, person, inside, seen };
}
beforeAll(async () => {
  // Whoever paints the clothes: nobody looks at them here.
  vi.stubGlobal('Worker', class {
    onmessage?: (e: unknown) => void;
    postMessage({ key }: { key: string }) { queueMicrotask(() => this.onmessage?.({ data: { key, picture: { width: 1, height: 1, data: new Uint8ClampedArray(4) } } })); }
    terminate() {}
  });
  await eyes();
}, 30000);

it('a punch is drawn back, lands in the middle, stays there and never shows the end of the arm', async () => {
  const { m, go, cam, inside, seen } = await eyes();
  m.fist = 1;
  m.punch = -DT / 2;
  const at: (THREE.Vector3 | undefined)[] = [];
  for (let i = 0; i < 26; i++) {
    go();
    const hand = inside.hands!.pair[1];
    at.push(hand.visible ? seen(hand.palm) : undefined);
    if (!hand.visible) continue;
    const end = new THREE.Vector3(0, -0.29, 0).applyMatrix4(hand.arm.matrixWorld).project(cam);
    expect(end.z < 1 && Math.abs(end.x) < 1.05 && Math.abs(end.y) < 1.05).toBe(false);
  }
  // Two pictures low on the right, before it goes.
  for (const v of at.slice(0, 2)) { expect(v!.x).toBeGreaterThan(0.3); expect(v!.y).toBeLessThan(-0.7); }
  const there = at.filter((v) => v && Math.abs(v.x) < 0.1 && v.y > -0.45);
  expect(there.length).toBeGreaterThanOrEqual(4);
  // And it is not whisked away: the way back takes longer than the way out.
  expect(at.filter(Boolean).length).toBeGreaterThanOrEqual(18);
});

it('waving, pointing, beckoning, hushing and thumb up have a hand of their own', async () => {
  const { p, go, inside } = await eyes();
  const pair = inside.hands!.pair;
  for (const emote of [Emote.wave, Emote.point, Emote.come, Emote.hush, Emote.thumb]) {
    p.emote = emote;
    for (let i = 0; i < 40; i++) go();
    expect(pair.map(o => o.visible), `emote ${emote}`).toEqual([false, true]);
    const pose = pair[1].palm.morphTargetInfluences!;
    expect(pose.every(Number.isFinite)).toBe(true);
    p.emote = 0;
    for (let i = 0; i < 60; i++) go();
    expect(pair.some(o => o.visible)).toBe(false);
  }
});

it('food you take comes up from where it lay, without a jump, and stays in view', async () => {
  const { own, p, go, inside } = await eyes();
  const lay = new THREE.Vector3(0.2, 0.15, 1.3);
  inside.pass!('coconut', lay, new THREE.Quaternion());
  p.food = 1;
  let last = lay.clone();
  let held!: THREE.Object3D;
  for (let i = 0; i < 40; i++) {
    go();
    const thing = [inside.things!.get('coconut'), inside.food.coconut].filter((o) => o?.visible);
    expect(thing.length, `picture ${i}`).toBe(1);
    const now = thing[0]!.getWorldPosition(new THREE.Vector3());
    expect(now.distanceTo(last), `picture ${i}`).toBeLessThan(0.3);
    last = now;
    held = thing[0]!;
  }
  // Its middle is where food is held.
  expect(held.localToWorld(sizeOf(held).middle.clone()).distanceTo(own.snack)).toBeLessThan(0.03);
});

it('what you put down or throw never looks bigger than it did in your hand', () => {
  for (const hot of [0.25, 1.6]) {
    const eye = new THREE.Vector3(0, 1.5, 0);
    EYE_AT?.copy(eye);
    const thing = new THREE.Object3D();
    thing.position.set(-0.5, 0.95, 1);
    thing.scale.setScalar(0.5);
    thing.userData.inFront = true;
    const size = () => thing.scale.x / thing.position.distanceTo(eye);
    const most = size() * 1.05;
    const item = { x: 0, y: 1.2, z: 0.7, q: [0, 0, 0, 1], hot };
    for (let t = 0; t < 0.6; t += DT) {
      item.y = hot > 1 ? 1.2 + 3 * t - 4.9 * t * t : Math.max(0.2, 1.2 - 4.9 * t * t);
      if (hot > 1) item.z = 0.7 + 12 * t;
      if (!leaving(thing, item, true, DT)) break;
      thing.userData.inFront = false;
      if (t < 0.3) expect(size(), `${hot} at ${t.toFixed(2)}`).toBeLessThan(most);
      expect(thing.position.y).toBeGreaterThan(-0.05);
    }
  }
});

it('whoever is punched jerks in the same picture, away from the fist', () => {
  const still = () => {
    const m = new Motion(outfitFor('hermit').frame, 'hermit', 1.6);
    return m as unknown as { takes(x: number, z: number): void; hitP: { x: number }; hitR: { x: number } };
  };
  const front = still();
  front.takes(0, -1);
  expect(front.hitP.x).toBeLessThan(-0.1);
  const side = still();
  side.takes(1, 0);
  expect(side.hitR.x).toBeLessThan(-0.05);
});


it('walking, floating and lying still never summon hands, even after an action', async () => {
  const { p, go, own, inside } = await eyes();
  const shown = () => inside.hands!.pair.some(o => o.visible);
  for (const [status, pose] of [['up', 0], ['up', 5], ['down', 0], ['ghost', 0]] as const) {
    Object.assign(p, { status, pose, speed: 0, heldBy: -1 });
    go();
    expect(shown()).toBe(false);
    p.speed = 2;
    for (let i = 0; i < 20; i++) go();
    expect(shown()).toBe(pose === 5 || status === 'down');
  }
  own.hide();
  expect(shown()).toBe(false);
});

it('rests a load low at the side and frees the hand after the pickup', async () => {
  const { own, inside, p, go, cam } = await eyes();
  p.carry = 0;
  let showed = false;
  for (const aspect of [390 / 844, 844 / 390, 16 / 9]) {
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    for (const kind of ['fuel can', 'battery', 'propeller', 'totem', 'cake', 'musket'] as const) {
      own.take(kind);
      for (let i = 0; i < 80; i++) {
        go();
        showed ||= inside.hands!.pair.some(hand => hand.visible);
      }
      const centre = own.load.clone().project(cam);
      expect(centre.x, kind).toBeGreaterThan(0.35);
      expect(centre.x, kind).toBeLessThan(0.8);
      expect(centre.y, kind).toBeLessThan(-0.25);
      expect(centre.y, kind).toBeGreaterThan(aspect < 1 ? -0.5 : -0.85);
      expect(inside.hands!.pair.some(hand => hand.visible)).toBe(false);
    }
  }
  expect(showed).toBe(true);
});

it('a heavy load lags a turn, swings with the step and comes to rest', async () => {
  const { own, m, p, go, cam } = await eyes();
  p.carry = 0;
  own.take('battery');
  const at = () => own.load.clone().project(cam);
  for (let i = 0; i < 80; i++) go();
  const rest = at(), swing: number[] = [];
  let phase = 0;
  vi.spyOn(m, 'cycle', 'get').mockImplementation(() => phase);
  p.speed = 4;
  for (let i = 0; i < 60; i++) {
    phase += DT;
    go();
    swing.push(at().x);
  }
  expect(Math.max(...swing) - Math.min(...swing)).toBeGreaterThan(0.04);
  p.speed = 0;
  for (let i = 0; i < 18; i++) {
    cam.rotation.y += 0.045;
    cam.updateMatrixWorld(true);
    go();
  }
  expect(Math.abs(at().x - rest.x)).toBeGreaterThan(0.035);
  for (let i = 0; i < 100; i++) go();
  expect(Math.abs(at().x - rest.x)).toBeLessThan(0.01);
});

it('meets the fuel handle, then lets the can hang by itself', async () => {
  for (const aspect of [390 / 844, 16 / 9]) {
    const { cam, p, go, own, inside } = await eyes();
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    p.carry = 0;
    own.take('fuel can');
    const fuel = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.52, 0.22));
    const hand = inside.hands!.pair[1];
    const pad = new THREE.Vector3();
    for (let i = 0; i < 45; i++) {
      go();
      fuel.position.copy(own.load);
      fuel.scale.setScalar(own.loadLong / 0.52);
      own.support(fuel);
      if (i < 15 || i > 24) continue;
      const handle = own.load.clone();
      handle.y += 0.395 * own.loadLong;
      hand.contact('grip', pad).applyMatrix4(own.root.matrixWorld);
      pad.project(cam); handle.project(cam);
      expect(Math.hypot(pad.x - handle.x, pad.y - handle.y), 'handle from camera').toBeLessThan(0.04);
    }
    expect(hand.visible).toBe(false);
  }
});

it('shows small supplies above the fingertips during the portrait pickup', async () => {
  const { own, cam, go, inside } = await eyes();
  cam.aspect = 390 / 844;
  cam.fov = 82;
  cam.updateProjectionMatrix();
  for (const kind of ['bandage', 'powder'] as const) {
    own.pass(kind, new THREE.Vector3(-0.2, 0.3, 1.4), new THREE.Quaternion());
    for (let frame = 0; frame < 60; frame++) {
      go();
      if (frame !== 20) continue;
      const item = inside.things!.get(kind)!;
      expect(item.visible).toBe(true);
      const hand = inside.hands!.pair[1];
      expect(hand.visible).toBe(true);
      const middle = item.localToWorld(sizeOf(item).middle.clone()).project(cam);
      const pad = hand.contact('palm', new THREE.Vector3()).applyMatrix4(own.root.matrixWorld).project(cam);
      expect(middle.y - pad.y).toBeGreaterThan(0.06);
      expect(Math.abs(middle.x - pad.x)).toBeLessThan(0.15);
    }
    expect(inside.hands!.pair.some(hand => hand.visible)).toBe(false);
  }
});

it('carries a throw farther across the picture than an offering, then clears both hands', async () => {
  const { own, m, inside, go, seen, cam } = await eyes();
  const hand = inside.hands!.pair[1];
  for (const aspect of [390 / 844, 16 / 9]) {
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    const follow = (throwing: boolean) => {
      if (throwing) own.release(true);
      else inside.hands!.feed();
      m.toss = 0.2;
      go();
      expect(hand.visible).toBe(true);
      const at = seen(hand.palm);
      m.toss = 0.43;
      go();
      expect(hand.visible).toBe(false);
      return at;
    };
    expect(follow(true).x).toBeLessThan(follow(false).x - 0.1);
  }
});
