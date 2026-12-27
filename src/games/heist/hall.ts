import { CanvasTexture, CylinderGeometry, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry, Vector2, type BufferGeometry } from 'three';
import { ball, block, box, join, rope, shape, solid, surface, tube } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { GLOW, PLANKS, PLASTER, SMOOTH, WOOD_X } from '../../render/patterns';
import { rimmed } from '../../render/surface';
import { statue } from './goose';
import { displays, goose, lasers } from './rules';

type Part = BufferGeometry;
const { sin, cos, PI, abs } = Math;
const TEAL = '#2f6a68', DEEP = '#1d4447', CREAM = '#e4d8c2', BRASS = '#dba645', RED = '#a72c3b', MARBLE = '#ddd8cd';
/** The walls stand this far out. Nobody gets behind the ropes. */
const SIDE = 13, BACK = -19.4, FRONT = 7.2, HIGH = 6.6;
const cube = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, worn = PLASTER) => shape(box(w, h, d), c, worn, { at: [x, y, z] });
const orb = (x: number, y: number, z: number, r: number, c: string, worn = SMOOTH) => shape(ball(r, r < 0.16 ? 8 : 14), c, worn, { at: [x, y, z] });
const drum = (x: number, y: number, z: number, top: number, bottom: number, h: number, c: string, sides = 24) => shape(tube(top, bottom, h, sides), c, SMOOTH, { at: [x, y, z] });
const turned = (points: [number, number][], color: string, sides = 28) => shape(new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), sides), color, SMOOTH);

/** Old masters, all of the same sitter. */
const COATS = ['#8a2f38', '#2d4f7c', '#3d5b36', '#6d4a86', '#a26a2a', '#23333d', '#7c2f56', '#2f6a68'];
function portrait(kind: number) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = 256; canvas.height = 336;
  const dot = (x: number, y: number, rx: number, ry: number, color: string, turn = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, 7); c.fill(); };
  const shade = c.createRadialGradient(150, 120, 20, 128, 168, 240);
  shade.addColorStop(0, ['#b98d56', '#6f8f8c', '#9b7a4e', '#a08a62'][kind % 4]); shade.addColorStop(1, '#2a211c');
  c.fillStyle = shade; c.fillRect(0, 0, 256, 336);
  if (kind % 8 === 3) { dot(60, 210, 120, 40, '#3f6a63'); dot(210, 220, 110, 34, '#57806a'); }
  const face = kind % 2 ? -1 : 1;
  c.save();
  if (face < 0) { c.translate(256, 0); c.scale(-1, 1); }
  dot(116, 330, 108, 92, COATS[kind % 8]);
  dot(116, 262, 60, 30, '#f3ead6');
  c.strokeStyle = '#f3ead6'; c.lineWidth = 50; c.lineCap = 'round';
  c.beginPath(); c.moveTo(112, 262); c.bezierCurveTo(92, 200, 118, 170, 128, 128); c.stroke();
  dot(134, 112, 42, 38, '#f7efde');
  dot(186, 122, 36, 13, '#e8822c', 0.1); dot(184, 128, 30, 5, '#b95a1c', 0.12);
  dot(150, 102, 10, 11, '#ffffff'); dot(153, 103, 5, 6.500, '#1f1613');
  c.lineWidth = 5; c.strokeStyle = '#4a3527'; c.beginPath(); c.moveTo(136, 90); c.lineTo(162, 95); c.stroke();
  const what = kind % 8;
  if (what === 0) for (let i = 0; i < 13; i++) dot(60 + i * 9, 236 + sin(i / 12 * PI) * 16, 13, 18, i % 2 ? '#ffffff' : '#ddd6c6');
  if (what === 1) { c.fillStyle = '#1b2230'; c.beginPath(); c.moveTo(66, 92); c.quadraticCurveTo(130, 10, 206, 78); c.quadraticCurveTo(136, 70, 66, 92); c.fill(); dot(132, 58, 9, 9, '#e8b94a'); }
  if (what === 2) { c.fillStyle = '#1d1a1c'; c.fillRect(104, 16, 58, 62); c.fillRect(84, 72, 98, 11); c.lineWidth = 4; c.strokeStyle = '#e8b94a'; c.beginPath(); c.arc(151, 103, 17, 0, 7); c.stroke(); }
  if (what === 3) { dot(118, 96, 46, 46, '#4a2f22'); dot(104, 150, 24, 70, '#4a2f22'); dot(140, 114, 36, 33, '#f7efde'); dot(186, 122, 36, 13, '#e8822c', 0.1); dot(150, 102, 10, 11, '#ffffff'); dot(153, 103, 5, 6, '#1f1613'); }
  if (what === 4) { c.fillStyle = '#e8b94a'; c.beginPath(); c.moveTo(94, 84); for (let i = 0; i < 7; i++) c.lineTo(92 + i * 14, i % 2 ? 72 : 36); c.lineTo(174, 84); c.fill(); }
  if (what === 5) { dot(122, 82, 46, 27, '#3769a8', -0.15); dot(94, 130, 17, 58, '#e3bd5c', 0.2); dot(112, 142, 8, 9, '#ffffff'); }
  if (what === 6) { for (let i = 0; i < 9; i++) dot(98 + sin(i) * 14 - i * 1.5, 84 + i * 15, 25, 18, i % 2 ? '#e9e3da' : '#cfc7bb'); }
  if (what === 7) { dot(130, 80, 40, 14, '#25201f'); dot(148, 62, 34, 20, '#25201f', -0.3); c.lineWidth = 7; c.strokeStyle = '#4a3527'; c.beginPath(); c.moveTo(160, 134); c.quadraticCurveTo(186, 146, 206, 126); c.stroke(); }
  c.restore();
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, roughness: 0.6, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.3 });
}

