/** A glance leads the turn. All the expressions deform the same two spots, including the closed arcs. */
import * as THREE from 'three';

export type Expression = 'plain' | 'happy' | 'wide' | 'sleepy' | 'narrow' | 'puzzled' | 'surprised';

export class Eyes {
  readonly gaze = new THREE.Vector2();
  readonly turn = new THREE.Vector2();
  readonly velocity = new THREE.Vector2();
  private delta = new THREE.Vector2();
  private shape = { happy: 0, wide: 0, sleepy: 0, narrow: 0, puzzled: 0 };

  follow(dt: number, target: THREE.Vector2, expression: Expression, blink: number) {
    const { turn, gaze, velocity, delta, shape } = this;
    for (let left = Math.min(dt, .1); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      turn.lerp(gaze, 1 - Math.exp(-5 * h));
      velocity.addScaledVector(delta.subVectors(target, gaze), 1100 * h).multiplyScalar(Math.exp(-39 * h));
      gaze.addScaledVector(velocity, h);
    }
    const blend = 1 - Math.exp(-13 * dt);
    for (const k in shape) {
      const key = k as keyof typeof shape;
      const to = key === expression ? 1 : key === 'wide' && expression === 'surprised' ? 1.55 : 0;
      shape[key] += (to - shape[key]) * blend;
    }
    return { ...shape, x: gaze.x, y: gaze.y, dx: velocity.x, dy: velocity.y, blink };
  }
}
