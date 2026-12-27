/** Replies to what we already see. No timers, input or messages of their own. */
import * as THREE from 'three';
import { PEOPLE } from '../people';
import { EMOTE_TIME, Emote } from '../sim/emotes';

const { sin, cos, hypot, min, max, PI } = Math;
const gap = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z);
const approach = (from: number, to: number, dt: number) => from + (to - from) * (1 - Math.exp(-(to > from ? 7 : 2.8) * dt));
interface Point { x: number; z: number }
interface Tip extends Point { y: number }
interface Visitor extends Tip {
  room: number; yaw: number; grounded: boolean; speed: number;
  actor: { p: { emote: number; look: number; yaw: number }; enough: number };
}
interface Floor extends Point { radius: number }
interface Garden {
  floor: Floor;
  flowers: readonly Point[];
  soil(x: number, z: number): 'grass' | 'path' | undefined;
}
interface Swing extends Tip { length: number; yaw: number }

/** Stop at the plank to sit. A single seat follows a pendulum arc. Drawing the ride
 * never changes anyone's walking coordinates or the camera following them. */
export class Ride {
  rider?: Visitor;
  angle = 0;
  private amplitude = 0;
  shower = 1;
  private phase = 0;

  constructor(private swing: Swing) {}
  step(bodies: readonly Visitor[], dt: number, motion: boolean) {
    const s = this.swing;
    this.rider = bodies.find(b => !b.room && b.grounded && b.speed < 0.12 && gap(b, s) < 0.63);
    this.phase += dt * Math.sqrt(9.81 / s.length);
    // A friend can give the rider a push with the same button they use to wave.
    const push = this.rider && bodies.some(b => b !== this.rider && !b.room && b.actor.p.emote === Emote.wave && gap(b, s) < 3.5);
    const target = push ? 0.44 : this.rider ? 0.21 : 0;
    this.amplitude = motion ? approach(this.amplitude, target, dt * 0.2) : 0;
    const next = this.amplitude * sin(this.phase);
    // A hard push shakes leaves loose at the top of the arc.
    this.shower = motion && Math.abs(next) > 0.32 && Math.abs(this.angle) <= 0.32 ? 0 : min(1, this.shower + dt / 1.55);
    this.angle = next;
  }
  seat(b: Visitor) {
    if (b !== this.rider || !b.grounded || b.speed >= 0.12) return;
    const { x, y, z, length, yaw } = this.swing;
    const d = length * sin(this.angle);
    return { x: x + sin(yaw) * d, y: y + length * (1 - cos(this.angle)), z: z + cos(yaw) * d, yaw };
  }
}

interface Trace extends Point { born: number; yaw: number; foot: number; petal: boolean }
const COUNT = 96;
const REACH = 7;
const memory = (b: Visitor) => ({
  grounded: b.grounded, step: { x: b.x, z: b.z }, foot: 1, origin: { x: b.x, z: b.z }, landed: -99, double: false,
  wave: -99, cheer: -99, emote: 0, enough: 0, room: b.room, raised: 0,
});

/** A step reads bodies, never writes them. Body identity survives a change of clothes or seat. */
export class Play {
  readonly seen = new Map<Visitor, ReturnType<typeof memory>>();
  readonly traces: Trace[] = Array.from({ length: COUNT }, () => ({ x: 0, z: 0, yaw: 0, born: -99, foot: 0, petal: false }));
  private next = 0;
  readonly bloom: number[];
  flags = 0;
  party = 0;
  constructor(private garden: Garden) {
    this.bloom = garden.flowers.map(() => 0);
  }

  private mark(b: Visitor, foot: number, time: number): void {
    const x = b.x + cos(b.yaw) * foot * 0.145, z = b.z - sin(b.yaw) * foot * 0.145;
    if (this.garden.soil(x, z) !== 'grass') return;
    Object.assign(this.traces[this.next], { x, z, foot, born: time, yaw: b.yaw, petal: this.next % 5 === 1 });
    this.next = (this.next + 1) % COUNT;
  }

