import type { CameraSetup } from '../render/framing';

/** At the curved edge, facing the shoe. Lean in to see the dealer draw without leaving the stool. */
export function cardTable(x: number, z: number, near: () => number): CameraSetup {
  return ({ eye, target, portrait }) => {
    const lean = near(), a = Math.atan2(eye.x - x, eye.z - z);
    eye.y = 1.56;
    eye.x -= Math.sin(a) * lean * 0.09;
    eye.z -= Math.cos(a) * lean * 0.09;
    target.set(x, 0.69 + lean * 0.09, z + (portrait ? 0.14 : 0.35));
    return { lens: (portrait ? 82 : 63) - lean * 3, glance: 0.18 };
  };
}
