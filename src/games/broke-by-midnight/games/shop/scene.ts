import * as THREE from 'three';
import { HALF_Z, SHOP } from '../../sim/room';
import { Kit } from '../../party/kit';
import type { Scene } from '../../render/tables';
import { screen } from '../../screen';
import { onCounter } from '../counter';
import { counterCamera } from '../../render/framing';
import { PAWN } from '../../render/people';
import { board, loft, outline, pipe } from '../../render/deco';
import { rounded, slab, sweep } from '../../render/joinery';
import { BRASS, DEEP, IVORY, panel, WALNUT } from '../../render/fittings';

/** What he sells, small enough for a tray. Each stands at the origin. */
const WARES: ((k: Kit, x: number, y: number) => void)[] = [
  // Insurance: a little umbrella.
  (k, x, y) => {
    const ribs = new THREE.ConeGeometry(0.15, 0.085, 8, 1, true);
    k.add('satin', 0x1c6a5c, ribs, { x, y: y + 0.24, ry: 0.3 }).add('satin', 0x0e3a33, ribs, { x, y: y + 0.24, ry: 0.3, sx: -0.97, sz: 0.97 });
    k.add('metal', BRASS, pipe([[0, 0.3, 0], [0, 0.05, 0], [0.02, 0.018, 0], [0.05, 0.03, 0]], 0.008, 9, 5), { x, y });
  },
  // Shoes.
  (k, x, y) => {
    for (const s of [-1, 1]) {
      const at = { x: x + s * 0.075, z: s * 0.015, ry: s * 0.14 };
      k.add('satin', 0x140a08, board(outline([[-0.034, -0.12], [0.034, -0.12], [0.042, 0.02], [0.046, 0.08], [0.03, 0.125], [-0.03, 0.125], [-0.046, 0.08], [-0.042, 0.02]]), 0.018, 0.005), { ...at, y: y + 0.018, rx: Math.PI / 2 });
      k.ball('gloss', 0x6a2f16, 0.044, { ...at, y: y + 0.028, z: 0.065 + s * 0.015, sy: 0.85, sz: 1.35 }, 12);
      k.add('gloss', 0x4a1e0e, loft([[0, 0.078, -0.115, 0.05], [0.05, 0.072, -0.112, 0.03], [0.085, 0.062, -0.108, -0.03]], 0.03), { ...at, y: y + 0.018 });
    }
  },
  // Loaded dice.
  (k, x, y) => {
    for (const [d, turn] of [[-0.082, 0.2], [0.082, -0.25]]) {
      k.box('gloss', 0xf6ecd8, 0.115, 0.115, 0.115, { x: x + d, y: y + 0.058, ry: turn }, 0.018);
      const c = Math.cos(turn), n = Math.sin(turn);
      const pip = (a: number, b: number, out: number, up: boolean) => k.ball('satin', 0x9a1230, 0.012, up ? { x: x + d + a * c + b * n, y: y + 0.114, z: b * c - a * n, sy: 0.35 } : { x: x + d + a * c + out * n, y: y + 0.058 + b, z: out * c - a * n, sz: 0.4 }, 6);
      for (const o of [-0.03, 0, 0.03]) pip(o, o, 0.057, false);
      for (const a of [-0.03, 0.03]) for (const b of [-0.03, 0.03]) pip(a, b, 0, true);
    }
  },
  // Espresso.
  (k, x, y) => {
    k.turned('gloss', IVORY, [[0, 0.004], [0.06, 0], [0.12, 0.022], [0.115, 0.028], [0.05, 0.012]], { x, y }, 22);
    k.turned('gloss', IVORY, [[0.035, 0.012], [0.058, 0.04], [0.068, 0.1], [0.062, 0.102], [0.056, 0.08]], { x, y }, 22);
    k.tube('gloss', 0x2a120a, 0.06, 0.06, 0.004, { x, y: y + 0.086 }, 18);
    k.ring('gloss', IVORY, 0.026, 0.008, { x: x + 0.082, y: y + 0.06 });
  },
  // The glove on a spring.
  (k, x, y) => {
    for (let i = 0; i < 5; i++) k.ring('metal', 0xb8bcc0, 0.036, 0.008, { x, y: y + 0.014 + i * 0.022, rx: Math.PI / 2 + 0.12 });
    k.tube('satin', IVORY, 0.05, 0.045, 0.05, { x, y: y + 0.14 }, 14);
    k.ball('gloss', 0xa81c2c, 0.078, { x, y: y + 0.225, sz: 0.85, sy: 0.95 }, 14);
    k.pill('gloss', 0xa81c2c, 0.027, 0.045, { x: x + 0.072, y: y + 0.2, z: 0.03, rz: -0.25 });
  },
  // A coil of velvet rope.
  (k, x, y) => {
    for (let i = 0; i < 3; i++) k.ring('felt', 0x8a1c38, 0.1 - (i % 2) * 0.012, 0.021, { x, y: y + 0.022 + i * 0.036, rx: Math.PI / 2 });
    for (const s of [-1, 1]) { k.turned('metal', BRASS, [[0, 0], [0.026, 0.004], [0.026, 0.045], [0.012, 0.055], [0, 0.056]], { x: x + s * 0.1, y: y + 0.1, z: 0.03, rz: -s * 1.2 }, 12); k.ring('metal', BRASS, 0.018, 0.006, { x: x + s * 0.165, y: y + 0.125, z: 0.03 }); }
  },
];

