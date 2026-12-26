import * as THREE from 'three';
import type { Actor } from '../../src/render/stage';

export interface Shot { id: string; seconds: number; at: number }
const ease = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const { sin, cos, PI } = Math;

// Gate is straight down -Z. On the pier, +Z takes us out to sea.
export function direct(shot: Shot, t: number, camera: THREE.PerspectiveCamera, cast: Actor[]) {
  const tall = camera.aspect < 1, n = shot.seconds, u = Math.max(0, t / n);
  const frame = (from: number[], to: number[], fov: number) => {
    camera.position.fromArray(from);
    camera.lookAt(to[0], to[1], to[2]);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };
  const put = (i: number, x: number, z: number, yaw: number, speed = 0, jump = -1, scared = 0) => {
    const { p, person } = cast[i];
    const y = Math.max(0, jump * (5.4 - 7.5 * jump));
    Object.assign(p, { x, y, z, yaw, aim: yaw, speed, vx: speed * sin(yaw), vz: speed * cos(yaw),
      vy: y ? 5.4 - 15 * jump : 0, grounded: !y });
    person.update(p, 1 / 60, shot.at + t + 2, { scared });
  };
  for (const a of cast) a.person.root.visible = false;
  switch (shot.id) {
    case 'jump':
    case 'wait':
    case 'together': {
      const first = shot.id === 'jump', wait = shot.id === 'wait';
      const turn = wait ? ease(u * 3) : first ? 0 : 1 - ease(u * 7);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * (tall ? .82 : 1.02);
        const jump = first ? t + (i === 3 ? .02 : .52) : wait ? -1 : t - .18;
        put(i, x, 4 + (tall ? [-.56, 0, .08, -.56][i] : -.16 * x*x),
          (i === 3 ? -1.22 * (wait ? ease((u-.32)*4) : 1) : 1.12) * turn, 0, jump);
      }
      const slide = first ? 1 - ease(u * 1.4) : 0;
      frame([slide * .32, 1.06, (tall ? 10.62 : 9.93) - slide * .2],
        [slide * .1 - .14, tall ? 1.54 : 1.89, 4], tall ? 58 : 38);
      break;
    }
    case 'rush': {
      // Pass the same mark three times, then once after a rest.
      const speed = tall ? 6 : 4.6;
      for (let i = 0; i < 4; i++) {
        const pass = n - (i === 3 ? .35 : (tall ? 1.2 - .18*i : 1.6 - .25*i));
        put(i, [-.56,.74,-.7,.48][i], 11 + speed * (t - pass), 0, speed, i===3 ? t-pass+.52 : -1);
      }
      frame([0,1.22,11 - 2*(1-u)], [0,1.07,4], tall ? 79 : 47);
      break;
    }
    case 'gate': {
      const speed = tall ? 5 : 3.6;
      for (let i = 0; i < 4; i++) {
        const left = n - t - [1.08,.84,.64,0][i];
        if (left >= 0) put(i, [-.8,.79,-.08,.39][i], speed * left - 2.08, PI, speed, .56 - left);
      }
      frame([1.2*(1-u), 2.32 - 1.2*u, 4.4 + (n-t)*speed*.78], [0, 1.43 + u, 0], tall ? 69 : 50);
      break;
    }
    case 'boat': {
      const z = 7 + u * 11;
      for (let i = 0; i < 3; i++) put(i, [-.86,.8,0][i], z + [0,.7,2][i], 0, 11/n);
      frame([1 + u*5, 3.1 + u*3.6, z - (tall ? 5 : 4)], [1.52, .75, z+1.35], tall ? 70 : 48);
      break;
    }
    case 'mask': {
      const z = 6 + 13*u, gap = 4.6 - 2.7*u;
      for (let i = 0; i < 3; i++) put(i, [-.84,.84,-.48][i], z + [0,1,2.6][i], 0, 13/n, -1, 1);
      put(4, .08, z-gap, 0, 13/n);
      frame([.22, 1.54, z + (tall ? 6 : 5.4) - 5.52*ease((u-.19)*1.62)], [0,1.35 + .87*ease((u-.4)*2),z-gap], tall ? 64 : 40);
      break;
    }
    case 'late': {
      const z = 5 + 14*u, gap = 5 - 3.15*ease(u);
      put(4, -.52, z, 0, 14/n);
      put(3, .68, z-gap, 0, 14/n + 1.3, t-n*.4+.32);
      const pan = ease(u * 2.8), back = ease((u-.39)*2.64);
      const focus = z - pan * (gap * (1 - .55*back));
      frame([4.6 + back*(tall ? 2.2 : .74), 2.2 + back*.95, focus + (tall ? -.52 : .24)],
        [0,1.48,focus], tall ? 63 : 40);
      break;
    }
    default: throw Error(shot.id);
  }
}