/** A stand with a cushion, about 0.95 high. */
const stand = (x: number, z: number): Part[] => [
  drum(x, 0.05, z, 0.6, 0.64, 0.1, MARBLE), drum(x, 0.16, z, 0.5, 0.57, 0.12, CREAM), drum(x, 0.5, z, 0.4, 0.44, 0.6, MARBLE), drum(x, 0.83, z, 0.53, 0.42, 0.1, CREAM), drum(x, 0.9, z, 0.565, 0.565, 0.055, BRASS),
  shape(ball(1, 16), RED, SMOOTH, { at: [x, 0.93, z], size: [0.44, 0.075, 0.44] }),
  cube(x, 0.52, z + 0.42, 0.34, 0.17, 0.03, BRASS, SMOOTH),
];
const post = (x: number, z: number): Part[] => [drum(x, 0.03, z, 0.15, 0.18, 0.06, BRASS, 14), drum(x, 0.45, z, 0.032, 0.032, 0.84, BRASS, 8), orb(x, 0.92, z, 0.075, BRASS)];
const cord = (ax: number, az: number, bx: number, bz: number) => {
  const r = rope([ax, 0.82, az], [bx, 0.82, bz], 0.17, 0.042), c = r.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZW(i, 0.42, 0.03, 0.06, SMOOTH);
  return r;
};