/** Left with him and never fetched. Each stands at the origin. */
const PLEDGES: ((k: Kit) => void)[] = [
  // A cup.
  (k) => {
    k.turned('metal', BRASS, [[0.09, 0], [0.09, 0.03], [0.025, 0.07], [0.03, 0.13], [0.1, 0.19], [0.125, 0.36], [0.11, 0.36], [0.05, 0.2]], {}, 16);
    for (const s of [-1, 1]) k.ring('metal', BRASS, 0.05, 0.01, { x: s * 0.125, y: 0.27 });
  },
  // A clock for the mantelpiece.
  (k) => {
    k.add('wood', WALNUT, board(outline([[-0.2, 0], [0.2, 0], [0.2, 0.05], [0.14, 0.08], [0.14, 0.24], [0.09, 0.33], [0, 0.36], [-0.09, 0.33], [-0.14, 0.24], [-0.14, 0.08], [-0.2, 0.05]]), 0.12, 0.012), { z: -0.06 });
    k.tube('metal', BRASS, 0.105, 0.105, 0.02, { y: 0.21, z: 0.065, rx: Math.PI / 2 }, 20).tube('matte', IVORY, 0.09, 0.09, 0.012, { y: 0.21, z: 0.073, rx: Math.PI / 2 }, 20);
    for (const [r, l] of [[0, 0.07], [-0.5, 0.05]]) k.box('matte', 0x1c0e0b, 0.01, l, 0.004, { x: Math.sin(-r) * l / 2, y: 0.21 + Math.cos(r) * l / 2, z: 0.082, rz: r }, 0);
  },
  // A vase.
  (k) => { k.turned('gloss', 0x1d6f7a, [[0.06, 0], [0.12, 0.09], [0.135, 0.2], [0.1, 0.31], [0.045, 0.37], [0.07, 0.43], [0.06, 0.43]], {}, 18).turned('metal', BRASS, [[0.137, 0.185], [0.14, 0.2], [0.137, 0.215]], {}, 18); },
  // A gramophone.
  (k) => {
    k.box('wood', WALNUT, 0.3, 0.13, 0.26, { y: 0.065 }, 0.012).tube('matte', 0x140a0c, 0.115, 0.115, 0.012, { y: 0.14 }, 18);
    k.add('metal', BRASS, pipe([[0.1, 0.14, -0.1], [0.12, 0.27, -0.1], [0.05, 0.31, -0.04]], 0.014, 6, 6));
    k.turned('metal', BRASS, [[0.02, 0], [0.04, 0.1], [0.09, 0.18], [0.19, 0.23]], { x: 0.05, y: 0.31, z: -0.04, rx: 1, rz: 0.35 }, 14).turned('leather', 0x74172c, [[0.185, 0.226], [0.08, 0.17], [0.015, 0.02]], { x: 0.05, y: 0.31, z: -0.04, rx: 1, rz: 0.35 }, 14);
  },
  // A string of pearls on a velvet neck.
  (k) => { k.turned('felt', 0x3a1030, [[0.12, 0], [0.13, 0.06], [0.06, 0.2], [0.05, 0.33], [0, 0.34]], { sz: 0.7 }, 14); for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; k.ball('gloss', 0xf6ecd8, 0.016, { x: Math.cos(a) * 0.085, y: 0.19 - Math.sin(a) * 0.055, z: 0.03 + Math.sin(a) * 0.055 }, 6); } },
  // A candlestick for three.
  (k) => {
    k.turned('metal', BRASS, [[0.09, 0], [0.08, 0.025], [0.02, 0.05], [0.03, 0.12], [0.018, 0.2], [0.03, 0.3], [0, 0.31]], {}, 14).add('metal', BRASS, pipe([[-0.15, 0.3, 0], [-0.1, 0.22, 0], [0, 0.2, 0], [0.1, 0.22, 0], [0.15, 0.3, 0]], 0.012, 10, 5));
    for (const x of [-0.15, 0, 0.15]) k.tube('matte', IVORY, 0.016, 0.018, 0.13, { x, y: 0.37 }, 8);
  },
];

