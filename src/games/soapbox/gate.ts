import { Group } from 'three';
import { box, shape, solid, surface, tube } from '../../render/kit';
import { CANVAS, PLASTER, WOOD_X } from '../../render/patterns';

/** A bath perched above the plaza path, between two ochre houses. */
export default function gate() {
  const out = new Group();
  out.add(solid([
    shape(box(2.1, 3.8, 1.3), '#cb7551', PLASTER, { at: [-3.5, 1.9, 0] }),
    shape(box(2.1, 3.4, 1.3), '#e4bf8b', PLASTER, { at: [3.5, 1.7, 0] }),
    shape(box(0.35, 0.25, 3.4), '#754834', WOOD_X, { at: [-3.5, 3.92, 0] }),
    shape(box(0.35, 0.25, 3.4), '#754834', WOOD_X, { at: [3.5, 3.52, 0] }),
    shape(box(1.9, 0.5, 0.95), '#f2e4cd', PLASTER, { at: [0, 3.1, 0] }),
    shape(box(0.12, 1.4, 0.12), '#5f4537', WOOD_X, { at: [-1.1, 2.35, 0] }),
    shape(box(0.12, 1.4, 0.12), '#5f4537', WOOD_X, { at: [1.1, 2.35, 0] }),
    shape(box(2.3, 0.12, 0.12), '#5f4537', WOOD_X, { at: [0, 3.05, 0] }),
    shape(box(1.2, 0.76, 1.45), '#e4e5d9', PLASTER, { at: [0, 0.78, 0] }),
    shape(box(1.35, 0.15, 1.6), '#fff4db', PLASTER, { at: [0, 1.19, 0] }),
    shape(box(1.35, 0.28, 0.17), '#fff4db', PLASTER, { at: [0, 1.05, 0.79] }),
    shape(box(1.35, 0.28, 0.17), '#fff4db', PLASTER, { at: [0, 1.05, -0.79] }),
    ...[-0.65, 0.65].map(x => shape(tube(0.24, 0.24, 0.12, 12), '#45413c', WOOD_X, { at: [x, 0.35, 0.6], turn: [0, 0, Math.PI / 2] })),
    ...[-0.6, 0, 0.6].map((x, i) => shape(box(0.38, 0.57, 0.08), ['#db6653', '#f7dc8f', '#86bdb1'][i], CANVAS, { at: [x, 2.56, 0.05] })),
  ], surface));
  return out;
}