/** The larger pieces, one in each bay, behind the ropes. Feet at the origin, front towards +z. */
const wonders: (() => Part[])[] = [
  // The Winged One. Its head was never found.
  () => [...statue('#e9e4d8', { headless: true, spread: 0.8 }).map((p) => p.scale(1.5, 1.5, 1.5).translate(0, 0.95, 0)), cube(0, 0.45, 0, 1.7, 0.9, 1.7, '#8f8a84'), cube(0, 0.92, 0, 1.85, 0.1, 1.85, CREAM)],
  // A pharaoh, tucked in.
  () => {
    const p = [shape(ball(1, 20), '#e0a83a', SMOOTH, { at: [0, 1.35, 0], size: [0.68, 1.35, 0.46] }), orb(0, 2.75, 0.06, 0.42, '#f1c75d'), shape(ball(1, 14), '#ef7a24', SMOOTH, { at: [0, 2.68, 0.52], size: [0.14, 0.08, 0.24] }), shape(ball(1, 14), '#23507c', SMOOTH, { at: [0, 2.8, -0.08], size: [0.62, 0.58, 0.36] }), cube(0, 0.12, 0, 1.6, 0.24, 1.2, '#7c776f')];
    for (let i = 0; i < 6; i++) p.push(shape(new TorusGeometry(0.46, 0.05, 6, 24), i % 2 ? '#23507c' : '#b8433d', SMOOTH, { at: [0, 0.55 + i * 0.32, 0], turn: [PI / 2, 0, 0], size: [1.44 * sin((i + 2.6) / 8 * PI), 1.0 * sin((i + 2.6) / 8 * PI), 1] }));
    for (const s of [-1, 1]) p.push(orb(s * 0.17, 2.87, 0.38, 0.075, '#fff6e2'), orb(s * 0.17, 2.87, 0.44, 0.035, '#241712'), shape(tube(0.05, 0.05, 1.1, 8), s > 0 ? '#23507c' : '#b8433d', SMOOTH, { at: [s * 0.12, 1.85, 0.46], turn: [0, 0, s * 0.7] }));
    return p;
  },
  // A vase, only just.
  () => [turned([[0, 0.3], [0.32, 0.3], [0.38, 0.42], [0.3, 0.55], [0.86, 1.35], [0.92, 1.8], [0.7, 2.35], [0.3, 2.62], [0.34, 2.85], [0.52, 3], [0.46, 3], [0, 2.9]], '#c9673a', 36), ...[-1, 1].map((s) => shape(new TorusGeometry(0.34, 0.06, 8, 18), '#2a211f', SMOOTH, { at: [s * 0.72, 2.4, 0], size: [0.9, 1.1, 1] })),
    ...[1.02, 2.12].map((y) => shape(tube(y > 2 ? 0.83 : 0.73, y > 2 ? 0.85 : 0.66, 0.09, 36), '#2a211f', SMOOTH, { at: [0, y, 0] })), ...[-0.5, 0, 0.5].map((a) => statue('#2a211f').map((p) => p.scale(0.42, 0.42, 0.08).translate(0, 1.2, 0.93).rotateY(a))).flat(), cube(0, 0.15, 0, 1.5, 0.3, 1.5, '#8f8a84')],
  // Sir Goose, without Sir Goose.
  () => [...statue('#9fb0bd').map((p) => p.scale(1.45, 1.45, 1.45).translate(0, 0.5, 0)), cube(0, 0.25, 0, 1.6, 0.5, 1.8, '#6d3b33', WOOD_X), shape(tube(0.02, 0.3, 0.75, 10), RED, SMOOTH, { at: [0, 3.55, 0.35], turn: [-0.7, 0, 0] }), shape(tube(0.05, 0.05, 3.6, 8), '#7a4b2c', WOOD_X, { at: [0.95, 1.8, 0.5] }), shape(tube(0, 0.14, 0.5, 6), '#c8d5dc', SMOOTH, { at: [0.95, 3.8, 0.5] }), shape(ball(1, 16), RED, SMOOTH, { at: [-0.85, 1.6, 0.35], size: [0.13, 0.6, 0.48] }), shape(ball(1, 10), BRASS, SMOOTH, { at: [-0.98, 1.6, 0.35], size: [0.07, 0.14, 0.14] })],
  // From a far island. It has seen thieves before.
  () => [shape(ball(1, 20), '#83817a', undefined, { at: [0, 1.5, 0], size: [0.85, 1.75, 0.75] }), shape(ball(1, 14), '#77756e', undefined, { at: [0, 1.75, 0.85], size: [0.34, 0.24, 0.62] }), cube(0, 2.35, 0.52, 1.35, 0.24, 0.5, '#77756e', undefined), ...[-1, 1].map((s) => orb(s * 0.36, 2.08, 0.62, 0.15, '#33322f')), cube(0, 0.12, 0, 2, 0.24, 1.8, '#5b5650')],
];

