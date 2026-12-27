import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ARM, FOOT, FORE, HALF, HAND, HIPS, THIGH } from './bones';
import type { Act } from './acts';
import { manner } from './manners';
import { Motion, STILL, type Stance } from './motion';
import { outfitFor } from '../../../render/mould';
import { finished } from '../../../render/weights';
import { Rig } from './rig';

const frame = finished(outfitFor('casino0'));

describe('the skeleton', () => {
  const at = new THREE.Vector3(), turn = new THREE.Quaternion();
  it.each([[ARM, new THREE.Vector3(0.2, 0.94, 0.27)], [ARM + 1, new THREE.Vector3(-0.26, 1.03, 0.24)], [THIGH, new THREE.Vector3(0.14, 0.32, 0.25)]] as const)('puts the end of limb %i where it is told', (limb, to) => {
    const rig = new Rig(new THREE.Group(), frame);
    rig.bones[HIPS].rotation.set(0.1, 0.2, 0);
    rig.reach(limb, to, new THREE.Vector3(0, limb < THIGH ? -1 : 0, limb < THIGH ? -0.3 : 1));
    rig.placed(limb < THIGH ? HAND + limb - ARM : FOOT + limb - THIGH, at, turn);
    expect(at.distanceTo(to)).toBeLessThan(0.002);
  });
  it('turns the bones in between half as far', () => {
    const rig = new Rig(new THREE.Group(), frame);
    rig.bones[FORE].rotation.x = -1;
    rig.settle();
    expect(rig.bones[HALF + 2].quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0.5);
  });
  it('stays whole whatever somebody does, and gets up again', () => {
    const rig = new Rig(new THREE.Group(), frame), motion = new Motion(rig, 0.3, manner('casino3'));
    const root = new THREE.Group();
    let now = 0;
    const live = (seconds: number, s: Partial<Stance>, act?: Act) => {
      if (act) motion.does(act);
      for (let i = 0; i < seconds * 60; i++) motion.update(1 / 60, root, { ...STILL, now: (now += 1 / 60), ...s, down: s.down ? Math.max(0, s.down - i / 60) : 0 });
    };
    live(1, { vz: 5 }); live(1, { at: 'roulette', tense: true }); live(1, { at: 'slots' }, 'win'); live(1, {}, 'sulk'); live(1.5, { down: 1.5, vz: -3 });
    live(0.5, { air: true, vz: 4, vy: 3 }); live(1, {}, 'throw'); live(1, { job: 'dealer', phase: 'deal' }); live(3, {});
    for (const b of rig.bones) expect(Number.isFinite(b.position.y + b.quaternion.x + b.quaternion.w)).toBe(true);
    expect(rig.bones[HIPS].position.y).toBeGreaterThan(frame.hip[1]);
    rig.placed(FOOT, at, turn);
    expect(Math.abs(at.y - rig.frame.ankle[1])).toBeLessThan(0.05);
  });
});
