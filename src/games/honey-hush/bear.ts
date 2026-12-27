import { Group, Mesh, MeshBasicMaterial, type BufferGeometry } from 'three';
import { ball, shape, solid, surface, tube } from '../../render/kit';

const FUR = '#655043', DARK = '#382d29', LIGHT = '#98775b';
const ell = (color: string, at: [number, number, number], size: [number, number, number], detail = 20) => shape(ball(1, detail), color, 0.38, { at, size });

/** A heavy pear-shaped sleeper. The face, ears and paws are separate moving masses. */
export function bear() {
  const root = new Group(), body = new Group(), chest = new Group(), head = new Group(), jaw = new Group();
  root.add(body); body.add(chest); chest.position.y = 1.65;
  const fur: BufferGeometry[] = [ell(FUR, [0, 0, 0], [2.05, 1.8, 1.65]), ell(LIGHT, [0, -0.3, 1.35], [1.2, 1.2, 0.4])];
  // Overlapping tapered locks follow the shoulders, rather than a smooth toy outline.
  for (let i = 0; i < 72; i++) {
    const a = i * 2.39996, y = (i % 9) / 8 * 2.6 - 1.1, r = Math.sqrt(Math.max(0, 1 - (y / 2) ** 2));
    fur.push(shape(tube(0.18, 0.015, 0.52, 5), i % 3 ? FUR : '#756052', undefined, { at: [Math.sin(a) * 1.93 * r, y, Math.cos(a) * 1.58 * r], turn: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.45] }));
  }
  chest.add(solid(fur, surface));
  chest.add(head); head.position.set(0, 1.35, 0.75);
  head.add(solid([
    ell(FUR, [0, 0, 0], [1.3, 1.02, 1.1]),
    ell(LIGHT, [0, -0.28, 0.91], [0.79, 0.52, 0.54]),
    ell(DARK, [0, -0.05, 1.36], [0.39, 0.24, 0.2]),
  ], surface));
  const ears = [-1, 1].map(s => {
    const ear = new Group(); ear.position.set(s * 1.02, 0.7, -0.12);
    ear.add(solid([ell(FUR, [0, 0, 0], [0.45, 0.48, 0.3]), ell('#aa8165', [0, 0.02, 0.25], [0.27, 0.3, 0.1])], surface));
    head.add(ear); return ear;
  });
  const bubble = new Mesh(ball(1, 20), new MeshBasicMaterial({ color: '#c2e2e9', transparent: true, opacity: 0.3, depthWrite: false }));
  bubble.position.set(0.2, 0.02, 1.64); head.add(bubble);
  const eyes = [-1, 1].map(s => {
    const eye = new Group(); eye.position.set(s * 0.54, 0.14, 0.95);
    eye.add(solid([ell('#ecd8aa', [0, 0, 0], [0.19, 0.17, 0.1]), ell('#201a18', [-s * 0.025, 0, 0.08], [0.076, 0.11, 0.04])], surface));
    head.add(eye); return eye;
  });
  const brows = [-1, 1].map(s => {
    const brow = solid([ell(DARK, [0, 0, 0], [0.35, 0.095, 0.12])], surface);
    brow.position.set(s * 0.53, 0.34, 1); head.add(brow); return brow;
  });
  head.add(jaw); jaw.position.set(0, -0.53, 0.8);
  jaw.add(solid([ell(DARK, [0, 0, 0.19], [0.54, 0.27, 0.46]), ell(LIGHT, [0, -0.12, 0.15], [0.61, 0.19, 0.46])], surface));
  const paws = [-1, 1].map(s => {
    const paw = new Group(); paw.position.set(s * 1.6, 1.25, 0.75);
    paw.add(solid([ell(FUR, [s * 0.12, -0.35, 0.35], [0.68, 1.02, 0.85]), ell(DARK, [s * 0.16, -1.02, 0.92], [0.72, 0.34, 0.72]),
      ...[-1, 0, 1].map(k => ell('#bda782', [s * 0.16 + k * 0.3, -1.02, 1.5], [0.1, 0.12, 0.23], 10))], surface));
    body.add(paw); return paw;
  });
  body.add(solid([-1, 1].map(s => ell(FUR, [s * 1.25, 0.35, 0.8], [0.95, 0.5, 1.2])), surface));
  return { root, body, chest, head, jaw, eyes, brows, paws, ears, bubble };
}