/** It flew, once. Its wires go up to the roof. */
function bones(): Part[] {
  const p: Part[] = [], ivory = '#e9dcbf', limb = (a: number[], b: number[], r: number, q = r) => {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(dx, dy, dz);
    const g = shape(new CylinderGeometry(q, r, l, 7), ivory, SMOOTH);
    p.push(g.rotateX(Math.acos(dy / l)).rotateY(Math.atan2(dx, dz)).translate(a[0] + dx / 2, a[1] + dy / 2, a[2] + dz / 2), orb(...b as [number, number, number], q * 1.5, ivory));
  };
  const spine = Array.from({ length: 19 }, (_, i) => { const t = i / 18; return [0, 5.3 + sin(t * PI) * 0.35 + (t > 0.62 ? sin((t - 0.62) * 7) * 0.45 : 0), -9.5 + t * 9.5]; });
  spine.forEach((a, i) => { if (i) limb(spine[i - 1], a, 0.075); p.push(orb(a[0], a[1], a[2], 0.15, ivory)); });
  for (let i = 3; i < 11; i++) for (const s of [-1, 1]) {
    const [, y, z] = spine[i], w = 0.95 * sin((i - 2) / 9 * PI) + 0.25;
    limb([0, y, z], [s * w, y - 0.45, z], 0.055); limb([s * w, y - 0.45, z], [s * w * 0.55, y - 1.25, z + 0.15], 0.055, 0.03);
  }
  for (const s of [-1, 1]) {
    const [, y, z] = spine[9];
    limb([0, y, z], [s * 2.1, y + 0.55, z - 0.3], 0.1); limb([s * 2.1, y + 0.55, z - 0.3], [s * 4.1, y + 0.25, z + 0.5], 0.085); limb([s * 4.1, y + 0.25, z + 0.5], [s * 5.7, y - 0.1, z - 0.9], 0.07, 0.03);
    for (let i = 0; i < 6; i++) limb([s * (2 + i * 0.7), y + 0.5 - i * 0.07, z], [s * (2.3 + i * 0.8), y - 0.1 - i * 0.06, z - 2.1 + i * 0.1], 0.035, 0.015);
    limb([0, spine[3][1], spine[3][2]], [s * 0.5, 4.5, -8.6], 0.08); limb([s * 0.5, 4.5, -8.6], [s * 0.45, 3.9, -9.3], 0.06);
    p.push(shape(tube(0.012, 0.012, 3.4, 4), '#c9b48a', SMOOTH, { at: [s * 1.2, 7.3, z] }));
  }
  const [, y, z] = spine[18];
  p.push(shape(ball(1, 16), ivory, SMOOTH, { at: [0, y, z + 0.2], size: [0.4, 0.36, 0.5] }), shape(ball(1, 14), '#d9c59c', SMOOTH, { at: [0, y - 0.03, z + 0.95], size: [0.2, 0.09, 0.55] }), shape(ball(1, 14), '#d9c59c', SMOOTH, { at: [0, y - 0.28, z + 0.75], size: [0.17, 0.06, 0.45] }), ...[-1, 1].map((s) => orb(s * 0.3, y + 0.08, z + 0.42, 0.13, '#2b2320')));
  return p;
}