/** The four goods from the shop window, in the same order as the tags. */
function display() {
  const tray = new THREE.Group();
  const goods = [
    (k: Kit) => {
      k.add('matte', IVORY, loft([[0, 0.34, -0.07, 0.07], [0.048, 0.345, -0.072, 0.072]], 0.046, 0.009));
      const shoe = outline([[-0.162, 0.038], [-0.154, 0.08], [-0.135, 0.095], [-0.08, 0.11],
        [0.01, 0.205], [0.042, 0.211], [0.074, 0.174], [0.115, 0.174], [0.151, 0.20], [0.16, 0.038]]);
      k.add('satin', 0xd82722, board(shoe, 0.13, 0.018), { z: -0.065 });
      k.ball('matte', 0x57181d, 0.041, { x: 0.095, y: 0.177, sy: 0.32 }, 12);
      for (let i = 0; i < 3; i++) k.pill('matte', IVORY, 0.009, 0.045, { x: -0.059 + i * 0.025, y: 0.108 + i * 0.025, z: 0.066, rz: 1.85 });
      k.ball('matte', IVORY, 0.024, { x: 0.105, y: 0.116, z: 0.066, sz: 0.35 }, 12);
    },
    (k: Kit) => WARES[4](k, 0, 0),
    (k: Kit) => {
      for (const x of [-0.13, 0.13]) {
        k.turned('metal', BRASS, [[0, 0], [0.056, 0], [0.056, 0.018], [0.015, 0.04], [0.015, 0.2]], { x }, 16);
        k.ball('metal', 0xffc749, 0.041, { x, y: 0.2 }, 14);
      }
      k.add('felt', 0xce1334, pipe([[-0.13, 0.17, 0], [0, 0.096, 0], [0.13, 0.17, 0]], 0.019, 12, 8));
    },
    (k: Kit) => WARES[3](k, 0, 0),
  ].map((draw) => {
    const k = new Kit();
    draw(k);
    const model = k.build(false);
    tray.add(model);
    return model;
  });
  return (camera: THREE.PerspectiveCamera) => {
    const items = screen.querySelectorAll<HTMLElement>('#panel .ware i');
    if (items.length !== goods.length) return;
    items.forEach((item, i) => {
      const goodsButton = item.parentElement!;
      const box = item.getBoundingClientRect();
      const lifted = goodsButton.matches(':enabled:is(:hover, :focus-visible)');
      const size = Math.min(box.width, box.height * 1.12);
      const model = goods[i];
      onCounter(camera, model, box.left + box.width / 2, box.bottom - (lifted ? 0.27 : 0.17) * size, size * [2.54, 2.35, 2.38, 3.35][i]);
      model.rotation.set(0, -Math.atan2(model.position.x, -model.position.z), 0);
      model.rotateX(0.35 + Math.atan2(model.position.y, -model.position.z));
      if (i === 0) model.rotateY(-0.2);
      if (goodsButton.matches(':disabled')) model.scale.multiplyScalar(0.68);
    });
    return tray;
  };
}