  step(bodies: readonly Visitor[], time: number, dt: number): void {
    for (const b of this.seen.keys()) if (!bodies.includes(b)) this.seen.delete(b);
    const here = bodies.filter(b => !b.room);
    const dancers = here.filter(b => b.actor.p.emote === Emote.dance);
    const { flowers } = this.garden;
    let landed = false;
    for (const b of bodies) {
      let m = this.seen.get(b);
      if (!m || m.room !== b.room) this.seen.set(b, m = memory(b));
      if (b.room) { m.raised = min(1, m.raised + dt * 1.8); continue; }
      if (b.grounded && !m.grounded && this.garden.soil(b.x, b.z)) {
        landed = true;
        m.landed = time;
        m.origin.x = b.x; m.origin.z = b.z;
        m.double = false;
        this.mark(b, -1, time);
        this.mark(b, 1, time);
      } else if (b.grounded && b.speed > 0.6 && gap(m.step, b) > 0.68) {
        this.mark(b, m.foot, time);
        m.foot *= -1;
        m.step.x = b.x; m.step.z = b.z;
      }
      if (!b.grounded || !m.grounded || b.speed <= 0.6) { m.step.x = b.x; m.step.z = b.z; }
      m.grounded = b.grounded;
      const { p: { emote }, enough } = b.actor;
      if (emote === Emote.wave && (emote !== m.emote || enough !== m.enough)) {
        m.wave = time;
        for (const other of here) {
          const friend = this.seen.get(other);
          if (other !== b && friend && time - friend.wave < EMOTE_TIME[Emote.wave] && gap(b, other) < 4) friend.cheer = m.cheer = time;
        }
      }
      m.emote = emote;
      m.enough = enough;
    }
    if (landed) {
      const together = here.filter(b => time - this.seen.get(b)!.landed < 0.26);
      if (together.length > 1) for (const b of together) this.seen.get(b)!.double = true;
    }
    this.flags = approach(this.flags, +(dancers.length >= 2), dt);
    this.party = approach(this.party, +(dancers.length >= 3), dt);
    flowers.forEach((f, i) => {
      const on = dancers.length >= 3 || dancers.some(b => gap(f, b) < REACH);
      this.bloom[i] = approach(this.bloom[i], +on, dt);
    });
  }
}

export interface Sway extends Tip { bend(dx: number, dy: number, dz: number): void }
/** Local plaza coordinates in metres. Only open gates, with room numbers from the existing place messages.
 * A bend gives the displacement per metre above the root. Zero restores the rest pose. */
export interface Playground extends Garden {
  height(x: number, z: number): number;
  press(x: number, z: number, weight: number): void;
  flowers: Sway[];
  swing: Swing & { tilt(angle: number): void };
  gates: { room: number; a: Tip; b: Tip }[];
}

