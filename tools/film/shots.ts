import * as THREE from 'three';
import type { Actor } from '../../src/render/stage';

export interface Shot {
  id: string;
  seconds: number;
  at: number;
}
const ease = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const { sin, cos, PI } = Math;

// Gate is straight down -Z. On the pier, +Z takes us out to sea.
export function direct(shot: Shot, t: number, camera: THREE.PerspectiveCamera, cast: Actor[]) {
  const tall = camera.aspect < 1,
    n = shot.seconds,
    u = Math.max(0, t / n);
  const frame = (from: number[], to: number[], fov: number) => {
    camera.position.fromArray(from);
    camera.lookAt(to[0], to[1], to[2]);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };
  const put = (i: number, x: number, z: number, yaw: number, speed = 0, jump = -1, floor = 0) => {
    const { p, person } = cast[i];
    const y = Math.max(0, jump * (5.4 - 7.5 * jump));
    Object.assign(p, { x, y: floor + y, z, yaw, aim: yaw, speed, vx: speed * sin(yaw), vz: speed * cos(yaw), vy: y ? 5.4 - 15 * jump : 0, grounded: !y });
    const watch = shot.id === 'together' && t > 0.94;
    const look = watch ? { x: -1.8, y: 2, z: 5.6 } : undefined;
    person.update(p, 1 / 60, shot.at + t + 2, { scared: 0, look, start: watch });
  };
  for (const a of cast) a.person.root.visible = false;
  switch (shot.id) {
    case 'jump':
    case 'wait':
    case 'together': {
      const first = shot.id === 'jump',
        wait = shot.id === 'wait';
      const turn = wait ? ease(u * 3) : first ? 0 : 1 - ease(u * 7);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * (tall ? 0.82 : 1.02);
        const jump = first ? t + (i === 3 ? 0.1 : 0.61) : wait ? -1 : t - 0.18;
        put(
          i,
          x,
          4 + (tall ? [-0.56, 0, 0, 0.28][i] : i === 3 ? 0.36 : -0.16 * x * x),
          first ? PI * ease((t - n + (i === 3 ? 0.46 : 0.88)) / 0.43) : (i === 3 ? -1.22 * (wait ? ease((u - 0.32) * 4) : 1) : 1.12) * turn,
          0,
          jump
        );
      }
      const slide = first ? 1 - ease(u * 1.54) : 0;
      frame(
        [slide * 1.28, tall ? 0.73 : 0.46, (tall ? 10.92 : 9.9) - slide * (tall ? 0.68 : 0.95)],
        [slide * 0.29 - 0.07, tall ? 1.74 : 1.86, 4],
        tall ? 58 : 39
      );
      break;
    }
    case 'gate': {
      const speed = tall ? 5 : 3.6;
      for (let i = 0; i < 4; i++) {
        const left = n - t - [1.08, 0.84, 0.64, 0][i];
        if (left >= 0) put(i, [-0.8, 0.79, -0.08, 0.39][i], speed * left - 2.08, PI, speed, 0.56 - left);
      }
      frame([-1.92 * (1 - u), 2.32 - 1.2 * u, 4.4 + (n - t) * speed * 0.78], [0, 1.43 + u, 0], tall ? 69 : 50);
      break;
    }
    case 'boat': {
      const z = 10 + u * 8;
      put(0, -0.62, z, 0, 8 / n);
      put(1, 0.22, z + 1.44, 0, 8 / n);
      // Leave the planks on the last beat and come down inside the lit hull.
      const jump = t - n + 0.89,
        cross = ease(jump / 0.72);
      put(2, 0.89 + cross * 2.7, z + 2.64, 1.1 * ease((jump + 0.2) * 5), 8 / n, jump, -0.57 * cross);
      const push = ease((jump + 0.25) / 0.85);
      frame(
        [1 + u * 4.5, 3.1 + u * 2.9, z - (tall ? 6.25 : 4)],
        [(tall ? 0.54 + u * 1.24 : 1.65) + push * 1.36, 0.75 - push * 0.33, z + 1.35 + push],
        tall ? 75 - 25 * push : 46 - 15 * push
      );
      break;
    }
    case 'mask': {
      const z = 6 + 13 * u,
        gap = 4.6 - 2.7 * u;
      for (let i = 0; i < 3; i++) put(i, [-0.84, 0.84, -0.48][i], z + [0, 1, 2.6][i], 0, 13 / n);
      put(4, 0.08, z - gap, 0, 13 / n);
      frame([0.22, 1.54, z + (tall ? 6 : 5.4) - 5.52 * ease((u - 0.19) * 1.62)], [0, 1.35 + 0.87 * ease((u - 0.4) * 2), z - gap], tall ? 64 : 40);
      break;
    }
    case 'late': {
      const z = 5 + 14 * u,
        gap = 4.6 - 2.67 * ease((u - 0.04) * 2.1);
      put(4, 0.04, z, 0, 14 / n);
      put(3, -0.45, z - gap, 0, 14 / n + 1.3, t - n * 0.27 + 0.32);
      const pan = ease(u * 4.4),
        back = ease((u - 0.16) * 5.25);
      const focus = z - pan * (gap * (1 - 0.55 * back));
      frame([-4.72 - back * (tall ? 2.34 : 0.16), 1.82 + back * (tall ? 1.1 : 0.5), focus + 0.27], [0, 1.34, focus], tall ? 63 : 40);
      break;
    }
    default:
      throw Error(shot.id);
  }
}
