/** The same rail, sightline and local prop mount for Hold’em and Liar's Dice. */
import * as THREE from 'three';
import type { Body, Wardrobe } from '../../../render/bodies';
import { LOOKS } from '../render/people';
import { TOP, base, rail } from '../render/furniture';
import { circle, moved } from '../render/joinery';
import { cloth } from '../render/prints';
import type { CameraSetup } from '../render/framing';
import type { Tables } from '../render/tables';
import type { World } from '../sim/world';
import { PLACES, ROUND_ANGLES } from '../sim/room';
import { watch } from './pins';
import type { Spot } from './chips';

export function roundTable(tables: Tables, s: number, colour = '#123329') {
  const { x, z } = PLACES[s], top = circle(1.34, 96), k = tables.side.from(x, 0, z);
  rail(k, top, { wide: 0.21, high: 0.174, color: 0x360711, swell: ([u, v]) => {
    const seam = Math.max(0, -Math.cos(8 * Math.atan2(u, v))) ** 12;
    return [0, seam * 0.77];
  } });
  base(k, circle(1.26, 48), { lean: 0.23 });
  const print = cloth(2.7, 2.7, colour, (g) => {
    const pool = g.createRadialGradient(0, 0, 0.13, 0, 0, 1.34);
    pool.addColorStop(0, '#ffda7610'); pool.addColorStop(0.52, '#041c1918'); pool.addColorStop(1, '#0710128a');
    g.save(); g.fillStyle = pool; g.fillRect(-1.35, -1.35, 2.7, 2.7); g.restore();
    for (const radius of [1.18, 1.195]) {
      g.lineWidth = radius === 1.18 ? 0.006 : 0.002;
      g.beginPath(); g.arc(0, 0, radius, 0, 2 * Math.PI); g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.beginPath(); g.moveTo(0, 1.08); g.lineTo(-0.027, 1.124); g.lineTo(0, 1.162); g.lineTo(0.027, 1.124); g.fill();
    }
  });
  watch(tables.cloth(moved(top, x, z), TOP, print, 2.7, 2.7, x, z));
  tables.rug(circle(2.61, 64), x, z, 0x54162b, 0x163635);
  tables.stools(s);
  function before(seat: number, out: number, side = 0): Spot {
    const a = ROUND_ANGLES[seat] * Math.PI / 180;
    return [x + Math.sin(a) * out + Math.cos(a) * side, z + Math.cos(a) * out - Math.sin(a) * side];
  }
  return before;
}

export const roundCamera: CameraSetup = ({ eye, target, x, z, portrait }) => {
  eye.y = 1.54;
  target.set(x, 0.966, z);
  return { lens: portrait ? 91 : 59, glance: portrait ? 0.31 : 0.23 };
};

/** The object belongs to one camera and one outfit. Cancel it as soon as the seat is left. */
export interface Held {
  frame(camera: THREE.PerspectiveCamera, dt: number, w: World, id: number): void;
  cancel(): void;
}
export function attach<T extends THREE.Group & { dispose(): void }>(make: (body: Body) => T) {
  let key = '', held: T | undefined;
  return (eye: THREE.PerspectiveCamera, look: number, wardrobe: Wardrobe) => {
    const next = LOOKS[look % LOOKS.length].key;
    if (key !== next) {
      const body = wardrobe.body(next);
      if (!body.ready) return;
      held?.removeFromParent();
      held?.dispose();
      key = next;
      held = make(body);
      eye.add(held);
    }
    return held;
  };
}
