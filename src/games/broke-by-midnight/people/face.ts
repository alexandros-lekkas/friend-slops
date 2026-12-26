/**
 * Eyes, lids, brows and a mouth. At rest there are only the two white ovals of the drawings. All of it is one mesh of soft
 * patches laid on the head (chart.ts), worked out again only while it moves and is large enough on the screen to be seen.
 */
import * as THREE from 'three';
import { chartOf, forward, spot, type Chart } from './chart';
import { bold, Feeling, NAMES, type Look, type Senses } from './feelings';
import type { Person } from './pack';
import { skinned } from '../../../render/skin';

const { abs, cos, hypot, max, min, sin, sqrt, PI } = Math;
const clamp = (v: number, lo: number, hi: number) => max(lo, min(hi, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A net of points: columns from the left end to the right one, and rows from below to above. */
interface Patch { from: number; cols: number; rows: readonly number[] }
let points = 0;
const patch = (cols: number, rows: readonly number[]): Patch => { const p = { from: points, cols, rows }; points += cols * rows.length; return p; };
const span = (n: number) => Array.from({ length: n }, (_, i) => sin(((i / (n - 1)) * 2 - 1) * (PI / 2)));
/** The first of each pair is the left (+x) one. Eyes come first: at rest nothing else is drawn. */
const EYES = [patch(17, span(9)), patch(17, span(9))];
const FOLD = [-1, 0, 0.12, 0.45, 0.8, 1];
/** Upper and lower one of the left eye, then of the right one. */
const LIDS = [0, 1, 2, 3].map((i) => patch(13, i % 2 ? [...FOLD].reverse() : FOLD));
const BROWS = [patch(13, span(7)), patch(13, span(7))];
const MOUTH = patch(19, [-1.5, -1.0001, -1, -0.7, -0.3, 0.2, 1, 1.0001, 1.5]);
const nets = [...EYES, ...LIDS, ...BROWS, MOUTH];
const INDEX = new THREE.BufferAttribute(Uint16Array.from(nets.flatMap(({ from, cols, rows }) => rows.slice(1).flatMap((_, r) => Array.from({ length: cols - 1 }, (_, c) => {
  const a = from + r * cols + c, b = a + cols;
  return [a, a + 1, b, a + 1, b + 1, b];
}).flat()))), 1);
/** How much of it are the eyes. */
const RESTING = EYES.length * 16 * 8 * 6;

/** Stuff as in stuff.ts: white that keeps a little light of its own, hair, and plain. */
const [WHITE, FUR, PLAIN] = [17.875, 13.8, 0];
export const IVORY = new THREE.Color('#fff6e6');
/** Below this many pixels a metre a face is two pale dots and stays so. From the first to the second it speaks up. */
const LEAST = 26, [CLEAR, SMALL] = [330, 90];
const MATERIAL = skinned(new THREE.MeshStandardMaterial({ vertexColors: true }));
const ROOM = new THREE.Vector2();
/** A few faces a picture are worked out again. The rest, further off, wait for the next one. */
const MOST = 3;
let [picture, done] = [NaN, 0];

/** One point as it is being laid: where, how far above the skin, and its colour. */
const p = { x: 0, y: 0, rise: 0, r: 0, g: 0, b: 0, a: 0 };
/** Round at both ends, straight in between: how thick a stroke is at `u`. */
const capped = (u: number, cap: number) => sqrt(max(0, 1 - (max(0, abs(u) - 1 + cap) / cap) ** 2));

export class Face {
  readonly mesh: THREE.Mesh;
  readonly feeling: Feeling;
  private chart: Chart;
  /** Pixels a metre, when it was last drawn, and how many pictures ago that may be. */
  private size = 0;
  private seen = 0;
  private made?: Look;
  private madeAt = 0;
  private waited = 0;
  private y: number;
  private brow: THREE.Color;
  private off: number;
  /** How far over the eyes the brows are. */
  private above: number;
  private pos = new Float32Array(points * 3);
  private nor = new Float32Array(points * 3);
  private col = new Float32Array(points * 4);

  constructor(private person: Person, shape: THREE.BufferGeometry, own: number, brow: THREE.Color, private weak = false) {
    const { eyes, frame } = person;
    this.feeling = new Feeling(own);
    this.y = eyes.y - frame.neck;
    this.chart = chartOf(shape, frame.neck, eyes);
    this.brow = brow.clone();
    // Eyes that were drawn on glasses stay on them.
    const off = eyes.z - forward(this.chart, eyes.x, this.y);
    this.off = off > 0.01 ? off : 0;
    this.above = Math.max(eyes.h * 1.42, this.chart.glass === undefined ? 0 : this.chart.glass - this.y + eyes.w * 0.75);
    const g = new THREE.BufferGeometry();
    for (const [name, data, wide] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 4]] as const) g.setAttribute(name, new THREE.BufferAttribute(data, wide).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(INDEX);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, this.y, eyes.z), eyes.x * 4);
    this.mesh = new THREE.Mesh(g, MATERIAL);
    this.mesh.receiveShadow = !weak;
    this.mesh.onBeforeRender = (r, _s, camera) => {
      const [a, b] = [camera.matrixWorld.elements, this.mesh.matrixWorld.elements];
      this.size = (camera.projectionMatrix.elements[5] * r.getSize(ROOM).y) / 2 / max(0.1, hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]));
      this.seen = 4;
    };
    this.draw(this.feeling.now, 0);
  }

  update(dt: number, time: number, senses: Senses): void {
    const felt = this.feeling.update(dt, time, senses);
    if (this.seen-- <= 0 || this.size < LEAST) return;
    const k = clamp((CLEAR - this.size) / (CLEAR - SMALL), 0, 1);
    const look = bold(felt, k);
    const { made } = this;
    // Not again for what nobody could see from here.
    const least = min(0.03, 1.2 / this.size);
    if (made && abs(k - this.madeAt) < 0.1 && NAMES.every((n) => abs(look[n] - made[n]) <= least && (look[n] === 0) === (made[n] === 0))) return;
    if (time !== picture) [picture, done] = [time, 0];
    if (++done > MOST && ++this.waited < 3) return;
    this.waited = 0;
    this.draw(look, k);
  }

  /** Wears exactly this look. */
  draw(look: Look, k: number): void {
    const { eyes } = this.person;
    this.made = { ...look };
    this.madeAt = k;
    const swell = 1 + 0.16 * k * min(1, look.brow + look.arch + look.lid);
    const w = eyes.w * look.wide * swell;
    const brows = look.brow > 0.02;
    // Seen from further off the head itself is simpler, so all of this lies a little higher.
    const lift = (this.weak ? 0.0034 : 0.0012) + 0.0025 * k;
    // Brows need room under a brim or a fringe. If there is none, the eyes give way.
    const thick = eyes.w * mix(0.27, 0.4, k) * look.brow;
    const over = [0, 1].map((i) => {
      const y = this.y + this.above + eyes.h * (look.raise + (i ? 0 : look.cock)) + thick * 0.4;
      return brows ? clamp(y + thick * 1.8 - this.chart.brim[i], 0, eyes.h * 0.8) * look.brow : 0;
    });
    const down = max(...over);
    const h = eyes.h * look.tall * swell - down * 0.35;
    const [lid, low] = [clamp(look.lid * (1 - look.arch), 0, 1), clamp(look.low * (1 - look.arch), 0, 1)];
    const shut = clamp((lid + low - 1.2) / 0.6, 0, 1);

    for (const [i, side] of [1, -1].entries()) {
      const [ex, ey] = [side * eyes.x + look.dx * eyes.w, this.y + look.dy * eyes.h - down * 0.65];
      const fall = -0.18;
      const upper = (x: number) => mix(1.12, fall, lid) - side * x * look.slant * 0.6 * min(1, lid * 4) * (1 - 0.6 * shut) + 0.32 * (0.4 - x * x) * min(1, lid * 3) * (1 - lid) - 0.16 * shut * (1 - x * x);
      const lower = (x: number) => mix(-1.12, fall, low) - side * x * look.slant * 0.6 * shut - 0.4 * (0.4 - x * x) * min(1, low * 3) * (1 - low) - 0.16 * shut * (1 - x * x);
      /** How far an eye stands out at a place in it, 1 in the middle. */
      const dome = (x: number, y: number) => sqrt(max(0, 1 - x * x - y * y));
      const deep = eyes.w * 0.3 * (1 - 0.45 * shut);

      this.lay(EYES[i], (u, s) => {
        const rim = sqrt(max(0, 1 - u * u));
        const hi = clamp(upper(u), -rim, rim), lo = clamp(lower(u), -rim, rim);
        const y = hi > lo ? mix(lo, hi, (s + 1) / 2) : lo;
        const [ox, oy] = [u * w, y * h];
        let rise = (hi - lo > 0.02 || rim < 0.05 ? deep * dome(u, y) : -0.004) + lift - 0.0004;
        // The bow of a happy eye: a thick line over a round arch.
        const turn = u * 1.42;
        const [bx, by] = [eyes.w * 1.36 * swell * look.wide, eyes.h * 0.98 * swell];
        const t = eyes.w * mix(0.31, 0.4, k) * capped(u, 0.13);
        const [nx, ny] = [sin(turn) * by, cos(turn) * bx];
        const n = hypot(nx, ny);
        const a = look.arch;
        p.x = ex + mix(ox, sin(turn) * bx + (nx / n) * s * t, a);
        p.y = ey + mix(oy, (cos(turn) - 0.62) * by + (ny / n) * s * t, a);
        rise = mix(rise, lift - 0.0004 + t * 0.75 * sqrt(max(0, 1 - s * s)), a);
        p.rise = rise + this.off;
        p.r = 0.985; p.g = 0.965; p.b = 0.925; p.a = WHITE;
      });

      for (const [j, below] of [false, true].entries()) {
        const there = below ? low : lid;
        if (there < 0.02) { this.hide(LIDS[i * 2 + j]); continue; }
        this.lay(LIDS[i * 2 + j], (x, row) => this.fold(x, row, below, there, shut, upper(x), lower(x), ex, ey, w, h, deep, lift, dome), 0.8);
      }

      if (!brows) this.hide(BROWS[i]);
      else this.lay(BROWS[i], (u, s) => {
        const long = eyes.w * 1.4 * mix(0.5, 1, look.brow) * (1 + 0.12 * k);
        const t = max(1e-5, thick * capped(u, 0.2) * (1 - 0.16 * side * u));
        const lean = -side * look.tilt * 0.75;
        const y = this.y + this.above + eyes.h * (look.raise + (i ? 0 : look.cock)) - over[i] + eyes.w * 0.34 * (0.4 - u * u);
        p.x = side * eyes.x * 1.03 + look.dx * eyes.w * 0.3 + u * long * cos(lean) - s * t * sin(lean);
        p.y = y + u * long * sin(lean) + s * t * cos(lean);
        p.rise = (lift - 0.0004) * min(1, look.brow * 2) - 0.004 * max(0, 1 - look.brow * 2) + t * 0.95 * sqrt(max(0, 1 - s * s));
        const { r, g, b } = this.brow;
        p.r = sqrt(r); p.g = sqrt(g); p.b = sqrt(b); p.a = r > 0.4 ? WHITE : FUR;
      });
    }

    this.mouth(look, lift, k);
    const g = this.mesh.geometry;
    for (const name of ['position', 'normal', 'color']) g.getAttribute(name).needsUpdate = true;
    g.setDrawRange(0, brows || lid > 0.02 || low > 0.02 || look.mouth > 0 ? Infinity : RESTING);
  }

  private fold(x: number, row: number, below: boolean, there: number, shut: number, top: number, bottom: number, ex: number, ey: number, w: number, h: number, deep: number, lift: number, dome: (x: number, y: number) => number): void {
    const rim = sqrt(max(0, 1 - x * x));
    // From its edge, row 0, to where it grows out of the face, row 1. Row -1 goes down to the white behind the edge.
    const edge = below ? max(-rim, min(bottom, top - 0.09 * shut)) : min(rim, max(top, -rim));
    const root = (below ? -1 : 1) * rim * 1.05;
    const y = mix(edge, root, clamp(row, 0, 1));
    p.x = ex + x * w * mix(1, 1.05, clamp(row, 0, 1));
    p.y = ey + y * h;
    const gone = there < 0.02 || (below ? edge <= -rim + 1e-3 : edge >= rim - 1e-3);
    p.rise = gone ? -0.02 : this.off + lift + (row < 0 ? deep * dome(x, y) * 0.8 - 0.0006 : (deep * dome(x, y) + 0.0014) * (1 - max(0, row - 0.8) * 5) - (row === 1 ? 0.003 : 0));
    const c = spot(this.chart, p.x, p.y);
    // The fold is the only line on the whole face.
    const shade = row < 0 ? mix(0.8, 0.4, shut) : row === 0 ? 0.93 : 1;
    p.r = c[1] * shade; p.g = c[2] * shade * mix(0.9, 1, shade); p.b = c[3] * shade * mix(0.86, 1, shade); p.a = c[4];
  }

  private mouth(look: Look, lift: number, k: number): void {
    const { eyes } = this.person;
    const { chart } = this;
    const u1 = eyes.x;
    if (look.mouth <= 0 || look.up + look.down <= 0.003) return this.hide(MOUTH);
    const room = (chart.lip ?? this.y) - chart.chin;
    const at = this.person.mouth ? this.person.mouth.y - this.person.frame.neck : chart.lip === undefined ? mix(this.y, chart.chin, 0.56) : chart.lip - min(0.012, room * 0.25);
    const wide = max(look.mouth, 1e-3) * u1;
    const [up, down] = [look.up * u1, min(look.down * u1, (at - chart.chin) * 0.8)];
    const open = clamp((look.up + look.down - 0.08) / 0.16, 0, 1);
    const bend = (u: number) => look.smile * wide * (u * u - 0.4) + look.skew * wide * (max(0, u) ** 2 * 1.3 - 0.2);
    this.lay(MOUTH, (u, s) => {
      const lip = abs(s) > 1;
      // Full at the corners, more so when it is only a line.
      const full = max(0, 1 - u * u) ** mix(0.3, 0.52, open);
      const t = clamp(s, -1, 1);
      const out = abs(s) > 1.2 ? u1 * 0.05 : 0;
      p.x = u * (wide + out) * (1 - 0.08 * max(0, -t) * open);
      p.y = at + bend(u) + (t > 0 ? up : down) * t * full + Math.sign(s) * out * (0.35 + 0.65 * full);
      p.rise = lip ? (out ? -0.0016 : lift * 0.9) : lift;
      const c = spot(chart, p.x, p.y);
      if (lip) {
        const shade = out ? 1 : mix(0.86, 0.72, open);
        p.r = c[1] * shade; p.g = c[2] * shade * 0.97; p.b = c[3] * shade * 0.97; p.a = c[4];
        return;
      }
      // Shut it is a crease in the skin. Open it is dark under the upper lip, and further down light still finds a little red.
      const lit = open * clamp(-s * 1.2 - 0.1, 0, 1) * full;
      const crease = (1 - open) * mix(0.16, 0.08, k);
      p.r = 0.022 + 0.34 * lit + c[1] ** 2 * crease; p.g = 0.008 + 0.07 * lit + c[2] ** 2 * crease * 0.7; p.b = 0.008 + 0.06 * lit + c[3] ** 2 * crease * 0.65; p.a = PLAIN;
    }, 1);
  }

  /** Lays one patch on the head. `flat` 1 takes its light like the skin under it, 0 like the round thing it is. */
  private lay({ from, cols, rows }: Patch, shape: (u: number, s: number) => void, flat = 0): void {
    const { chart, pos, nor, col } = this;
    const last = rows.length - 1;
    const e = chart.x * 0.08;
    let n = from;
    for (let r = 0; r <= last; r++) for (let c = 0; c < cols; c++, n++) {
      shape(sin(((c / (cols - 1)) * 2 - 1) * (PI / 2)), rows[r]);
      pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = forward(chart, p.x, p.y) + p.rise;
      col[n * 4] = p.r; col[n * 4 + 1] = p.g; col[n * 4 + 2] = p.b; col[n * 4 + 3] = p.a;
    }
    n = from;
    for (let r = 0; r <= last; r++) for (let c = 0; c < cols; c++, n++) {
      const l = (c > 0 ? n - 1 : n) * 3, m = (c < cols - 1 ? n + 1 : n) * 3, d = (r > 0 ? n - cols : n) * 3, u = (r < last ? n + cols : n) * 3;
      const ax = pos[m] - pos[l], ay = pos[m + 1] - pos[l + 1], az = pos[m + 2] - pos[l + 2];
      const bx = pos[u] - pos[d], by = pos[u + 1] - pos[d + 1], bz = pos[u + 2] - pos[d + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      let long = sqrt(x * x + y * y + z * z);
      const much = long < 1e-10 ? 1 : flat;
      if (long < 1e-10) long = 1;
      x /= long; y /= long; z /= long;
      if (much > 0) {
        const px = pos[n * 3], py = pos[n * 3 + 1];
        const sx = (forward(chart, px - e, py) - forward(chart, px + e, py)) / (2 * e), sy = (forward(chart, px, py - e) - forward(chart, px, py + e)) / (2 * e);
        const steep = sqrt(sx * sx + sy * sy + 1);
        x = mix(x, sx / steep, much); y = mix(y, sy / steep, much); z = mix(z, 1 / steep, much);
        long = sqrt(x * x + y * y + z * z) || 1;
        x /= long; y /= long; z /= long;
      }
      nor[n * 3] = x; nor[n * 3 + 1] = y; nor[n * 3 + 2] = z;
    }
  }
  /** Takes a patch out of sight, once. */
  private hide({ from, cols, rows }: Patch): void {
    if (this.pos[from * 3 + 2] === -1) return;
    for (let n = from; n < from + cols * rows.length; n++) { this.pos[n * 3] = this.pos[n * 3 + 1] = 0; this.pos[n * 3 + 2] = -1; }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}
