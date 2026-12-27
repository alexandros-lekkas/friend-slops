import { BufferAttribute, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Object3D } from 'three';
import { blade, roof, shape, solid, surface, wall, windowFrame } from '../../render/kit';
import { PLASTER, SMOOTH, STONE, WOOD_X, WORN } from '../../render/patterns';
import { boulder, rock } from '../../render/plants';
import { INK, bulb, knob, loose, ring, rod, slab, type Parts } from './parts';
import { BOW, type Reef, type Turn } from './rules';

/** How far apart the lanes are, and metres for each step of the way. */
export const LANE = 4.4, SCALE = 3.5, EYE = BOW - 2.7;
const DEEP = 34;

function kelp(tall: number, seed: number) {
  return blade(Array.from({ length: 9 }, (_, i) => [Math.sin(i * 0.8 + seed) * 0.35, tall * i / 8, Math.cos(i * 0.6 + seed) * 0.2]), (t) => 0.2 * Math.sin(Math.min(1, t + 0.12) * Math.PI) + 0.02, '#4f6a2e', { tip: '#93a04a' });
}
const mine = (): Parts => [knob(0.95, '#39302f', [0, 0, 0], [1, 1, 1], WORN, 20), rod(0.05, 7, INK, [0, -4, 0]),
  ...Array.from({ length: 11 }, (_, i) => {
    const up = 1 - (i + 0.5) / 5.5, a = i * 2.4, flat = Math.sqrt(1 - up * up);
    return knob(0.16, '#c4452f', [Math.cos(a) * flat, up, Math.sin(a) * flat], [1, 1, 1], SMOOTH, 8);
  }), ring(0.96, 0.05, '#c4452f', [0, 0, 0], [Math.PI / 2, 0, 0])];

/** One wall across the way, with one of its three lanes open. */
function reef(parent: Object3D) {
  const root = new Group(), lanes: Group[] = [], lamps = new Group();
  parent.add(root);
  root.add(lamps);
  // Somebody has been here before and hung lamps on both sides of the way through.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) bulb(lamps, [s * (1.95 + Math.sin(i * 1.9) * 0.16), -1.7 + i * 1.25, 1.7], 0.17).material.color.set('#ffc35c').multiplyScalar(1.7);
  const big = boulder(), small = rock();
  const stones = (list: [number, number, number, number, number][]) => list.map(([x, y, z, size, turn], i) => (i % 3 ? small : big).clone().rotateY(turn).scale(size, size * (i % 2 ? 1.25 : 1), size).translate(x, y, z));
  for (const lane of [-1, 0, 1]) {
    const g = new Group();
    g.position.x = lane * LANE;
    g.add(solid([...stones([[0, -3.2, 0, 1.15, lane * 2], [-0.8, -0.9, 0.2, 1.25, 1.2], [0.9, -0.5, -0.2, 1.3, 2.9], [0.1, 1.2, 0, 0.92, lane + 4], [-0.5, 3.4, 0.1, 1.1, 0.4], [0.8, 4.4, 0, 1.2, 2]])], surface));
    if (lane) loose(g, mine(), [lane * -0.2, 2.3, 2.2]);
    root.add(g);
    lanes.push(g);
  }
  root.add(solid(stones([[-12.6, -3, 0, 1.9, 1], [-12, 0.4, 0, 2.2, 2], [-12.4, 4.4, 0, 1.9, 3], [12.6, -3, 0, 1.9, 4], [12, 0.2, 0, 2.2, 5], [12.4, 4.4, 0, 1.9, 0.3]]), surface));
  const moss = [-2, 2].flatMap((x) => [0, 1].map((i) => kelp(2.4 + i, i + x).translate(x * (1 + i * 0.12), -3, 1 + i * 0.4)));
  root.add(solid(moss, surface));
  return { root, set(open: Turn) {
    lanes.forEach((g, i) => { g.visible = i - 1 !== open; });
    lamps.position.x = open * LANE;
  } };
}

