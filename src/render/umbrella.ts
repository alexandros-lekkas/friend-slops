/** The umbrella (sim/umbrella.ts): one canopy that folds along its pole, over the head while they sail and before them on the ground. */
import * as THREE from 'three';
import { Clay } from './clay';
import { CANVAS, PLANKS, SMOOTH } from './patterns';
import type { OnBelt } from './belt';

const TAU = Math.PI * 2;
const LONG = 0.88;
/** The canopy: how wide it is open, and how far down the pole it reaches. */
const [WIDE, DEEP] = [1.02, 0.34];
const RIBS = 8;
const [UP, FISTS] = [new THREE.Vector3(), [new THREE.Vector3(), new THREE.Vector3()]];
const [TO, NONE] = [new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];

/** The canopy of this one, also when the model is a copy, and how far it is open: 0 folded, 1 open. */
const cloth = (thing: THREE.Object3D) => thing.getObjectByName('canopy');
const opened = (canopy: THREE.Object3D) => (canopy.scale.x - 0.105) / 0.895;
function spread(canopy: THREE.Object3D, much: number): void {
  const wide = 0.105 + 0.895 * much;
  canopy.scale.set(wide, 1.9 - 0.9 * much, wide);
}

export const WORN: OnBelt = {
  make() {
    const root = new THREE.Group();
    const pole = new Clay(221);
    pole.tube([[0, 0.12, 0], [0, LONG, 0]], 0.021, { color: '#8b6a44', pattern: PLANKS, sides: 7 });
    // The handle is a hook.
    pole.tube([[0, 0.16, 0], [0, 0.07, 0], [0.03, 0.03, 0], [0.078, 0.03, 0], [0.098, 0.09, 0]], 0.031, { color: '#a65731', pattern: SMOOTH, sides: 7 });
    pole.blob([0, LONG + 0.02, 0], [0.03, 0.06, 0.03], { color: '#c39a45', pattern: SMOOTH, lump: 0, fine: 6 });
    // From its top downwards, so that it folds along the pole.
    const c = new Clay(222);
    for (let i = 0; i < RIBS; i++) c.sheet((u, v) => {
      const a = ((i + u) / RIBS) * TAU;
      const sag = Math.sin(u * Math.PI) * v;
      const r = WIDE * v * (1 - 0.042 * sag);
      return [Math.cos(a) * r, -DEEP * v ** 1.8 + 0.025 * sag, Math.sin(a) * r];
    }, 4, 4, { color: i % 2 ? '#c8432f' : '#efe2c4', pattern: CANVAS, light: (_u, v) => 1.12 - v * 0.22 });
    // The seams seen from underneath, following the cloth as it folds.
    for (let i = 0; i < RIBS; i++) c.sheet((u, v) => {
      const a = i * TAU / RIBS;
      const r = WIDE * v;
      const w = (u - 0.5) * 0.022;
      return [Math.cos(a) * r - Math.sin(a) * w, -DEEP * v ** 1.8 - 0.006, Math.sin(a) * r + Math.cos(a) * w];
    }, 1, 4, { color: '#79482c', pattern: SMOOTH });
    const canopy = c.mesh();
    canopy.name = 'canopy';
    canopy.position.y = LONG - 0.01;
    root.add(pole.mesh(), canopy);
    spread(canopy, 0);
    return root;
  },
  belt: 0.62,
  rest(thing) {
    const canopy = cloth(thing);
    if (canopy && canopy.scale.x > 0.11) spread(canopy, 0);
  },
  place(thing, person, p, dt, time) {
    const canopy = cloth(thing);
    if (canopy) {
      // A little beyond, and back: cloth that snaps tight.
      const much = opened(canopy);
      const to = much < 0.02 ? 0.25 : much + (1.04 - much) * (1 - Math.exp(-24 * dt));
      spread(canopy, to > 1.03 ? 1 : to);
    }
    const sails = !p.grounded;
    // A broad shield when seen by friends. Through your eyes the rim sits below the sight line.
    if (person.first && !sails && person.view) {
      const cam = person.view, e = cam.projectionMatrix.elements;
      const portrait = cam.aspect < 1;
      const fit = Math.min(1, cam.aspect * 1.15);
      const size = fit * 0.18 / e[5];
      thing.scale.setScalar(size);
      UP.set(-0.15, 0.67, -1).normalize();
      thing.position.set((portrait ? 0.69 : 0.58) / e[0], (portrait ? -0.37 : -0.74) / e[5], -1)
        .addScaledVector(UP, -LONG * size).applyQuaternion(cam.quaternion).add(cam.position);
      UP.applyQuaternion(cam.quaternion);
      thing.quaternion.setFromUnitVectors(NONE, UP);
      return;
    }
    const size = 1;
    thing.scale.setScalar(size);
    const [sin, cos] = [Math.sin(p.yaw), Math.cos(p.yaw)];
    if (sails) {
      if (person.first) thing.position.set(p.x + sin * 0.22, p.y + 1.8, p.z + cos * 0.22);
      else thing.position.copy(person.fists(FISTS)[0]);
      // It leans into the way one steers, and swings a little.
      UP.set(p.vx * 0.045 + 0.05 * Math.sin(time * 2.3), 1, p.vz * 0.045 + 0.05 * Math.cos(time * 1.9)).normalize();
    } else {
      thing.position.copy(person.fists(FISTS)[0]);
      UP.set(Math.sin(p.aim), person.first ? 0.18 : 0.3, Math.cos(p.aim)).normalize();
    }
    thing.quaternion.copy(TO.setFromUnitVectors(NONE, UP));
    // The hand holds it by the lower end.
    thing.position.addScaledVector(UP, -0.12 * size);
  },
};