export function scene(): Scene {
  const shelf = display();
  return {
    counter: (_w, camera) => shelf(camera),
    staff: [PAWN, SHOP.x, SHOP.z + 0.75, Math.PI, 0],
    still({ k, calm, sign }) {
      k.from(SHOP.x, 0, SHOP.z, Math.PI);
      const plan = rounded(4.86, 0.9, [0.3, 0.06, 0.06, 0.3], 7);
      k.add('wood', DEEP, sweep(plan, [[0.06, 0], [0.06, 0.09], [0.045, 0.115], [0, 0.125]]));
      k.add('wood', WALNUT, sweep(plan, [[0, 0.12], [0, 0.94], [0.03, 0.965]]));
      k.add('metal', BRASS, sweep(plan, [[0.01, 0.95], [0.055, 0.955], [0.076, 0.975], [0.082, 1], [0.074, 1.025], [0.05, 1.042], [0.022, 1.045], [0.01, 1.035]]));
      k.add('felt', 0x17503f, slab(rounded(4.9, 0.94, [0.31, 0.07, 0.07, 0.31], 7), 1.037));
      for (let i = -2; i <= 2; i++) panel(k, i * 0.85, 0.53, 0.45, 0.72, 0.68);
      // Round ribs between the panels and about both corners.
      const ribs: [number, number][] = [-1.5, -0.5, 0.5, 1.5].map((i) => [i * 0.85, 0.45]);
      for (const s of [-1, 1]) for (const a of [0.12, 0.45, 0.79, 1.12, 1.45]) ribs.push([s * (2.13 + Math.sin(a) * 0.3), 0.15 + Math.cos(a) * 0.3]);
      for (const [x, z] of ribs) k.tube('wood', WALNUT, 0.036, 0.036, 0.72, { x, y: 0.53, z }, 8);
      for (const s of [-1, 1]) for (const [d, w] of [[s * 0.13, 0.48]]) { k.from(SHOP.x - s * 2.43, 0, SHOP.z, Math.PI + s * Math.PI / 2); panel(k, d, 0.53, 0, w, 0.68); }
      k.from(SHOP.x, 0, SHOP.z, Math.PI);
      // Everything he sells, on trays, clear of the man himself.
      [-2.02, -1.55, 1.55, 2.02].forEach((x, i) => {
        k.box('wood', DEEP, 0.54, 0.03, 0.42, { x, y: 1.05, z: 0.1 }, 0.012);
        k.box('metal', BRASS, 0.5, 0.014, 0.38, { x, y: 1.069, z: 0.1 }, 0);
        k.box('felt', 0x6a1626, 0.475, 0.014, 0.355, { x, y: 1.076, z: 0.1 }, 0);
        k.from(SHOP.x, 0, SHOP.z - 0.1, Math.PI);
        WARES[[0, 1, 4, 5][i]](k, x, 1.083);
        k.from(SHOP.x, 0, SHOP.z, Math.PI);
      });
      // What people left with him, on one lit shelf.
      k.box('wood', WALNUT, 5, 0.07, 0.4, { y: 1.72, z: -1.38 }, 0.02);
      k.box('metal', BRASS, 4.96, 0.02, 0.014, { y: 1.72, z: -1.175 }, 0);
      k.box('glow', 0xffc268, 4.8, 0.018, 0.05, { y: 1.682, z: -1.45, bright: 1.7 }, 0);
      PLEDGES.forEach((one, i) => { k.from(SHOP.x - (i - 2.5) * 0.82, 1.755, SHOP.z + 1.36, Math.PI); one(k); });
      k.from(SHOP.x, 0, SHOP.z, Math.PI);
      // The three brass balls of his trade.
      k.add('metal', BRASS, pipe([[0, 0, 0], [0, 0.1, 0.2], [0, 0.04, 0.42]], 0.018, 8, 6), { x: 2.98, y: 2.75, z: -1.58 });
      k.box('metal', BRASS, 0.12, 0.2, 0.03, { x: 2.92, y: 2.76, z: -1.57 }, 0.012);
      for (const [x, y] of [[-0.21, 2.44], [0.21, 2.44], [0, 2.1]]) {
        k.ball('metal', BRASS, 0.17, { x: 2.92 + x, y, z: -1.17 }, 20);
        k.add('metal', BRASS, pipe([[x, y, 0], [0, 2.79, 0]], 0.007, 1, 4), { x: 2.92, z: -1.17 });
      }
      // A stepped canopy with bulbs along its edge.
      calm.from(SHOP.x, 0, SHOP.z, Math.PI);
      for (const [w, y, d] of [[5.3, 2.92, 0.95], [5.02, 3.05, 0.8], [4.7, 3.17, 0.64]]) {
        calm.box('wood', w === 5.02 ? 0x74172c : WALNUT, w, 0.13, d, { y, z: d / 2 - 1.6 }, 0);
        calm.box('metal', BRASS, w + 0.03, 0.022, d + 0.015, { y: y - 0.056, z: d / 2 - 1.6 }, 0);
      }
      for (let i = 0; i < 15; i++) calm.ball('glow', 0xffd79a, 0.036, { x: (i - 7) * 0.36, y: 2.93, z: -0.64, bright: 1.9 }, 8);
      calm.box('glow', 0xffc878, 4.9, 0.02, 0.06, { y: 2.85, z: -0.85, bright: 1.6 }, 0);
      sign('PAWN', 0xffd23c, 1, SHOP.x, 4.02, HALF_Z - 0.7, Math.PI);
    },
    camera(shot) {
      counterCamera(shot);
      shot.eye.x = shot.x;
      shot.target.x = shot.x;
      shot.eye.y = 1.72;
    },
  };
}
