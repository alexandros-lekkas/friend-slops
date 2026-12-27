/** What is printed on felt, chips and cards. */
import * as THREE from 'three';
import { paint } from '../party/kit';
import { ART, SUIT_ART } from '../ui/icons';
import { DISPLAY, FACES } from './art';

export const INK = '#d9b066';
let nap: HTMLCanvasElement | undefined;
/** Short fibres, laid over every felt so that it reads as cloth. */
function fibres(): HTMLCanvasElement {
  if (nap) return nap;
  nap = document.createElement('canvas');
  nap.width = nap.height = 256;
  const g = nap.getContext('2d')!;
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 7, long = 2 + Math.random() * 3;
    g.strokeStyle = i % 2 ? '#ffffff0d' : '#00000016';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long); g.stroke();
  }
  return nap;
}

/** A felt of w by d metres. `draw` works in metres from the middle, z towards the players. */
export function cloth(w: number, d: number, color: string, draw: (g: CanvasRenderingContext2D) => void, px = 520): THREE.CanvasTexture {
  return paint(Math.round(w * px), Math.round(d * px), (g, W, H) => {
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    g.save();
    g.translate(W / 2, H / 2); g.scale(px, px);
    g.strokeStyle = g.fillStyle = INK; g.lineWidth = 0.012;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    draw(g);
    g.restore();
    g.fillStyle = g.createPattern(fibres(), 'repeat')!;
    g.fillRect(0, 0, W, H);
  });
}
/** Canvas letters want whole pixels, so they are drawn large and scaled down. */
export function words(g: CanvasRenderingContext2D, text: string, x: number, z: number, tall: number, turn = 0): void {
  g.save(); g.translate(x, z); g.rotate(turn); g.scale(tall / 100, tall / 100);
  g.font = `100px ${DISPLAY}`; g.fillText(text, 0, 6); g.restore();
}

/** A little court in the same two inks as the pips, with the suit colour on the sash. */
function court(g: CanvasRenderingContext2D, face: string, red: boolean) {
  const ink = '#17172a', gold = '#de9833', silk = red ? '#a31a2a' : '#204275';
  const shape = (colour: string, path: string) => {
    g.fillStyle = colour; g.fill(new Path2D(path));
  };
  const oval = (colour: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI); g.fill();
  };
  g.save();
  g.translate(79, 93);
  shape(ink, 'M-30 59V33Q-28 19 -12 16Q-34 7 -26 -20L-18 -32H18L26 -20Q34 7 12 16Q28 19 30 33V59Z');
  shape(silk, 'M-26 55V34L-19 24L0 19L19 24L26 34V55Z');
  shape(gold, 'M-24 55L16 23L24 30L-8 55Z');
  oval('#e3a165', 0, -2, 20, 22);
  for (const x of [-7, 7]) oval(ink, x, -4, 2.8, 5);
  if (face === 'K') shape(ink, 'M-20 1L0 11L20 1L14 18L0 28L-14 18Z');
  if (face === 'Q') for (const x of [-22, 22]) oval(gold, x, 12, 4, 6);
  if (face === 'J') {
    oval(silk, 0, -25, 28, 12);
    shape(gold, 'M4 -24Q10 -49 26 -49Q26 -35 4 -24');
  } else {
    shape(gold, 'M-20 -17L-26 -45L-11 -33L0 -49L11 -33L26 -45L20 -17Z');
    shape(silk, 'M-5 -27L0 -34L5 -27L0 -21Z');
  }
  g.restore();
}

export const cards = () => paint(13 * 120, 5 * 168, (g) => {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let c = 0; c < 53; c++) {
    g.save();
    g.translate((c % 13) * 120, Math.floor(c / 13) * 168);
    g.beginPath(); g.rect(0, 0, 120, 168); g.clip();
    g.fillStyle = '#f9eed6'; g.fillRect(0, 0, 120, 168);
    if (c === 52) {
      g.fillStyle = '#792034'; g.beginPath(); g.roundRect(8, 8, 104, 152, 8); g.fill();
      g.strokeStyle = '#d9b066'; g.lineWidth = 4; g.beginPath(); g.roundRect(16, 16, 88, 136, 5); g.stroke();
      g.fillStyle = '#f6e5c5'; g.beginPath(); g.moveTo(60, 54); g.lineTo(82, 84); g.lineTo(60, 114); g.lineTo(38, 84); g.fill();
    } else {
      const suit = Math.floor(c / 13);
      g.fillStyle = suit % 2 ? '#b3182c' : '#1c1820';
      // Rank and suit stand at the left edge, where the next card of a hand does not cover them.
      const face = FACES[c % 13], art = new Path2D(ART[SUIT_ART[suit]][0]);
      g.save(); g.translate(38, 42); if (face === '10') g.scale(0.78, 1); g.font = `70px ${DISPLAY}`; g.fillText(face, 0, 3); g.restore();
      const royal = c % 13 >= 10;
      for (const [x, y, size] of royal ? [[5, 76, 1.72]] : [[15, 77, 1.8], [51, 96, 2.62]]) {
        g.save(); g.translate(x, y); g.scale(size, size); g.fill(art); g.restore();
      }
      if (royal) court(g, face, suit % 2 === 1);
    }
    g.restore();
  }
});

