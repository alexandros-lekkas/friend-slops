/** Light in the doorway, its reflection on the path and what blows out of it. */
import * as THREE from 'three';
import { padOf, type Gate } from './layout';

type Visitor = { x: number; z: number; room: number };
const { sin, cos, PI, max, min } = Math;

export function welcome(people: readonly Visitor[], room: number, x: number, z: number) {
  let gap = Infinity, inside = false;
  for (const p of people) {
    if (!p.room) gap = min(gap, Math.hypot(p.x - x, p.z - z));
    if (p.room === room) inside = true;
  }
  const t = min(1, max(0, (8 - gap) / 5.6));
  return max(inside ? 0.55 : 0, t * t * (3 - 2 * t));
}

const LIGHT = 0, COAL = 1, CARD = 2, FOLD = 3;
function paint() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  for (const tile of [LIGHT, COAL]) {
    const x = 64 + 128 * tile;
    const glow = c.createRadialGradient(x, 64, 0, x, 64, 62);
    glow.addColorStop(0, '#fff');
    // Light fades like a haze: without the long tail its edge shows as an egg.
    for (const [at, hue] of tile ? [[0.17, '#ffffd9'], [0.26, '#ffb73470']] as const : [[0.15, '#ffffffa0'], [0.32, '#ffffff4c'], [0.52, '#ffffff1a'], [0.75, '#ffffff07']] as const) glow.addColorStop(at, hue);
    glow.addColorStop(1, '#ffffff00');
    c.fillStyle = glow;
    c.fillRect(x - 64, 0, 128, 128);
  }
  c.fillStyle = '#fff0ca';
  c.beginPath(); c.roundRect(21, 132, 86, 120, 7); c.fill();
  c.fillStyle = '#b31928';
  for (const [x, y, r] of [[64, 192, 24], [34, 148, 7], [94, 236, 7]]) {
    c.beginPath(); c.moveTo(x, y - r * 1.3); c.lineTo(x + r, y);
    c.lineTo(x, y + r * 1.3); c.lineTo(x - r, y); c.fill();
  }
  for (let i = 0; i < 128; i++) {
    const v = 54 + 95 * (1 + cos(i * 0.29));
    c.fillStyle = `rgb(${v},${v},${v})`;
    c.fillRect(128 + i, 128, 1, 128);
  }
  c.fillStyle = '#ffe585'; c.fillRect(128, 247, 128, 3);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

let atlas: THREE.CanvasTexture | undefined;
const white = new THREE.Color(1, 1, 1), gold = new THREE.Color(4, 1.55, 0.23);
const count = 32;