/** Everything that stays where it is. */
export function museum(scene: LitScene) {
  // What is polished into the floor stands upside down below it, so `shell` is built once and drawn twice.
  const shell: Part[] = [], bays = [-15.8, -10.6, -5.4, -0.2, 4.6], arch = [-18.4, -13.2, -8, -2.8, 2.4, FRONT - 0.3];
  for (const s of [-1, 1]) {
    const x = s * SIDE;
    shell.push(cube(x + s * 0.2, HIGH / 2, (BACK + FRONT) / 2, 0.4, HIGH, FRONT - BACK, TEAL), cube(x - s * 0.06, 0.65, (BACK + FRONT) / 2, 0.14, 1.3, FRONT - BACK, DEEP), cube(x - s * 0.1, 1.33, (BACK + FRONT) / 2, 0.2, 0.09, FRONT - BACK, BRASS), cube(x - s * 0.2, HIGH - 0.12, (BACK + FRONT) / 2, 0.7, 0.42, FRONT - BACK, CREAM), cube(x - s * 0.24, HIGH - 0.4, (BACK + FRONT) / 2, 0.5, 0.1, FRONT - BACK, BRASS));
    for (const z of arch) {
      const px = x - s * 0.62;
      shell.push(drum(px, 3.05, z, 0.33, 0.4, 5.1, CREAM), cube(px, 0.25, z, 1.12, 0.5, 1.12, '#9d968a'), drum(px, 0.58, z, 0.42, 0.52, 0.18, BRASS), cube(px, 5.8, z, 1.12, 0.3, 1.12, CREAM), drum(px, 5.58, z, 0.52, 0.36, 0.2, BRASS));
      for (let i = 0; i < 8; i++) shell.push(cube(px + sin(i * PI / 4) * 0.36, 3.05, z + cos(i * PI / 4) * 0.36, 0.055, 4.9, 0.055, '#c9bda6'));
    }
  }
  // A wall at the back with a rose of glass, where the moon comes in behind the goose.
  shell.push(cube(0, HIGH / 2 + 1.2, BACK - 0.2, SIDE * 2 + 0.8, HIGH + 2.4, 0.4, TEAL), cube(0, 0.65, BACK + 0.06, SIDE * 2, 1.3, 0.14, DEEP), cube(0, 1.33, BACK + 0.1, SIDE * 2, 0.09, 0.2, BRASS));
  shell.push(shape(tube(2.75, 2.75, 0.12, 40), '#8fc3ea', GLOW, { at: [0, 4.35, BACK + 0.1], turn: [PI / 2, 0, 0] }), shape(new TorusGeometry(2.78, 0.2, 10, 48), CREAM, SMOOTH, { at: [0, 4.35, BACK + 0.2] }), shape(new TorusGeometry(1.0, 0.085, 8, 32), CREAM, SMOOTH, { at: [0, 4.35, BACK + 0.2] }), shape(new TorusGeometry(3.02, 0.06, 8, 48), BRASS, SMOOTH, { at: [0, 4.35, BACK + 0.25] }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; shell.push(shape(box(0.1, 1.75, 0.12), CREAM, SMOOTH, { at: [sin(a) * 1.88, 4.35 + cos(a) * 1.88, BACK + 0.2], turn: [0, 0, -a] })); }
  for (const x of [-5.4, 5.4]) shell.push(drum(x, 3.05, BACK + 0.7, 0.36, 0.44, 5.1, CREAM), cube(x, 0.25, BACK + 0.7, 1.12, 0.5, 1.12, '#9d968a'), cube(x, 5.8, BACK + 0.7, 1.12, 0.3, 1.12, CREAM));
  // The way in and out.
  for (const s of [-1, 1]) shell.push(cube(s * 7.9, HIGH / 2 + 1.2, FRONT + 0.2, 10.8, HIGH + 2.4, 0.4, TEAL), cube(s * 7.9, 0.65, FRONT - 0.06, 10.8, 1.3, 0.14, DEEP), cube(s * 2.65, 2.55, FRONT, 0.5, 5.1, 0.7, CREAM));
  shell.push(cube(0, 6.95, FRONT + 0.2, 5, 4.1, 0.4, TEAL), cube(0, 5.2, FRONT, 6.2, 0.4, 0.85, CREAM), cube(0, 5.45, FRONT, 6.5, 0.12, 0.95, BRASS), ...[-1, 1].map((s) => shape(ball(1, 12), '#79f0b4', GLOW, { at: [s * 2.75, 5.0, FRONT - 0.42], size: [0.15, 0.15, 0.1] })));
  // Ribs of a glass roof. Their shadows lie on the floor.
  for (const z of arch) shell.push(shape(new TorusGeometry(SIDE, 0.17, 6, 40, PI), CREAM, SMOOTH, { at: [0, HIGH, z], size: [1, 0.3, 1] }));
  for (let i = 1; i < 10; i++) { const a = i / 10 * PI; shell.push(cube(cos(a) * SIDE, HIGH + sin(a) * SIDE * 0.3, (BACK + FRONT) / 2, i === 5 ? 0.3 : 0.12, 0.12, FRONT - BACK, i === 5 ? BRASS : CREAM)); }
  shell.push(...displays.flatMap((d) => stand(d.x, d.z)));
  // The best place in the house.
  const { x: gx, z: gz } = goose;
  shell.push(drum(gx, 0.09, gz, 1.12, 1.16, 0.18, MARBLE, 36), drum(gx, 0.24, gz, 0.95, 1, 0.14, CREAM, 36), drum(gx, 0.56, gz, 0.68, 0.76, 0.52, MARBLE, 32), drum(gx, 0.86, gz, 0.86, 0.72, 0.1, CREAM, 32), drum(gx, 0.94, gz, 0.9, 0.9, 0.07, BRASS, 32));
  const all = solid(shell, surface);
  scene.add(all);
  const below = new Mesh(all.geometry, new MeshBasicMaterial({ vertexColors: true, color: '#58667c' }));
  below.scale.y = -1; below.position.y = -0.03; below.raycast = () => {};
  scene.add(below);

  const loose: Part[] = [shape(ball(1, 24), RED, SMOOTH, { at: [gx, 0.99, gz], size: [0.72, 0.13, 0.72] })];
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; loose.push(orb(gx + sin(a) * 0.66, 1, gz + cos(a) * 0.66, 0.08, BRASS)); }
  // Velvet ropes, where nobody can walk anyway.
  for (const s of [-1, 1]) {
    const x = s * 10.35, zs = Array.from({ length: 13 }, (_, i) => -18.5 + i * 2.02);
    zs.forEach((z, i) => { loose.push(...post(x, z)); if (i) loose.push(cord(x, zs[i - 1], x, z)); });
  }
  for (let i = 0; i < 8; i++) if (i !== 0) {
    const a = i * PI / 4 + PI / 8, b = a + PI / 4, r = 1.02, up = 0.16;
    loose.push(...post(gx + sin(a) * r, gz + cos(a) * r).map((p) => p.scale(1, 0.8, 1).translate(0, up, 0)));
    if (i !== 7) loose.push(cord(gx + sin(a) * r, gz + cos(a) * r, gx + sin(b) * r, gz + cos(b) * r).scale(1, 0.8, 1).translate(0, up, 0));
    else loose.push(...post(gx + sin(b) * r, gz + cos(b) * r).map((p) => p.scale(1, 0.8, 1).translate(0, up, 0)));
  }
  // Red carpet with a gold edge, and the boards that squeak.
  loose.push(cube(0, 0.012, -5.4, 2.7, 0.024, 20.4, RED), cube(0, 0.014, -5.4, 2.35, 0.026, 20.05, '#8f2433'));
  for (const s of [-1, 1]) loose.push(cube(s * 1.24, 0.016, -5.4, 0.09, 0.028, 20.2, BRASS, SMOOTH));
  for (const s of [-1, 1]) for (const z of lasers) for (let i = 0; i < 6; i++) loose.push(shape(box(3.9, 0.05, 0.36), i % 2 ? '#a9703f' : '#8a5730', PLANKS, { at: [s * 8.05, 0.012 + i % 3 * 0.008, z + (i - 2.5) * 0.4], turn: [0, sin(i * 7) * 0.02, sin(i * 5 + z) * 0.006] }));
  // The lamps of the beams.
  for (const z of lasers) for (const s of [-1, 1]) loose.push(cube(s * 6, 0.32, z, 0.28, 0.64, 0.28, '#30363d', SMOOTH), cube(s * 6, 0.66, z, 0.34, 0.07, 0.34, BRASS, SMOOTH));
  bays.slice(0, 4).forEach((z, i) => { for (const s of [-1, 1]) loose.push(...wonders[(i + (s > 0 ? 2 : 0)) % wonders.length]().map((p) => p.rotateY(-s * PI / 2).translate(s * 11.7, 0, z))); });
  loose.push(...bones());
  scene.add(solid(loose, surface));

  // Portraits high on the walls, in gold frames.
  const frames: Part[] = [], canvasOf = new PlaneGeometry(1.75, 2.3);
  const hang = (x: number, y: number, z: number, turn: number, i: number) => {
    frames.push(...[[0, 1.26, 2.15, 0.22], [0, -1.26, 2.15, 0.22], [0.97, 0, 0.22, 2.7], [-0.97, 0, 0.22, 2.7]].map(([dx, dy, w, h]) => block(w, h, 0.14, BRASS, SMOOTH, 0.05, { at: [dx, dy, 0.05] }).rotateY(turn).translate(x, y, z)));
    const picture = new Mesh(canvasOf, portrait(i));
    picture.position.set(x + sin(turn) * 0.04, y, z + cos(turn) * 0.04); picture.rotation.y = turn;
    scene.add(picture);
  };
  bays.slice(0, 4).forEach((z, i) => { for (const s of [-1, 1]) hang(s * (SIDE - 0.02), 4.35, z, -s * PI / 2, i * 2 + (s > 0 ? 1 : 0)); });
  hang(-8.6, 3.9, BACK + 0.06, 0, 4); hang(8.6, 3.9, BACK + 0.06, 0, 1);
  hang(-6.2, 3.7, FRONT - 0.04, PI, 5); hang(6.2, 3.7, FRONT - 0.04, PI, 6);
  scene.add(solid(frames, surface));

  // Stone, polished every night by somebody who is not here now.
  const tiles: Part[] = [], n = 1.62;
  for (let zi = 0; zi < 17; zi++) for (let xi = 0; xi < 17; xi++) tiles.push(shape(new PlaneGeometry(n - 0.02, n - 0.02).rotateX(-PI / 2), (xi + zi) % 2 ? '#2b5557' : '#cfc7b4', SMOOTH, { at: [(xi - 8) * n, 0, FRONT - 0.6 - (zi + 0.5) * n + 0.6] }));
  const polish = rimmed(new MeshStandardMaterial({ vertexColors: true, roughness: 0.32, transparent: true, opacity: 0.8 }), 0.1);
  const floor = new Mesh(join(tiles), polish);
  floor.receiveShadow = true; floor.renderOrder = -2;
  scene.add(floor);
  street(scene);
}

