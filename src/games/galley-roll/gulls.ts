/** Three wet gulls on the sill. They ordered, and they do not chew. */
import { CircleGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { ball, shape, smooth, solid, tube } from '../../render/kit';
import { SMOOTH } from '../../render/patterns';
import { food } from './food';
import type { Kind } from './rules';

const { sin, PI, max, min, exp, abs } = Math;
const ell = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, turn: [number, number, number] = [0, 0, 0]) => shape(ball(1, 16), color, SMOOTH, { at: [x, y, z], size: [sx, sy, sz], turn });
const HATS = [
  () => [ell(0, 0.24, -0.02, 0.27, 0.16, 0.27, '#f2c230'), shape(tube(0.27, 0.42, 0.07, 18), '#e3ad1d', SMOOTH, { at: [0, 0.2, -0.06], turn: [-0.2, 0, 0] })],
  () => [shape(tube(0.3, 0.24, 0.12, 18), '#fbf7ea', SMOOTH, { at: [0, 0.26, 0], turn: [0, 0, 0.12] }), shape(tube(0.235, 0.235, 0.07, 18), '#2b5a86', SMOOTH, { at: [0, 0.19, 0], turn: [0, 0, 0.12] }), ell(-0.03, 0.34, 0, 0.055, 0.05, 0.055, '#d8432c')],
  () => [ell(0, 0.2, -0.02, 0.265, 0.17, 0.26, '#d8432c'), shape(tube(0.27, 0.275, 0.08, 18), '#f7efd8', SMOOTH, { at: [0, 0.16, -0.01] }), ell(0.02, 0.4, -0.03, 0.08, 0.08, 0.08, '#f7efd8')],
];
export function gull(i: number) {
  const root = new Group(), body = new Group(), head = new Group(), jaw = new Group(), wings = [new Group(), new Group()], bubble = new Group();
  body.add(solid([
    ell(0, 0.36, -0.04, 0.34, 0.36, 0.38, '#fbfaf2'), ell(0, 0.3, -0.42, 0.17, 0.08, 0.26, '#5d6f7b', [0.35, 0, 0]),
    ell(0, 0.62, 0.06, 0.21, 0.24, 0.2, '#fbfaf2'),
    ...[-1, 1].flatMap((s) => [shape(tube(0.028, 0.028, 0.16, 6), '#ee9a2c', SMOOTH, { at: [s * 0.13, 0.05, 0.05] }), ell(s * 0.13, 0.015, 0.12, 0.1, 0.02, 0.13, '#ee9a2c')]),
  ], smooth));
  wings.forEach((w, k) => {
    const s = k ? 1 : -1;
    w.position.set(s * 0.28, 0.52, -0.02);
    w.add(solid([ell(s * 0.05, -0.17, -0.06, 0.09, 0.28, 0.3, '#8fa5b0'), ell(s * 0.06, -0.33, -0.2, 0.06, 0.13, 0.2, '#3f4e58')], smooth));
    body.add(w);
  });
  head.position.set(0, 0.82, 0.08);
  head.add(solid([
    ell(0, 0.05, 0, 0.26, 0.25, 0.25, '#fbfaf2'),
    shape(tube(0.02, 0.14, 0.5, 12), '#f3a62f', SMOOTH, { at: [0, 0.03, 0.42], turn: [PI / 2, 0, 0], size: [1, 1, 0.62] }),
    ...[-1, 1].flatMap((s) => [ell(s * 0.12, 0.12, 0.175, 0.095, 0.105, 0.07, '#ffffff'), ell(s * 0.105, 0.115, 0.236, 0.042, 0.05, 0.022, '#17262c')]),
    ...HATS[i](),
  ], smooth));
  jaw.position.set(0, -0.03, 0.17);
  jaw.add(solid([shape(tube(0.02, 0.125, 0.45, 12), '#e0832a', SMOOTH, { at: [0, -0.02, 0.17], turn: [PI / 2, 0, 0], size: [1, 1, 0.5] }), ell(0, 0.015, 0.1, 0.075, 0.025, 0.12, '#b8443a')], smooth));
  head.add(jaw); body.add(head); root.add(body);
  // What it wants, over its head.
  const disc = new Mesh(new CircleGeometry(0.43, 32), new MeshBasicMaterial({ color: '#fff8e2' })), rim = new Mesh(new CircleGeometry(0.48, 32), new MeshBasicMaterial({ color: '#c98f35' }));
  rim.position.z = -0.012;
  const tip = new Mesh(new CircleGeometry(0.13, 3, -PI / 2), new MeshBasicMaterial({ color: '#c98f35' }));
  tip.position.set(0, -0.5, -0.014);
  bubble.add(disc, rim, tip); bubble.position.set(0, 1.72, -0.05); root.add(bubble);
  let wants: Kind | undefined, dish: Mesh | undefined, look = 0, open = 0;
  return Object.assign(root, {
    /** `ate`: seconds since it was fed. `near`: how close its dinner is, 0 to 1. `fright`: how much of a storm it has to fly out of. */
    frame(kind: Kind, time: number, dt: number, ate: number, turn: number, near: number, fright: number, heel: number) {
      if (wants !== kind && ate > 0.9) {
        wants = kind; dish?.removeFromParent();
        dish = food(kind, 4); dish.scale.setScalar(0.92); dish.position.set(0, -0.13, 0.1); dish.rotation.x = 0.75; bubble.add(dish);
      }
      const gulp = ate < 1.1 ? ate / 1.1 : 1, swallow = sin(min(1, gulp * 1.6) * PI);
      look += (turn - look) * (1 - exp(-dt * 7));
      open += (max(near, gulp < 0.25 ? 1 : 0, fright * 0.8) - open) * (1 - exp(-dt * 14));
      head.rotation.set(-swallow * 0.9 + sin(time * 1.3 + i * 2) * 0.05, look, sin(time * 0.9 + i) * 0.1);
      jaw.rotation.x = open * (0.75 + sin(time * 17 + i) * 0.08 * near);
      const fat = gulp < 1 ? 1 + sin(gulp * PI) * 0.3 : 1;
      body.scale.set(fat, 1 + (fat - 1) * 0.3, fat);
      body.position.y = fright * (0.3 + abs(sin(time * 9 + i)) * 0.1) + (near > 0.5 ? abs(sin(time * 8 + i)) * 0.07 : 0);
      body.rotation.z = heel * 0.7;
      wings.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * (fright * (1.5 + sin(time * 26 + i) * 0.7) + (gulp < 1 ? 0.7 + sin(time * 24) * 0.35 : 0.05)); });
      bubble.visible = gulp >= 0.8;
      bubble.scale.setScalar(min(1, max(0.01, (ate - 0.88) * 6)) * (1 + near * 0.07 * sin(time * 9)));
      bubble.rotation.z = heel * 0.6 + sin(time * 1.7 + i) * 0.04;
      if (dish) dish.rotation.y = sin(time * 1.1 + i) * 0.5;
    },
  });
}