function harbour(parent: Object3D) {
  const parts: Parts = [shape(slab(60, 0.3, 40, '#2f8790', [0, 0, 0]), '#3c98a0', SMOOTH, { at: [0, -0.4, -26] })];
  for (const [i, x] of [-9, -5.4, 3.4, 7.2, 11].entries()) {
    const w = 3 + i % 2 * 0.5, h = 2.6 + (i * 5 % 3) * 0.7, z = -24 - i % 2 * 2;
    parts.push(wall(w, h, 'plaster', 2.4, ['#e7c08a', '#d98a6c', '#efe0b6', '#9fc0b4', '#e2a45f'][i]).translate(x, 0.5, z), roof(w + 0.5, 3).translate(x, 0.5 + h, z), windowFrame(0.7, 0.9).translate(x - 0.7, 1.5, z + 1.24), windowFrame(0.7, 0.9).translate(x + 0.7, 1.5, z + 1.24));
  }
  parts.push(slab(26, 0.9, 5, '#8d8069', [0, 0.05, -24.5], [0, 0, 0], STONE), rod(1.1, 6, '#f3ead6', [-0.6, 3, -27], [0, 0, 0], PLASTER, 0.75), rod(1, 1.1, '#c9452f', [-0.6, 2.6, -27], [0, 0, 0], PLASTER, 0.92), rod(0.84, 1.1, '#c9452f', [-0.6, 4.8, -27], [0, 0, 0], PLASTER, 0.78), rod(0.62, 0.8, '#ffd98a', [-0.6, 6.4, -27], [0, 0, 0], 10), rod(0.8, 0.7, '#c9452f', [-0.6, 7.1, -27], [0, 0, 0], PLASTER, 0.05));
  for (let i = 0; i < 9; i++) parts.push(rod(0.09, 1.5, '#5c402f', [(i - 4) * 2.6, 0, -21.8], [0, 0, 0], WOOD_X));
  // Bunting from the lighthouse, for whoever comes home.
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) parts.push(rod(0.17, 0.02, ['#d4432f', '#eab02c', '#2f86c4', '#f3ead6'][i % 4], [-0.6 + s * (1 + i * 0.85), 5.6 - i * 0.5 + (i - 4) ** 2 * 0.03, -25.9], [Math.PI / 2, 0, Math.PI], WORN, 0.01, 3));
  const g = loose(parent, parts);
  g.visible = false;
  return g;
}

export function squid(parent: Object3D) {
  const root = new Group(), flesh = '#d2665c', dark = '#a13f52', arms: Group[] = [];
  parent.add(root);
  const body = loose(root, [knob(0.62, flesh, [0, 0.62, -0.1], [1, 1.55, 0.8], SMOOTH, 24), knob(0.4, dark, [-0.52, 1.1, -0.2], [1, 1.1, 0.3], SMOOTH), knob(0.4, dark, [0.52, 1.1, -0.2], [1, 1.1, 0.3], SMOOTH), knob(0.5, flesh, [0, 0, 0], [1.05, 0.8, 0.9], SMOOTH, 20),
    ...[-1, 1].flatMap((s) => [knob(0.24, '#fff2c9', [s * 0.27, 0.13, 0.33], [1, 1.12, 0.5], SMOOTH, 18), knob(0.12, INK, [s * 0.23, 0.11, 0.44], [1, 1.35, 0.4], SMOOTH), knob(0.035, '#ffffff', [s * 0.2, 0.18, 0.49], [1, 1, 0.5], SMOOTH, 8)]),
    ...[[-0.3, 0.9], [0.2, 1.2], [0.1, 0.7], [-0.1, 1.35]].map(([x, y]) => knob(0.07, dark, [x, y, 0.36 - Math.abs(y - 0.7) * 0.16], [1, 1, 0.3], SMOOTH, 8))]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.39, parts: Parts = [];
    for (let j = 0; j < 9; j++) {
      const r = 0.15 * (1 - j / 11), x = Math.sin(j * 0.42) * 0.3;
      parts.push(knob(r * 1.12, j % 2 ? flesh : '#c95b54', [x, -0.2 - j * 0.145, 0.12 + j * 0.03], [1, 1.25, 0.8], SMOOTH, 10));
      if (j > 1) parts.push(ring(r * 0.5, r * 0.18, '#f0b49c', [x, -0.2 - j * 0.145, 0.12 + j * 0.03 + r * 0.8], [0, 0, 0], 10, SMOOTH));
    }
    const arm = loose(root, parts, [Math.sin(a) * 0.3, Math.cos(a) * 0.2 - 0.05, 0.08]);
    arm.rotation.z = Math.PI - a;
    arms.push(arm);
  }
  return { root, body, arms };
}