const pie = Math.PI * 2;
/** A chip lying flat round the origin. `pale` marks the spots that do not take the chip's colour, 2 less at the lower edge. */
export function chip(r = 0.052, h = 0.018, sides = 24): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], pale: number[] = [];
  const at = (a: number, far: number, y: number) => [Math.cos(a) * far, y, Math.sin(a) * far];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * pie, b = ((i + 1) / sides) * pie, m = (a + b) / 2, spot = i % 4 ? 0 : 0.9, top = h / 2;
    // The lower edge is darker, so that a stack shows its layers.
    const flat = (points: number[][], n: number[], mark: number) => { for (const p of points) { pos.push(...p); nor.push(...n); pale.push(p[1] < 0 ? mark - 2 : mark); } };
    const band = (from: number, to: number, mark: number) => flat([at(a, from, top), at(a, to, top), at(b, to, top), at(a, from, top), at(b, to, top), at(b, from, top)], [0, 1, 0], mark);
    const side = [Math.cos(m), 0, Math.sin(m)];
    flat([at(a, r, -top), at(a, r, top), at(b, r, top), at(a, r, -top), at(b, r, top), at(b, r, -top)], side, spot);
    band(r, r * 0.74, spot);
    band(r * 0.74, r * 0.62, 0);
    band(r * 0.62, r * 0.55, 0.9);
    flat([at(a, r * 0.55, top), [0, top, 0], at(b, r * 0.55, top)], [0, 1, 0], 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('pale', new THREE.Float32BufferAttribute(pale, 1));
  return g;
}
export function chipMaterial(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float pale;\n' + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      float low = pale < -0.5 ? 0.45 : 1.0, mark = pale < -0.5 ? pale + 2.0 : pale;
      vColor.rgb = low * mix(vColor.rgb, dot(vColor.rgb, vec3(0.33)) > 0.45 ? vec3(0.55, 0.32, 0.1) : vec3(0.86, 0.76, 0.58), mark);`);
  };
  return m;
}

/** One thick card with round corners, its face at y = 0, in strips across so that it can curl. The attribute `cell` picks the picture and the curl. */
export function card(w = 0.2, d = 0.28, thick = 0.012, r = 0.018): THREE.BufferGeometry {
  const far = d / 2, half: [x: number, z: number][] = [[w / 2 - r, -far], [w / 2 - r * 0.29, -far + r * 0.29], [w / 2, -far + r], [w / 2, -far * 0.45]];
  const rows = [...half, [w / 2, 0], ...half.map(([x, z]) => [x, -z]).reverse()];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const put = (x: number, y: number, z: number, n: number[], u: number, v: number) => { pos.push(x, y, z); nor.push(...n); uv.push(u, v); };
  const wall = (x: number, z: number, X: number, Z: number) => {
    const long = Math.hypot(X - x, Z - z), n = [-(Z - z) / long, 0, (X - x) / long];
    for (const [a, y, b] of [[x, -thick, z], [X, -thick, Z], [X, 0, Z], [x, -thick, z], [X, 0, Z], [x, 0, z]]) put(a, y, b, n, 0.03, 0.03);
  };
  rows.slice(1).forEach(([X, Z], i) => {
    const [x, z] = rows[i];
    for (const [a, b] of [[-x, z], [-X, Z], [X, Z], [-x, z], [X, Z], [x, z]]) put(a, 0, b, [0, 1, 0], 0.5 + a / w, 0.5 - b / d);
    // The back underneath, for when it turns over. Below zero means: always the picture of the back.
    for (const [a, b] of [[-x, z], [X, Z], [-X, Z], [-x, z], [x, z], [X, Z]]) put(a, -thick, b, [0, -1, 0], -1.5 - a / w, 0.5 - b / d);
    wall(X, Z, x, z); wall(-x, z, -X, Z);
  });
  const x = w / 2 - r;
  wall(x, -far, -x, -far); wall(-x, far, x, far);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
export function cardMaterial(d = 0.28): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ map: cards(), color: 0xd2e2f4, roughness: 0.93 }), k = (4 / (d * d)).toFixed(2);
  m.onBeforeCompile = (s) => {
    // Keep ivory paper below the lamp bloom, even under the closest hanging shade.
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight /= 1.0 + 0.31 * max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));\noutgoingLight += diffuseColor.rgb * vec3(0.09, 0.1, 0.12);\n#include <opaque_fragment>');
    s.vertexShader = 'attribute vec3 cell;\n' + s.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (uv.x < 0.0 ? vec2(-1.0 - uv.x, uv.y) : uv + cell.xy) / vec2(13.0, 5.0);')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n objectNormal = normalize(objectNormal - vec3(0.0, 0.0, 2.0 * ${k} * cell.z * position.z * objectNormal.y));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed.y += cell.z * ${k} * position.z * position.z;`);
  };
  return m;
}