// Small paintings on one sheet. White cloth takes its colour from the shirt of the owner.
const [DUST, TUFT, LEAF, PETAL, FLOWER, ROPE, CLOTH, ACORN] = [0, 1, 2, 3, 4, 5, 6, 7];
function sheet() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const wash = (x: number, y: number, r: number, color: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const path = (d: string, color: string | CanvasGradient) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  const tile = (n: number) => c.setTransform(1, 0, 0, 1, n * 128 + 64, 64);
  tile(DUST);
  for (let i = 0; i < 36; i++) wash(sin(72 * i) * 32, cos(5 * i) * 18, 19 + sin(9 * i) * 10, i % 4 ? '#ffdd9e50' : '#ffecc87d');
  for (let i = 0; i < 80; i++) wash(sin(125 * i) * 47, cos(5 * i) * 35, 1 + i % 4, '#a2602aa0');
  for (let i = 0; i < 10; i++) {
    c.save();
    c.translate(sin(i * 42) * 36, cos(i * 55) * 18);
    c.scale(0.6 + 0.3 * sin(i * 5), 0.6 + 0.4 * cos(i * 6));
    path('M-16 12 Q-20 1 -11 -3 Q-7 -22 5 -11 Q20 -10 14 8 L1 16Z', '#c17d3f80');
    path('M-16 8 Q-20 -1 -11 -6 Q-7 -25 6 -13 Q20 -11 14 4 L1 10Z', '#ffedc8da');
    c.restore();
  }
  tile(TUFT);
  wash(0, 5, 53, '#243718b0');
  path('M-24 -42 Q10 -63 23 -34 Q32 -18 18 2 L-23 4 Q-36 -18 -24 -42 M-22 17 L17 13 Q25 51 -1 51 Q-25 51 -22 17', '#252d15ed');
  for (let i = 0; i < 16; i++) {
    c.save();
    c.translate((i % 2 ? 1 : -1) * (31 + sin(i) * 4), cos(i * 8) * 31);
    c.rotate(sin(i * 9) * 0.9);
    path('M-5 9 Q-5 -14 10 -24 Q4 -8 3 8Z', ['#425526', '#94a44a', '#597730', '#b6ba63'][i % 4]);
    c.restore();
  }
  tile(ACORN);
  path('M-34 -12 Q-36 35 -3 44 L2 51 L6 43 Q38 33 32 -14Z', '#703b1c');
  path('M-27 -12 Q-24 34 3 39 Q28 31 26 -18Z', '#c17932');
  path('M-17 -10 Q-20 21 -3 27 L-8 -9Z', '#f7be68');
  path('M-4 -28 Q-11 -51 7 -57 L12 -52 Q-2 -46 4 -29 M-39 -8 C-44 -52 45 -53 39 -8 Q11 9 -39 -8', '#4b321f');
  for (let i = 0; i < 9; i++) wash((i % 5 - 2) * 13 + (i > 4 ? 6 : 0), i > 4 ? -26 : -14, 8, '#da995adf');
  tile(LEAF);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    path('M0 50 Q-33 42 -26 26 Q-7 18 -33 14 C-55 12 -46 -12 -32 -8 Q-12 -4 -28 -23 Q-36 -45 -13 -36 Q-15 -54 0 -58Z', side > 0 ? '#dda340' : '#aa5c23');
    path('M0 58 L-3 -38 L1 -16 L-22 -28 L0 -11 L0 11 L-32 1 L0 16 L0 36 L-18 29 L0 41Z', '#f5cc78');
    c.restore();
  }
  const petal = () => {
    const g = c.createLinearGradient(0, -50, 0, 0);
    g.addColorStop(0, '#fffdea');
    g.addColorStop(0.5, '#ffe5ac');
    g.addColorStop(1, '#cd8843');
    path('M0 3 C-42 -26 -25 -60 7 -49 C28 -41 21 -13 0 3', g);
    path('M0 2 Q-6 -26 11 -48 Q32 -30 0 2', '#d8904c66');
    path('M0 0 L-7 -34 L2 -12 L13 -27Z', '#fff1cb5a');
  };
  tile(PETAL);
  c.translate(0, 41);
  c.scale(1.65, 1.8);
  petal();
  tile(FLOWER);
  for (let i = 0; i < 5; i++) { c.rotate(PI * 0.4); petal(); }
  wash(0, 0, 23, '#bf6309');
  wash(3, -3, 7, '#fff09a');
  tile(ROPE);
  c.fillStyle = '#724326';
  c.fillRect(-64, -52, 128, 104);
  for (let i = -72; i < 72; i += 16) {
    c.fillStyle = '#ce9656';
    c.fillRect(i, -37, 13, 42);
  }
  tile(CLOTH);
  const cloth = c.createLinearGradient(-58, 0, 58, 0);
  [0.65, 1, 0.73, 0.92, 0.84, 0.55].forEach((v, i) => cloth.addColorStop(i / 5, 'hsl(35 18% ' + v * 100 + '%)'));
  path('M-62 -62H62L4 61Z', cloth);
  path('M-60 -55 L59 -55 L54 -45 L-53 -45 Z M-23 7 L3 -16 L25 7 L4 29 Z', '#57311977');
  c.setLineDash([4, 3]);
  c.strokeStyle = '#fff4daaa';
  c.lineWidth = 2;
  c.stroke(new Path2D('M-57 -56H57L4 51Z'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** One draw, depth-tested even for the wisps. Each scrap lies on the ground or hangs upright. */
class Scraps {
  private n = 0;
  private geo = new THREE.BufferGeometry();
  private pos = new THREE.BufferAttribute(new Float32Array(4096 * 3), 3);
  private uv = new THREE.BufferAttribute(new Float32Array(4096 * 2), 2);
  private tint = new THREE.BufferAttribute(new Float32Array(4096 * 4), 4);
  readonly mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({
    map: sheet(), transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true,
  }));

  constructor() {
    for (const attr of [this.pos, this.tint, this.uv]) attr.setUsage(THREE.StreamDrawUsage);
    this.geo.setAttribute('position', this.pos).setAttribute('uv', this.uv).setAttribute('color', this.tint);
    const indices = [];
    for (let i = 0; i < this.pos.count; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    this.geo.setIndex(indices);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }

  private color = new THREE.Color();
  private white = new THREE.Color();
  protected add(tile: number, x: number, y: number, z: number, w: number, h: number, yaw: number, alpha: number, flat = false, slope = 0, tint?: string, skew = 0) {
    if (alpha < 0.01 || this.n >= this.pos.count) return;
    const c = cos(yaw), s = sin(yaw), { r, g, b } = tint ? this.color.set(tint) : this.white;
    for (let i = 0; i < 4; i++) {
      const u = +(i === 1 || i === 2), v = +(i >= 2), across = (u - 0.5) * w + (1 - v) * skew, up = (v - 0.5) * h;
      this.pos.setXYZ(this.n, x + c * across + (flat ? s * up : 0), y + (flat ? 0 : up + slope * across), z - s * across + (flat ? c * up : 0));
      this.uv.setXY(this.n, (tile + 0.035 + u * 0.93) / 8, v);
      this.tint.setXYZW(this.n++, r, g, b, alpha);
    }
  }

  protected send() {
    this.mesh.visible = !!this.n;
    this.geo.setDrawRange(0, this.n * 1.5);
    for (const attr of [this.pos, this.tint, this.uv]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.n * attr.itemSize);
      attr.needsUpdate = true;
    }
    this.n = 0;
  }
}

export class Toys extends Scraps {
  private play: Play;
  ride: Ride;
  constructor(private site: Playground) {
    super();
    this.play = new Play(site);
    this.ride = new Ride(site.swing);
  }
  reset() { this.play = new Play(this.site); this.ride = new Ride(this.site.swing); }

  update(bodies: readonly Visitor[], time: number, dt: number, yaw: number, motion: boolean, eye?: Point) {
    const { site, play } = this;
    play.step(bodies, time, dt);
    site.swing.tilt(this.ride.angle);
    if (motion && this.ride.shower < 1) {
      const { x, y, z, length } = site.swing;
      for (let i = 0; i < 7; i++) {
        const u = this.ride.shower, a = i * 2.4 + u;
        const r = 0.55 + u * (1.2 + 0.43 * sin(i));
        this.add(LEAF, x + r * cos(a), y + length - u ** 1.6 * (length + 0.3 * sin(i)), z + r * sin(a),
          0.24, 0.33, yaw + sin(i + u * 7), sin(PI * u), false, cos(a + 5 * u));
      }
    }
    for (const t of play.traces) {
      const alpha = 1 - ((time - t.born) / 3.8) ** 2;
      if (alpha <= 0) continue;
      site.press(t.x, t.z, alpha);
      const y = site.height(t.x, t.z) + 0.032;
      this.add(TUFT, t.x, y, t.z, 0.45, 0.56, t.yaw + t.foot * 0.13, alpha, true);
      const u = min(1, (time - t.born) / 0.55);
      if (motion && u < 1) {
        const d = 0.14 + 0.47 * u, a = t.yaw + t.foot * 0.65;
        const x = t.x + d * sin(a), z = t.z + d * cos(a);
        const hop = t.petal ? 0.24 * Math.abs(sin(PI * u * 1.65)) : 0.39 * sin(PI * u);
        this.add(t.petal ? ACORN : LEAF, x, y + hop, z, 0.22, 0.28, yaw, min(1, (1 - u) * 4), false, sin(u * 7) * t.foot);
      }
      if (t.petal) this.add(PETAL, t.x + 0.09 * t.foot, y, t.z, 0.19, 0.24, t.yaw + t.foot, alpha, true);
    }
    for (const b of bodies) {
      if (b.room) continue;
      const m = play.seen.get(b)!;
      const t = (time - m.landed) / 0.85;
      if (t < 1) this.dust(m.origin, t, m.double, yaw, motion);
      if (motion && play.party > 0.01 && b.actor.p.emote === Emote.dance) {
        const beat = time / 1.04 + b.x * 0.036;
        for (let i = 0; i < 7; i++) {
          const hop = (beat + i * 0.047 + 10) % 1;
          const a = i * 2.4 + hop * 1.7 + b.z, r = 0.32 + hop * (0.89 + 0.21 * sin(i * 42));
          const x = b.x + sin(a) * r, z = b.z + cos(a) * r;
          this.add(i % 3 ? LEAF : PETAL, x, site.height(x, z) + (0.24 + i * 0.06) * sin(PI * hop), z, 0.21 + 0.08 * sin(a), 0.28, yaw + 0.7 * cos(a), play.party * min(1, 1.65 * sin(PI * hop)), false, 0.9 * sin(a));
        }
      }
      const age = (time - m.cheer) / 1.35;
      if (age < 1) {
        const hand = this.ride.seat(b) ?? { x: b.x, y: site.height(b.x, b.z) + b.y, z: b.z };
        const rise = motion ? age : 0.42;
        for (let i = 0; i < 6; i++) {
          const arc = rise * 5 - i * 0.8, side = 0.48 + 0.18 * rise + 0.15 * sin(arc);
          const size = i ? 0.16 + 0.045 * sin(i) : 0.46;
          this.add(i ? PETAL : FLOWER, hand.x - cos(b.actor.p.yaw) * side, hand.y + 1.65 + 1.05 * rise - i * 0.114, hand.z + sin(b.actor.p.yaw) * side, size, size, yaw, min(1, sin(PI * age) * 2), false, 0.27 * sin(arc));
        }
      }
    }
    this.garden(time, yaw, motion, eye);
    this.pennants(bodies, time, motion, eye);
    this.send();
  }

  private garden(time: number, yaw: number, motion: boolean, eye?: Point) {
    const { play, site } = this;
    const beat = time * PI / 0.52;
    site.flowers.forEach((f, i) => {
      const k = motion && play.bloom[i] > 0.01 ? play.bloom[i] : 0;
      if (!k) { f.bend(0, 0, 0); return; }
      const a = beat + 0.38 * gap(site.floor, f);
      f.bend(k * 0.57 * sin(a), k * (0.15 + 0.24 * cos(2 * a)), k * 0.28 * sin(i + a));
      if (eye && gap(f, eye) > 12) return;
      const u = (time * 0.63 + i * 0.77) % 1;
      this.add(PETAL, f.x + 0.45 * sin(i + u * 4), f.y + 0.2 + u, f.z + u * 0.4, 0.21, 0.25, yaw + sin(u * 5), k * sin(PI * u), false, 0.52 * sin(a));
    });
    if (motion && play.party > 0.01) for (let i = 0; i < 28; i++) {
      const u = (time * 0.39 + i * 0.41) % 1, r = site.floor.radius * (0.6 + u * 0.65);
      const x = site.floor.x + sin(i * 2.4 + u * 0.3) * r, z = site.floor.z + cos(i * 2.4 + u * 0.3) * r;
      if (eye && hypot(x - eye.x, z - eye.z) > 15) continue;
      this.add(i % 3 ? LEAF : PETAL, x, site.height(x, z) + sin(u * PI) * 0.85, z, 0.24, 0.26, yaw + sin(u * 5), sin(PI * u) * play.party, false, sin(i + beat));
    }
  }

  private pennants(bodies: readonly Visitor[], time: number, motion: boolean, eye?: Point) {
    const { play, site } = this, beat = time * PI / 0.52;
    for (const { room, a, b } of site.gates) {
      if (room > 2 && (!bodies.length || eye && hypot(a.x - eye.x, a.z - eye.z) > 34)) continue;
      const turn = Math.atan2(a.z - b.z, b.x - a.x), span = gap(a, b);
      const height = (u: number) => a.y + (b.y - a.y) * u - 1.35 * u * (1 - u);
      const along = (u: number, tile: number, w: number, h: number, tint?: string) => {
        const sway = motion ? (0.04 + 0.29 * play.flags) * sin(beat - 7 * u) : 0;
        const slope = (b.y - a.y - 1.35 * (1 - 2 * u)) / span;
        this.add(tile, a.x + (b.x - a.x) * u, height(u) - (tile === CLOTH ? h / 2 : 0), a.z + (b.z - a.z) * u, w, h, turn, 1, false, slope, tint, tile === CLOTH ? sway : 0);
      };
      for (let i = 0; i < 16; i++) along((i + 0.5) / 16, ROPE, span / 16 + 0.008, 0.07);
      // A faded tie on either end catches the dance even before anyone has gone through.
      for (const u of [0.035, 0.965]) along(u, CLOTH, 0.31, 0.48, '#af7646');
      let i = 0;
      for (const friend of bodies) if (friend.room === room) {
        const up = motion ? play.seen.get(friend)!.raised : 1;
        const slot = 0.5 + Math.ceil(i / 2) * (i % 2 ? 1 : -1) / 8;
        const height = (1 - (1 - up) ** 2 + 0.12 * sin(PI * up)) * (0.72 + (motion ? 0.04 * sin(time * 2 + i) : 0));
        along(slot, CLOTH, min(0.94, span * 0.117), height, PEOPLE[friend.actor.p.look].tint.main);
        i++;
      }
    }
  }

  private dust(at: Point, t: number, double: boolean, yaw: number, motion: boolean) {
    const u = motion ? 1 - (1 - t) ** 2 : 0.25;
    const grass = this.site.soil(at.x, at.z) === 'grass';
    const r = 0.26 + u * (double ? 2.15 : 1.18) * (grass ? 0.74 : 1);
    for (let i = 0; i < 28; i++) {
      const seed = i * 41 + at.x * 3 + at.z;
      if (sin(seed) < -0.75) continue;
      const a = i * PI / 14, d = r * (1 + sin(seed * 3) * 0.09);
      const x = at.x + sin(a) * d, z = at.z + cos(a) * d;
      if (!this.site.soil(x, z)) continue;
      const y = this.site.height(x, z) + 0.025;
      const fade = (1 - t) * (0.8 + 0.2 * sin(i * 13));
      if (grass) {
        this.add(TUFT, x, y, z, 0.36, 0.34, a, fade * 0.6, true);
        if (motion && i % 2) this.add(i % 3 ? LEAF : PETAL, x, y + sin(t * PI) * (0.32 + 0.18 * sin(seed)), z, 0.22, 0.25, yaw + sin(seed + 6 * t), fade, false, 0.9 * sin(seed + t * 5));
        continue;
      }
      this.add(DUST, x, y, z, max(0.45, r * 0.55), 0.42 + t * 0.28, a, fade * 0.65, true, 0, '#9e693c');
      if (motion && i % 2) {
        const h = 0.42 + 0.22 * cos(13 * i) + t * 0.24;
        this.add(DUST, x, y + h * 0.35, z, h * 1.28, h, yaw, fade);
        if (i % 3 === 1) this.add(LEAF, x, y + 0.4 * sin(t * PI), z, 0.21, 0.22, yaw + sin(u * 4), fade, false, sin(i + u * 4));
      }
    }
  }
}