/** One transparent draw per visible entrance. No extra lights in the rest of the scene. */
export function gateLife(gate: Gate) {
  const root = new THREE.Group(), [px, pz] = padOf(gate);
  const stone = gate.life === 'embers', cards = gate.life === 'cards';
  const tint = new THREE.Color(gate.color), warm = tint.clone().lerp(gold, stone ? 0.39 : 0.25);
  const g = new THREE.BufferGeometry();
  const attribute = (key: string, n: number) => {
    const a = new THREE.BufferAttribute(new Float32Array(count * 4 * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(key, a);
    return a;
  };
  const pos = attribute('position', 3), uv = attribute('uv', 2), color = attribute('color', 4);
  g.setIndex(Array.from({ length: count }, (_, i) => [0, 1, 2, 0, 2, 3].map(j => 4 * i + j)).flat());
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.6, 1), 5);
  root.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    map: atlas ??= paint(), transparent: true, depthWrite: false, vertexColors: true,
  })));
  let n = 0;
  function pane(tile: number, x: number, y: number, z: number, w: number, h: number, hue: THREE.Color, alpha: number, roll = 0, floor = false) {
    const s = sin(roll), c = cos(roll);
    for (let j = 0; j < 4; j++) {
      const u = j === 1 || j === 2 ? 1 : 0, v = j < 2 ? 0 : 1;
      const dx = (u - 0.5) * w, dy = (v - 0.5) * h;
      pos.setXYZ(n, x + dx * c - dy * s, y + (floor ? 0 : dx * s + dy * c), z - (floor ? dy : 0));
      uv.setXY(n, ((tile % 2) + 0.02 + u * 0.96) / 2, (tile < 2 ? 0.51 : 0.01) + v * 0.48);
      color.setXYZW(n++, hue.r, hue.g, hue.b, alpha);
    }
  }
  return { root, open: 0, swing: undefined as ((amount: number) => void) | undefined, update(people: readonly Visitor[], room: number, time: number, dt: number, motion: boolean) {
    const target = welcome(people, room, px, pz);
    this.open += (target - this.open) * (motion && dt ? 1 - Math.exp(-dt * (target > this.open ? 6 : 2.8)) : 1);
    const a = this.open, t = motion ? time : 0;
    this.swing?.(a);
    n = 0;
    const pulse = 0.96 + 0.04 * sin(t * 3 + room);
    pane(LIGHT, 0, 1.17, -0.71, 5.2, 3.2, warm, (cards ? 0.06 + a * 0.07 : 0.035 + a * 0.045) * pulse);
    for (const side of [-1, 1]) {
      if (stone) {
        const x = side * 2.02, flicker = sin(9 * t + side) * 0.05 + sin(17 * t) * 0.03;
        pane(LIGHT, x, 1.45, -0.17, 1.7, 2.5, warm, 0.47 + a * 0.19 + flicker);
        pane(COAL, x, 1.39, -0.14, 1.16, 1.45 + a * 0.7 + flicker * 3, gold, 1, flicker);
        pane(LIGHT, x, 0.17, 0.19, 1.3, 3.5, gold, 0.17 + a * 0.12, 0, true);
      } else if (cards) {
        pane(LIGHT, side * 1.65, 1.15, 1.46, 1.24, 1.52, gold, 0.29 + a * 0.22);
        pane(LIGHT, side * 1.65, 1.15, 4.08, 1.02, 1.17, gold, 0.19 + a * 0.16);
      }
    }
    if (!stone && !this.swing) for (const side of [-1, 1]) {
      const w = 2.13 - 1.52 * a;
      pane(FOLD, side * (2.5 - w / 2), 1.72, 0, w, 3.44, tint, 1);
    }
    pane(LIGHT, 0, 0.14, 0.85, 3.9 + a, 3.6 + a * 2, gold, 0.06 + 0.09 * a, 0, true);
    pane(LIGHT, 0, 0.47, 0.55, 5.7, 0.97, warm, 0.1 + 0.12 * a);
    for (let i = 0; i < 18; i++) {
      const seed = i * 13.71 + room;
      const card = cards && i % 7 === 0;
      const u = (t * (0.32 + 0.09 * sin(seed)) + i * 0.618) % 1;
      const side = i % 2 ? 1 : -1;
      const x = side * (stone ? 2.02 + u * 0.59 * sin(seed + u * 6) : 0.65 + u * 1.42 + 0.32 * sin(seed + u * 5));
      const y = stone ? 1.42 + u * (1.25 + 0.5 * cos(seed)) : 0.46 + (0.88 + 0.61 * cos(seed)) * sin(u * PI) + (card ? 0.45 : u * 1.74);
      const size = (card ? 0.37 : 0.122 + 0.05 * sin(seed + t * 4)) * sin(u * PI);
      const fade = i < 6 ? 1 : a;
      if (fade > 0.01) pane(card ? CARD : COAL, x, y, stone ? -0.14 + u * (1.5 + 1.58 * a) : u * (2.8 + a * 0.8), size * (card ? 1 : 0.72), size, card ? white : gold, fade, card ? side * (u * 5 - 2) : sin(seed));
    }
    g.setDrawRange(0, n / 4 * 6);
    pos.needsUpdate = uv.needsUpdate = color.needsUpdate = true;
  } };
}
