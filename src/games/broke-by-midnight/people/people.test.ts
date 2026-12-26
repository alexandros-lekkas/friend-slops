import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ALL_BONES, ARM, FOOT, FORE, HALF, HAND, HIPS, THIGH } from './bones';
import type { Act } from './acts';
import { MANNERS } from './manners';
import { Motion, STILL, type Stance } from './motion';
import { KEYS } from './outfits';
import { pack, unpack } from './pack';
import { Rig } from './rig';

const FILES = import.meta.glob<string>('./made/*', { query: '?url&inline', import: 'default', eager: true });
const bytes = async (file: string) => new Uint8Array(await (await fetch(FILES[`./made/${file}`])).arrayBuffer());
const read = async (key: string) => unpack(new Uint8Array(await new Response(new Blob([await bytes(`${key}.bin`)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));

describe('the files', () => {
  it.each(KEYS)('%s is whole, light and in one piece with its bones', async (key) => {
    const { person, near, far } = await read(key);
    expect(`./made/${key}.webp` in FILES).toBe(person.painted);
    expect(near.index.length / 3).toBeLessThanOrEqual(9000);
    expect(far.index.length / 3).toBeLessThanOrEqual(3400);
    for (const m of [near, far]) {
      const count = m.position.length / 3;
      expect(m.index.reduce((a, b) => Math.max(a, b), 0)).toBe(count - 1);
      let [low, high, off, most] = [9, -9, 0, 0];
      for (let i = 0; i < count; i++) {
        low = Math.min(low, m.position[i * 3 + 1]);
        high = Math.max(high, m.position[i * 3 + 1]);
        off = Math.max(off, Math.abs(1 - m.skinWeight.subarray(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0)));
        for (let k = 0; k < 4; k++) most = Math.max(most, m.skinIndex[i * 4 + k]);
      }
      expect(off).toBeLessThan(1e-6);
      expect(most).toBeLessThan(ALL_BONES);
      // On the floor, and about as tall as the door frames and name plates expect.
      expect(Math.abs(low)).toBeLessThan(0.03);
      expect(high).toBeGreaterThan(1.5);
      expect(high).toBeLessThan(2.45);
    }
  });
  it('take less than 3 MB together', async () => {
    let all = 0;
    for (const f of Object.keys(FILES)) all += (await bytes(f.slice(7))).length;
    expect(all).toBeLessThan(3e6);
  });
  it('say the same after another round', async () => {
    const one = await read(KEYS[0]);
    const two = unpack(pack(one));
    expect(two.person).toEqual(one.person);
    expect(two.near.index.length).toBe(one.near.index.length);
    expect([...two.far.position.slice(0, 30)]).toEqual([...one.far.position.slice(0, 30)]);
  });
});

describe('the bodies', () => {
  // A camera once stood in somebody and it looked like this. A point on a wrong bone would be pulled right across the room.
  it.each(KEYS)('%s is never torn', async (key) => {
    const { person, near } = await read(key);
    const root = new THREE.Group(), rig = new Rig(root), motion = new Motion(rig, 0.3, MANNERS[key]);
    rig.fit(person.frame);
    motion.fit();
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry());
    for (const [name, size] of [['position', 3], ['skinIndex', 4], ['skinWeight', 4]] as const) mesh.geometry.setAttribute(name, new THREE.BufferAttribute(near[name], size));
    root.add(mesh);
    mesh.bind(rig.skeleton, new THREE.Matrix4());
    const count = near.position.length / 3, now = Array.from({ length: count }, () => new THREE.Vector3());
    const made = now.map((_, i) => new THREE.Vector3().fromArray(near.position, i * 3));
    let clock = 0, most = 0;
    for (const [s, act] of [[{ vz: 6.8 }], [{ at: 'blackjack', seat: 1 }], [{}, 'win'], [{}, 'throw'], [{ down: 1 }]] as [Partial<Stance>, Act?][]) {
      if (act) motion.does(act);
      for (let i = 0; i < 48; i++) {
        motion.update(1 / 60, root, { ...STILL, now: (clock += 1 / 60), ...s });
        if (i % 12 !== 11) continue;
        root.updateMatrixWorld(true);
        now.forEach((p, k) => mesh.applyBoneTransform(k, p.copy(made[k])));
        for (let k = 0; k < near.index.length; k++) {
          const [a, b] = [near.index[k], near.index[k % 3 === 2 ? k - 2 : k + 1]];
          most = Math.max(most, now[a].distanceTo(now[b]) - made[a].distanceTo(made[b]));
        }
      }
    }
    expect(most).toBeLessThan(0.55);
  });
});

describe('the skeleton', () => {
  const at = new THREE.Vector3(), turn = new THREE.Quaternion();
  it.each([[ARM, new THREE.Vector3(0.2, 1.05, 0.4)], [ARM + 1, new THREE.Vector3(-0.3, 1.3, 0.35)], [THIGH, new THREE.Vector3(0.14, 0.32, 0.25)]] as const)('puts the end of limb %i where it is told', (limb, to) => {
    const rig = new Rig(new THREE.Group());
    rig.bones[HIPS].rotation.set(0.1, 0.2, 0);
    rig.reach(limb, to, new THREE.Vector3(0, limb < THIGH ? -1 : 0, limb < THIGH ? -0.3 : 1));
    rig.placed(limb < THIGH ? HAND + limb - ARM : FOOT + limb - THIGH, at, turn);
    expect(at.distanceTo(to)).toBeLessThan(0.002);
  });
  it('turns the bones in between half as far', () => {
    const rig = new Rig(new THREE.Group());
    rig.bones[FORE].rotation.x = -1;
    rig.settle();
    expect(rig.bones[HALF + 2].quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0.5);
  });
  it('stays whole whatever somebody does, and gets up again', () => {
    const rig = new Rig(new THREE.Group()), motion = new Motion(rig, 0.3, MANNERS[3]);
    const root = new THREE.Group();
    let now = 0;
    const live = (seconds: number, s: Partial<Stance>, act?: Act) => {
      if (act) motion.does(act);
      for (let i = 0; i < seconds * 60; i++) motion.update(1 / 60, root, { ...STILL, now: (now += 1 / 60), ...s, down: s.down ? Math.max(0, s.down - i / 60) : 0 });
    };
    live(1, { vz: 5 }); live(1, { at: 'roulette', tense: true }); live(1, { at: 'slots' }, 'win'); live(1, {}, 'sulk'); live(1.5, { down: 1.5, vz: -3 });
    live(0.5, { air: true, vz: 4, vy: 3 }); live(1, {}, 'throw'); live(1, { job: 'dealer', phase: 'deal' }); live(3, {});
    for (const b of rig.bones) expect(Number.isFinite(b.position.y + b.quaternion.x + b.quaternion.w)).toBe(true);
    expect(motion.lying).toBeLessThan(0.01);
    rig.placed(FOOT, at, turn);
    expect(Math.abs(at.y - rig.frame.ankle[1])).toBeLessThan(0.05);
  });
});