/** Outside: a lane, and a van with its doors open. */
function street(scene: LitScene) {
  const p: Part[] = [cube(0, -0.1, FRONT + 9, 40, 0.2, 18, '#3f4a5c'), cube(0, 0.0, FRONT + 0.9, 7, 0.16, 1.5, '#8f8a84')];
  const van = '#e2574c', z = FRONT + 3.1;
  p.push(block(3.1, 0.2, 4.2, '#2a2f38', SMOOTH, 0.05, { at: [0, 0.62, z + 0.7] }), block(3.1, 0.14, 4.2, van, SMOOTH, 0.06, { at: [0, 3.05, z + 0.7] }), cube(0, 1.8, z + 2.7, 3, 2.4, 0.12, '#ffcf82', GLOW));
  for (const s of [-1, 1]) {
    p.push(block(0.12, 2.5, 4.2, van, SMOOTH, 0.04, { at: [s * 1.5, 1.85, z + 0.7] }), block(1.45, 2.35, 0.1, van, SMOOTH, 0.04, { at: [s * 2.1, 1.85, z - 1.85], turn: [0, s * 0.62, 0] }), shape(tube(0.46, 0.46, 0.3, 18), '#1d2026', SMOOTH, { at: [s * 1.5, 0.46, z - 0.6], turn: [0, 0, PI / 2] }), orb(s * 1.4, 0.85, z - 1.43, 0.13, '#ff5148', GLOW));
  }
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 5.2, h = 5 + abs(sin(i * 3)) * 4; p.push(cube(x, h / 2, FRONT + 17, 5, h, 3, i % 2 ? '#33405a' : '#2c3850'), ...[0, 1, 2].map((k) => cube(x - 1.4 + k * 1.4, h * 0.62, FRONT + 15.45, 0.7, 1, 0.1, (i + k) % 3 ? '#26304a' : '#ffc56b', (i + k) % 3 ? SMOOTH : GLOW))); }
  scene.add(solid(p, surface));
}
export const VAN = { x: 0, y: 0.72, z: FRONT + 2.1 };
