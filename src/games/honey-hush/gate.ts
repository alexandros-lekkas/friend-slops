import { Group, IcosahedronGeometry } from 'three';
import { ball, shape, solid, surface, tube } from '../../render/kit';

/** A snow-capped cave mouth, with a single enormous paw guarding honey. */
export default function gate() {
  const g = new Group();
  g.add(solid(Array.from({ length: 9 }, (_, i) => {
    const a = i / 8 * Math.PI;
    return shape(new IcosahedronGeometry(1, 1), '#6e7880', undefined, { at: [Math.cos(a) * 3.4, Math.sin(a) * 3.7, 0], size: [1.1, 1.25, 1.15] });
  }).concat(Array.from({ length: 7 }, (_, i) => {
    const a = (i + 1) / 8 * Math.PI;
    return shape(ball(1, 12), '#dce8e8', undefined, { at: [Math.cos(a) * 3.6, Math.sin(a) * 3.85 + 0.55, 0], size: [1.15, 0.36, 1.1] });
  })), surface));
  g.add(solid([
    shape(ball(1), '#655043', undefined, { at: [-1.65, 0.4, 0.65], size: [1.15, 0.5, 1.3] }),
    shape(tube(0.55, 0.42, 0.85), '#bb6e2b', undefined, { at: [1.3, 0.42, 0.2] }),
    shape(tube(0.5, 0.5, 0.04), '#eeb33c', undefined, { at: [1.3, 0.86, 0.2] }),
  ], surface));
  return g;
}
