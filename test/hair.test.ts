import { LOOK_IDS, personNumber } from '../src/people';
import { WEARS, wearing } from '../src/render/cast';
import { expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import type { Player } from '../src/sim/game';
import './measure';
import { sameLuck } from './play';

vi.mock('../src/render/clothes', async () => { const { Texture } = await import('three'); return { clothesOf: () => [new Texture(), undefined] }; });
sameLuck();
type Inside = { bones: THREE.Bone[]; mesh: THREE.SkinnedMesh };
const { Person, bodiesReady, makeBody } = await import('../src/render/person');
const make = async (key: string) => {
  const body = makeBody(key);
  for (let i = 0; !bodiesReady(); i++) if (i > 500) throw new Error('no body'); else await new Promise((r) => setTimeout(r, 20));
  const killer = key === 'hermit';
  const p = { id: 0, role: killer ? 'killer' : 'survivor', look: personNumber(key) || 0, status: 'up', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, aim: 0, speed: 0, hp: 3, food: 0, stamina: 100, tired: false,
    grounded: true, pose: 0, poseTime: 0, limp: 0, q: [0, 0, 0, 1], heldBy: -1, hiding: -1, carry: -1, grip: -1, stun: 0, windup: 0, swings: 0, hold: 0, face: 0, lantern: false } as unknown as Player;
  const person = new Person(body, killer);
  return { body, p, person, inside: person as unknown as Inside };
};
const { HEAD } = await import('../src/render/mould');
const { ALL_BONES, HAIR } = await import('../src/render/weights');

it('hair moves only with the head on the plaza and the island', async () => {
  for (const key of [...WEARS.flatMap((wear) => LOOK_IDS.map((look) => wearing(wear, look))), 'hermit']) {
    const { body, p, person, inside } = await make(key);
    const indices = body.geometry.getAttribute('skinIndex').array;
    expect(indices.some((b) => b === HAIR || b >= ALL_BONES), key).toBe(false);
    expect(inside.mesh.skeleton.bones, key).toHaveLength(ALL_BONES);
    const color = body.geometry.getAttribute('color'), weights = body.geometry.getAttribute('skinWeight');
    let hairs = 0, detached = 0;
    for (let i = 0; i < color.count; i++) {
      if (Math.floor(color.getW(i) / 2 + 0.02) !== 6) continue;
      hairs++;
      for (let k = 0; k < 4; k++) if (weights.getComponent(i, k) && indices[i * 4 + k] !== HEAD) detached++;
    }
    expect(hairs, key).toBeGreaterThan(0);
    expect(detached, key).toBe(0);
    const head = inside.bones[HEAD];
    const start = head.quaternion.clone();
    for (let f = 0; f < 30; f++) {
      p.z += 0.1;
      p.aim = 0.6;
      person.update(p, 1 / 60, f / 60);
    }
    expect(head.quaternion.angleTo(start), key).toBeGreaterThan(0.001);
  }
});
