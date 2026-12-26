/** The room behind a gate, sewn from cloth: a long carpet, wooden posts, and at the far end a picture made of lit tiles. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, shape } from '../render/kit';
import { SMOOTH } from '../render/patterns';
import { HALL, type Gate } from './layout';

type Geo = THREE.BufferGeometry;
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
const lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
const part = (g: Geo, color: THREE.ColorRepresentation, at?: [number, number, number], turn?: [number, number, number]) => shape(g, color, SMOOTH, { at, turn });
const flat = (points: [number, number][], y: number, color: string) => part(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), color, [0, y, 0]);

/** The stone's face, tile by tile: `#` stone, `o` eyes, `-` mouth. */
const FACE = ['..######..', '.########.', '##########', '#ooo##ooo#', '#oOo##oOo#', '##oo##oo##', '####..####', '##########', '##------##', '#--####--#', '#-######-#', '.########.'];
const TILE: Record<string, string> = { '#': '#8fa7a0', o: '#ff7a2c', O: '#ffe08a', '-': '#3a1420' };

export function hall(gate: Gate): THREE.Group {
  const root = new THREE.Group(), { w, h, door, end } = HALL, long = door - end, mid = (door + end) / 2;
  const wall = new THREE.Color('#5a2a86'), dark = '#3b1a66', gold = '#f4c02c', wood = '#c98a3a';
  const parts: Geo[] = [], tiles: Geo[] = [];
  parts.push(part(box(w * 2, 0.1, long), dark, [0, -0.06, mid]), part(box(w * 2, 0.2, long), '#a03aa8', [0, h + 0.1, mid]), part(box(w * 2, h, 0.2), wall, [0, h / 2, end - 0.1]));
  for (const s of [-1, 1]) {
    parts.push(part(box(0.2, h, long), wall, [s * (w + 0.1), h / 2, mid]), part(box(0.3, 0.5, long), wood, [s * (w - 0.1), 0.25, mid]), part(box(0.12, 0.22, long), gold, [s * (w - 0.02), h - 0.35, mid]));
    for (let z = end + 0.5; z < door; z += 4) parts.push(part(box(0.55, h, 0.55), dark, [s * (w - 0.2), h / 2, z]), part(box(0.8, 0.8, 0.8), wood, [s * (w - 0.2), 0.4, z]), part(box(0.8, 0.5, 0.8), wood, [s * (w - 0.2), h - 0.25, z]));
    // Ribs, as in thick knitting.
    for (let y = 0.7; y < h - 0.6; y += 0.16) parts.push(part(box(0.05, 0.07, long), y % 0.32 < 0.16 ? '#6b34a0' : '#4c2276', [s * (w - 0.01), y, mid]));
    // Windows of small lit tiles between the posts.
    for (let z = end + 2.5; z < door - 1; z += 4) for (let c = -3; c <= 3; c++) for (let r = 0; r < 8 - Math.max(0, Math.abs(c) - 1); r++) {
      if (c === 0 || r === 3) continue;
      tiles.push(part(box(0.04, 0.17, 0.17), (r + c) % 3 ? '#ffd75e' : '#fff0a8', [s * (w - 0.06), 1.7 + r * 0.21, z + c * 0.21]));
    }
  }
  for (let y = 0.7; y < h - 0.6; y += 0.16) parts.push(part(box(w * 2, 0.07, 0.05), y % 0.32 < 0.16 ? '#6b34a0' : '#4c2276', [0, y, end + 0.02]));
  // The teeth along the top of the far wall.
  for (let x = -w + 0.3; x < w; x += 0.6) parts.push(part(new THREE.ConeGeometry(0.3, 0.42, 4), gold, [x, h - 0.45, end + 0.12], [Math.PI, Math.PI / 4, 0]));
  FACE.forEach((row, r) => [...row].forEach((c, i) => { if (TILE[c]) tiles.push(part(box(0.25, 0.25, 0.06), TILE[c], [(i - 4.5) * 0.29, h - 0.95 - r * 0.27, end + 0.1])); }));
  // The carpet: stripes in the colour of the gate, scallops down both sides.
  const strip = (half: number, y: number, color: string) => parts.push(part(box(half * 2, 0.01, long), color, [0, y, mid]));
  strip(2.5, 0.004, '#fff4d2');
  strip(1.35, 0.024, '#2f8a4a');
  strip(1.1, 0.034, gold);
  for (const s of [-1, 1]) for (let z = end + 0.4; z < door; z += 0.8) for (const [r, y, color] of [[0.56, 0.012, '#b3262e'], [0.36, 0.018, '#2b3a8c']] as const) parts.push(part(new THREE.CircleGeometry(r, 18).rotateX(-Math.PI / 2), color, [s * 1.55, y, z]));
  const saw: [number, number][] = [], n = Math.round(long / 0.4);
  for (let i = 0; i <= n; i++) saw.push([i % 2 ? 0.72 : 0.92, end + (i / n) * long]);
  parts.push(flat([...saw, ...saw.map(([x, z]): [number, number] => [-x, z]).reverse()], 0.044, gate.color));
  const walls = new THREE.Mesh(mergeGeometries(parts)!, cloth);
  walls.receiveShadow = true;
  root.add(walls, new THREE.Mesh(mergeGeometries(tiles)!, lit));
  return root;
}