export function outside(parent: Group) {
  const under = new Group();
  parent.add(under);
  const reefs = [0, 1, 2].map(() => reef(under));
  // The bottom comes past in four pieces, over and over.
  const ground = [0, 1, 2, 3].map((k) => {
    const parts: Parts = [slab(40, 0.5, DEEP / 3 + 0.4, '#6f7a5a', [0, -4.1, 0], [0, 0, 0], STONE)];
    for (let i = 0; i < 9; i++) {
      const x = (i % 2 ? 1 : -1) * (1.5 + (i * 37 + k * 23) % 11), z = (i * 13 + k * 5) % 11 - 5.5;
      parts.push(i % 3 ? kelp(2 + (i * 5 + k) % 4, i + k).translate(x, -3.95, z) : rock().scale(0.7, 0.5, 0.7).rotateY(i).translate(x, -3.8, z));
    }
    return loose(under, parts);
  });
  const fish = [0, 1, 2].map((k) => loose(under, Array.from({ length: 11 }, (_, i) => {
    const x = (i * 5 % 9) * 0.45, y = Math.sin(i * 2.2) * 0.7, z = (i % 4) * 0.5, color = ['#f2b04a', '#e8795a', '#a9d0c2'][k];
    return [knob(0.16, color, [x, y, z], [1.2, 0.62, 0.4], SMOOTH, 9), rod(0.12, 0.17, color, [x - 0.24, y, z], [0, 0, -Math.PI / 2], SMOOTH, 0.01, 4)];
  }).flat()));
  // What the big window looks out on: light from above that ends in the dark.
  const far = new PlaneGeometry(60, 26, 1, 12), tint = new Color(), at = far.getAttribute('position'), colors = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) tint.set('#062f3b').lerp(new Color('#4fb9b4'), Math.max(0, Math.min(1, at.getY(i) / 16 + 0.42)) ** 1.6).toArray(colors, i * 3);
  far.setAttribute('color', new BufferAttribute(colors, 3));
  const murk = new Mesh(far, new MeshBasicMaterial({ vertexColors: true, fog: false }));
  murk.position.set(0, 2, BOW - 17);
  parent.add(murk);
  const home = harbour(parent);
  const scar = loose(parent, [boulder().scale(0.85, 0.9, 0.85).translate(0.4, 0.2, -2.2)], [0, 0, BOW]);
  return {
    under, home, scar, murk,
    /** `seen`: only what I have seen myself. */
    update(along: number, seconds: number, seen: Reef[] | undefined) {
      reefs.forEach((r, i) => {
        const next = seen?.[i];
        r.root.visible = !!next;
        if (!next) return;
        r.root.position.z = EYE - (next.at - along) * SCALE;
        r.set(next.turn);
      });
      ground.forEach((g, i) => { g.position.z = EYE + 8 - ((i * DEEP / 3 - along * SCALE + seconds * -0.2) % (DEEP * 4 / 3) + DEEP * 4 / 3) % (DEEP * 4 / 3); });
      fish.forEach((g, i) => {
        const way = i % 2 ? -1 : 1;
        g.position.set(way * ((seconds * (0.8 + i * 0.25) + i * 9) % 26 - 13), 1.2 + i * 0.9 + Math.sin(seconds * 0.6 + i) * 0.3, BOW - 5 - i * 3);
        g.rotation.y = way < 0 ? Math.PI : 0;
      });
    },
  };
}
