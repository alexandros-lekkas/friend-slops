/** A friend under a bedsheet with flowers on it, in a nightcap and slippers. */
import { type BufferGeometry, Group, TorusGeometry } from 'three';
import { ball, shape, smooth, solid, tube } from '../../render/kit';
import { CANVAS, SMOOTH } from '../../render/patterns';

const { sin, cos, PI, max, min, exp, abs, atan2 } = Math;
const SHEET = '#e9ecf2', INK = '#1a2136';

/** Falls from the head in folds that end in a ragged hem. */
function sheet(): BufferGeometry[] {
  const cloth = tube(0.3, 0.64, 1.08, 72).toNonIndexed(), at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), a = atan2(z, x), low = max(0, 0.5 - y) / 1.04;
    const fold = 1 + 0.13 * low * sin(a * 8) + 0.05 * low * sin(a * 3 + 1);
    at.setXYZ(i, x * fold, y < -0.5 ? y + 0.1 * abs(sin(a * 4)) : y, z * fold);
  }
  cloth.computeVertexNormals();
  const parts = [shape(cloth, SHEET, CANVAS, { at: [0, 0.76, 0] }), shape(ball(0.4, 22), SHEET, CANVAS, { at: [0, 1.32, 0], size: [1, 1.08, 0.96] })];
  // Somebody's best bed linen.
  for (const [a, y, c] of [[0.75, 0.72, '#d9707a'], [-0.7, 0.5, '#6f97c4'], [0.1, 0.42, '#e2ad57'], [1.7, 0.6, '#6f97c4'], [-1.8, 0.85, '#d9707a'], [2.7, 0.55, '#e2ad57'], [-2.7, 0.8, '#6f97c4']] as const) {
    const r = 0.36 + (1.3 - y) * 0.3;
    for (let n = 0; n < 5; n++) parts.push(shape(ball(0.045, 7), c, SMOOTH, { at: [sin(a) * r + cos(a) * cos(n * 1.257) * 0.058, y + sin(n * 1.257) * 0.058, cos(a) * r - sin(a) * cos(n * 1.257) * 0.058] }));
    parts.push(shape(ball(0.038, 7), '#fff2cf', SMOOTH, { at: [sin(a) * (r + 0.025), y, cos(a) * (r + 0.025)] }));
  }
  return parts;
}

export interface Mood { /** Seconds since it said boo. */ boo: number; speed: number; /** It lost. */ sad?: boolean; /** It won. */ glad?: boolean }

export function ghost() {
  const root = new Group(), body = new Group(), face = new Group(), cap = new Group();
  root.add(body);
  body.add(solid(sheet(), smooth), face, cap);
  const eyes = [-1, 1].map((s) => {
    const eye = new Group();
    eye.position.set(s * 0.15, 1.36, 0.35);
    eye.add(solid([shape(ball(0.105, 14), INK, SMOOTH, { size: [0.85, 1.25, 0.5] }), shape(ball(0.034, 8), '#ffffff', SMOOTH, { at: [0.03, 0.05, 0.05] })], smooth));
    face.add(eye);
    return eye;
  });
  const mouth = solid([shape(ball(0.12, 14), INK, SMOOTH, { size: [0.9, 1, 0.45] }), shape(ball(0.07, 10), '#d9606a', SMOOTH, { at: [0, -0.05, 0.03], size: [1, 0.55, 0.5] })], smooth);
  mouth.position.set(0, 1.14, 0.37);
  face.add(mouth);
  cap.position.set(0, 1.66, 0);
  cap.add(solid([shape(tube(0.12, 0.33, 0.34, 18), '#5b79b8', CANVAS, { at: [0.03, 0.12, 0], turn: [0, 0, -0.15] }), shape(tube(0.05, 0.125, 0.34, 14), '#5b79b8', CANVAS, { at: [0.17, 0.35, 0], turn: [0, 0, -0.8] }),
    shape(ball(0.1, 12), '#fff2d8', CANVAS, { at: [0.36, 0.42, 0] }), shape(new TorusGeometry(0.33, 0.055, 8, 22), '#fff2d8', CANVAS, { at: [0, -0.04, 0], turn: [PI / 2, 0, 0] })], smooth));
  const arms = [-1, 1].map((s) => {
    const arm = new Group();
    arm.position.set(s * 0.33, 1, 0.05);
    arm.add(solid([shape(tube(0.1, 0.2, 0.52, 14), SHEET, CANVAS, { at: [0, 0.24, 0] }), shape(ball(0.115, 12), SHEET, CANVAS, { at: [0, 0.5, 0] })], smooth));
    body.add(arm);
    return arm;
  });
  const feet = [-1, 1].map((s) => {
    const foot = solid([shape(ball(0.15, 12), '#d9606a', CANVAS, { at: [0, 0.09, 0.06], size: [0.85, 0.6, 1.35] }), shape(ball(0.06, 8), '#fff2d8', CANVAS, { at: [0, 0.18, 0.17] })], smooth);
    foot.position.x = s * 0.19;
    root.add(foot);
    return foot;
  });
  let step = 0;
  return { root, pose(dt: number, seconds: number, { boo, speed, sad, glad }: Mood) {
    const run = min(1, speed / 3.5), up = boo < 1.3 ? min(1, boo / 0.09) * min(1, (1.3 - boo) / 0.25) : 0, pop = up * (1 + 0.4 * exp(-boo * 7) * cos(boo * 26));
    step += dt * (3 + speed * 2.6);
    body.position.y = 0.1 + abs(sin(step)) * 0.12 * run + sin(seconds * 2.4) * 0.03 + pop * 0.12 + (glad ? abs(sin(seconds * 7)) * 0.3 : 0) - (sad ? 0.1 : 0);
    body.rotation.set(run * 0.16 - pop * 0.1 + (sad ? 0.2 : 0), 0, sin(step) * 0.13 * run + (up ? sin(seconds * 38) * 0.05 * up : 0));
    body.scale.set(1 + pop * 0.3, (sad ? 0.86 : 1) + pop * 0.22, 1 + pop * 0.3);
    for (const [i, s] of [-1, 1].entries()) {
      arms[i].rotation.set(-0.35 - run * 0.3 + sin(step + i * PI) * 0.35 * run - (sad ? -0.9 : 0), 0, -s * (2.5 - pop * 2.2 - (glad ? 2 : 0)) + sin(seconds * 20 + i) * 0.2 * up);
      eyes[i].scale.setScalar(1 + pop * 0.2);
      eyes[i].position.y = 1.36 + pop * 0.1;
      eyes[i].scale.y *= seconds % 3.7 < 0.13 ? 0.15 : 1;
      feet[i].position.set(s * 0.19, max(0, sin(step + i * PI)) * 0.12 * run, cos(step + i * PI) * 0.22 * run);
    }
    mouth.position.set(0, 1.14 - pop * 0.13, 0.37 + pop * 0.03);
    mouth.scale.set(0.7 + pop * 0.75, (sad ? 0.3 : 0.45) + pop * 1.35 + (glad ? 0.6 : 0), 1);
    cap.rotation.z = sin(step * 0.5) * 0.08 * run - pop * 0.25;
    cap.position.y = 1.66 + pop * 0.16;
  } };
}
export type Ghost = ReturnType<typeof ghost>;
