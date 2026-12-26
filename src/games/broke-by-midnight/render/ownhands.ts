/** My own hands: they hang ready, swing as I walk, push, throw and carry, lie on the table and have their part in luck. Shapes come from src/people/arms.ts. */
import * as THREE from 'three';
import type { Act } from '../people/acts';
import { MANNERS } from '../people/manners';
import type { Key } from '../people/outfits';
import { unpack } from '../people/pack';
import { ease, lerp as mix, Spring, step, swell } from '../people/row';
import { skinned } from '../../../render/skin';

const FILES = import.meta.glob<string>('../people/own/*.bin', { query: '?url', import: 'default', eager: true });
const MATERIAL = skinned(new THREE.MeshStandardMaterial({ vertexColors: true }));
/** Drawn this much smaller and nearer, which looks the same and keeps them out of walls and tables. */
const NEAR = 0.55;
type Pose = 'rest' | 'push';

/** Files hold the right arm. `side` 0 is the left one, its mirror image. */
function sided({ position, normal, color, index }: ReturnType<typeof unpack>['near'], side: number, last: number): THREE.BufferGeometry {
  const [p, n, list] = [position.slice(), normal.slice(), side ? index.slice(0, last) : index.slice()];
  if (!side) {
    for (let i = 0; i < p.length; i += 3) { p[i] *= -1; n[i] *= -1; }
    for (let i = 0; i < list.length; i += 3) [list[i + 1], list[i + 2]] = [list[i + 2], list[i + 1]];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 4));
  g.setIndex(new THREE.BufferAttribute(list, 1));
  return g;
}

/** What I am doing, as the camera knows it. */
export interface Doing {
  /** Steps so far, how much I walk and how much of that is running, 0 to 1. How fast I rise or fall. */
  step: number; walk: number; run: number; rise: number;
  /** 0 to 1 as I sit down. */
  seated: number;
  /** Seconds since a push or a throw began. */
  since: number; throws: boolean;
  carries: boolean;
  yaw: number; pitch: number;
  clock: number;
  /** A tall screen shows less to the sides. */
  tall: boolean;
  /** Seconds I still lie on the floor, or 0. */
  down: number;
  /** Half the height of the picture at a distance of one, and how far its middle is moved aside and up, in the same measure. */
  view: number; aside: number; up: number;
}

const [X, Y, Z, M] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
/** Seconds a push or a throw takes. It has already landed when I hear of it, so it goes out at once and comes back slowly. */
export const PUSH = 0.6;

/** Where a hand is, as rows that are blended: aside, up, ahead, then where the forearm points (aside, up) and where the back of the hand looks (aside, up, back). Aside is away from the middle. */
type Hold = [x: number, y: number, z: number, toX: number, toY: number, backX: number, backY: number, backZ: number];
/** What my hands do once, like a body does in people/acts.ts. Each says how much of which hold, on top of what was there. */
type Blend = (k: number, hold: Hold) => void;
const FIST_UP: Hold = [0.56, 0.13, -0.66, -0.02, 2.2, 0.5, 0.5, 1];
const FIST_LOW: Hold = [0.33, -0.2, -0.5, -0.25, 0.7, 0.6, 1, 0.4];
const PALM_UP: Hold = [0.4, -0.17, -0.62, 0.3, 0.3, 0.25, -1, 0.2];
const OUT: Hold = [0.62, 0.1, -0.68, 0.45, 1.3, 0.7, -0.2, 1];
const LASTS: Partial<Record<Act, number>> = { bet: 0.8, roll: 1, cheer: 1.5, win: 2.7, sulk: 2.4, shrug: 1.1, clap: 2.1 };
const wave = (t: number, long: number) => 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / long);

const DEEDS: Partial<Record<Act, (add: Blend, t: number, right: boolean, glad: number, sorry: number) => void>> = {
  // Chips are gathered in, pushed out over the edge and let go.
  bet(add, t, right) {
    if (!right) return add(swell(t, 0.05, 0.2, 0.35, 0.6), [0.4, -0.38, -0.56, -0.2, 0.42, 0.34, 1, 0.5]);
    add(swell(t, 0, 0.12, 0.14, 0.26), [0.3, -0.33, -0.46, -0.1, 0.6, 0.3, 1, 0.6]);
    add(swell(t, 0.12, 0.3, 0.42, 0.8), [0.15, -0.22 + 0.03 * swell(t, 0.36, 0.44, 0.5, 0.6), -0.78, -0.16, 0.42 + 0.25 * swell(t, 0.34, 0.42, 0.5, 0.65), 0.1, 1, 0.3]);
  },
  // Shaken beside the ear, then low over the table.
  roll(add, t, right) {
    if (!right) return;
    const shake = Math.sin(t * 52) * 0.03 * swell(t, 0.06, 0.12, 0.3, 0.38);
    add(swell(t, 0, 0.1, 0.36, 0.46), [0.3, -0.02 + shake, -0.55, -0.1, 1.3, 0.6, 0.6, 0.8]);
    add(swell(t, 0.4, 0.5, 0.6, 1), [0.1, -0.21, -0.8, -0.18, 0.4, 0.1, 1, 0.3]);
  },
  cheer(add, t, right) {
    if (!right) return;
    const k = swell(t, 0, 0.16, 1, 1.45), low = wave(t, 0.44);
    add(k, [0.5, 0.02 - 0.17 * low, -0.6 + 0.05 * low, -0.1, 1.5 - 0.6 * low, 0.55, 0.7, 0.8]);
  },
  win(add, t, right, glad) {
    if (glad === 1) {
      // Yes. Yes. And open.
      const pull = swell(t, 0, 0.16, 0.2, 0.34) + swell(t, 0.42, 0.58, 0.62, 0.78);
      add(swell(t, 0, 0.12, 0.8, 0.95), [0.42, -0.03 - 0.24 * pull, -0.6 + 0.12 * pull, -0.15, 1.4 - 0.8 * pull, 0.6, 0.6, 0.8]);
      add(swell(t, 0.84, 1, 2.1, 2.65), [0.6, 0.02 + 0.02 * Math.sin(t * 6.4), -0.66, 0.5, 0.9, 0.2, -1, 0.6]);
    } else if (glad === 2) {
      if (right) add(swell(t, 0.08, 0.24, 2.1, 2.65), [0.54, 0.16 - 0.27 * wave(t - 0.24, 0.44) * step(0.24, 0.34, t) * step(1.5, 1.36, t), -0.64, 0, 2.4, 0.5, 0.4, 1]);
    } else if (glad === 3) {
      add(swell(t, 0, 0.18, 0.26, 0.42), [0.28, -0.42, -0.6, -0.1, 0.3, 0.4, 1, 0.5]);
      add(swell(t, 0.26, 0.42, 0.95, 1.15), FIST_UP);
      const which = Math.sin(((t - 1.12) * Math.PI) / 0.55) * (right ? 1 : -1);
      add(swell(t, 1, 1.16, 2.15, 2.7), [0.5 - 0.05 * which, 0.05 + 0.08 * which, -0.56, -0.7, 1.4, 0.8, 0.3, 0.9]);
    } else {
      // Both fists come up and go on beating, each a little apart from the other.
      add(swell(t, 0, 0.1, 0.12, 0.24), FIST_LOW);
      const beat = glad === 4 ? wave(t + (right ? 0.17 : 0), 0.34) : glad === 5 ? 0 : wave(t - 0.2, 0.52), side = glad === 5 ? 0.1 * Math.sin(((t - 0.2) * Math.PI) / 0.36) * (right ? 1 : -1) : 0;
      const [x, y, ...rest] = glad === 5 ? OUT : FIST_UP;
      add(swell(t, right ? 0.14 : 0.18, 0.32, 2, 2.6), [x + side, y - 0.17 * beat * step(1.9, 1.5, t) - 0.03, ...rest] as unknown as Hold);
    }
  },
  sulk(add, t, right, _glad, sorry) {
    if (sorry === 1) {
      // They just drop.
      add(swell(t, 0.1, 0.45, 1.5, 2.3), [0.36, -0.66, -0.52, 0, -0.1, 0.4, 1, 0.3]);
    } else if (sorry === 2) {
      // To the head, on both sides of what I see.
      add(swell(t, 0.05, 0.3, 1.5, 2), [0.5, 0.2 + 0.008 * Math.sin(t * 5), -0.42, -0.75, 1.7, 0.7, 0.2, 1]);
    } else {
      // Palms up at the ceiling, and then one goes over the brow.
      add(swell(t, 0, 0.2, 0.45, 0.7), PALM_UP);
      if (right) add(swell(t, 0.5, 0.8, 1.6, 2.2), [0.26, 0.13, -0.46, -1.3, 0.75, 0.2, 0.4, 1]);
      else add(swell(t, 0.5, 0.9, 1.6, 2.2), [0.4, -0.56, -0.55, 0, 0.1, 0.4, 1, 0.3]);
    }
  },
  shrug(add, t) { add(swell(t, 0.03, 0.24, 0.55, 1), PALM_UP); },
  clap(add, t) {
    const u = ((t - 0.2) / 0.46) % 1, gap = t < 0.2 ? 0.6 : u < 0.22 ? step(0.22, 0, u) * 0.7 : 0.7 * step(0.3, 0.95, u);
    add(swell(t, 0, 0.22, 1.65, 2.05), [0.065 + 0.17 * gap, -0.2 - 0.02 * gap, -0.64, -0.05 - 0.1 * gap, 0.85, 1, 0.1, 0.1]);
  },
};

export class OwnHands extends THREE.Group {
  private look = '';
  private sides = [0, 1].map(() => ({ group: new THREE.Group(), rest: new THREE.Mesh(), push: new THREE.Mesh() }));
  private lag = { x: 0, y: 0 };
  private was?: { yaw: number; pitch: number };
  private hold = 0;
  private run = 0;
  /** They sink when I land and float when I fall. */
  private heave = new Spring(0, 13, 0.42);
  private fell = 0;
  private act?: Act;
  private t = 0;
  private glad = 0;
  private sorry = 0;
  /** Seconds since I was thrown over. */
  private floored = 0;
  /** What the hands still have to make up after a sudden change of mind. */
  private last: Hold[] = [];
  private gap = [0, 1].map((): Hold => [0, 0, 0, 0, 0, 0, 0, 0]);

  constructor(weak: boolean) {
    super();
    this.scale.setScalar(NEAR);
    for (const { group, rest, push } of this.sides) {
      for (const m of [rest, push]) { m.material = MATERIAL; m.receiveShadow = !weak; m.frustumCulled = m.visible = false; group.add(m); }
      this.add(group);
    }
  }

  /** Puts on the arms of a player. They stay out of sight until the file is there. */
  wear(key: string): void {
    if (this.look === key) return;
    this.look = key;
    ({ glad: this.glad, sorry: this.sorry } = MANNERS[key as Key]);
    for (const { rest, push } of this.sides) for (const m of [rest, push]) { m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); }
    void this.fetch(key);
  }
  private async fetch(key: string): Promise<void> {
    for (let wait = 500; this.look === key; wait = Math.min(15000, wait * 2)) {
      try {
        const file = await fetch(FILES[`../people/own/${key}.bin`]);
        if (!file.ok || !file.body) throw Error(String(file.status));
        const { person, near, far } = unpack(new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
        if (this.look !== key) return;
        const { last } = person as unknown as { last: number[] };
        this.sides.forEach((s, side) => { s.rest.geometry = sided(near, side, last[0]); s.push.geometry = sided(far, side, last[1]); });
        return;
      } catch { await new Promise((done) => setTimeout(done, wait)); }
    }
  }

  /** Something done once, by name as everybody else's body does it. A push and a throw come with `since`. */
  does(act: Act, delay = 0): void {
    if (!DEEDS[act]) return;
    this.act = act;
    this.t = -delay;
    this.jolt();
  }
  /** The next picture starts from where the hands are now. */
  private jolt(): void { this.last.forEach((h, i) => { this.gap[i] = [...h]; }); this.fresh = true; }
  private fresh = false;

  frame(dt: number, d: Doing): void {
    if (this.act && (this.t += dt) > LASTS[this.act]!) this.act = undefined;
    if (d.down > 0 !== this.floored > 0) this.jolt();
    this.floored = d.down > 0 ? this.floored + dt : 0;
    if (this.floored) this.act = undefined;
    // The same size and place in the picture, however wide the camera looks and wherever the table wants its middle.
    const wide = d.view / 0.7536;
    this.scale.set(NEAR * wide, NEAR * wide, NEAR);
    this.position.set(d.aside * 0.62 * NEAR, d.up * 0.62 * NEAR, 0);
    // They come a moment after the head when I turn.
    const turned = this.was ? Math.atan2(Math.sin(d.yaw - this.was.yaw), Math.cos(d.yaw - this.was.yaw)) : 0;
    const nodded = this.was ? d.pitch - this.was.pitch : 0;
    this.was = { yaw: d.yaw, pitch: d.pitch };
    const keep = Math.exp(-9 * dt);
    this.lag.x = THREE.MathUtils.clamp((this.lag.x + turned * 0.24) * keep, -0.075, 0.075);
    this.lag.y = THREE.MathUtils.clamp((this.lag.y + nodded * 0.2) * keep, -0.055, 0.055);
    this.hold += ((d.carries ? 1 : 0) - this.hold) * ease(10, dt);
    this.run += (d.run - this.run) * ease(8, dt);
    // Landing takes away the speed at once.
    if (d.rise > this.fell + 1.5 && this.fell < -1) this.heave.v += this.fell * 0.22;
    this.fell = d.rise;
    const heave = this.heave.step(-Math.max(-5, Math.min(5, d.rise)) * 0.02, dt);
    const { hold, run } = this, t = d.since;
    const push = swell(t, 0, 0.09, 0.17, 0.42), after = Math.sin(Math.max(0, t - 0.3) * 14) * Math.exp(-Math.max(0, t - 0.3) * 7) * step(0.28, 0.36, t) * step(PUSH, PUSH - 0.1, t);

    this.sides.forEach(({ group, rest, push: flat }, i) => {
      const side = i ? 1 : -1;
      const p = d.throws && !i ? 0 : push;
      // The hand that does not throw is pulled back by the shoulder.
      const back = d.throws && !i ? push : 0;
      const pose: Pose = p > 0.12 ? 'push' : 'rest';
      rest.visible = pose === 'rest' && !!rest.geometry.index;
      flat.visible = pose === 'push' && !!flat.geometry.index;
      // Forward and up, back and down, a little inward in front: the path of a hand on an arm.
      const a = d.step + i * Math.PI, walk = d.walk * (1 - 0.75 * hold) * (1 - p);
      const swing = Math.sin(a) * walk, late = Math.sin(a - 0.5) * walk, bob = Math.cos(d.step * 2) * walk;
      const breath = Math.sin(d.clock * 1.7 + i * 0.6) * 0.005, idle = (1 - d.walk) * Math.sin(d.clock * 0.6 + i * 2.1) * 0.006;
      const sit = d.seated * (1 - p);
      const now: Hold = [
        mix(mix(mix(mix(d.tall ? 0.23 : 0.37, d.tall ? 0.2 : 0.31, run), 0.18, hold), d.throws ? 0.1 : 0.14, p) - Math.max(0, swing) * mix(0.02, 0.06, run) + back * 0.05, d.tall ? 0.27 : 0.63, sit),
        mix(mix(mix(d.tall ? -0.47 : -0.325, d.tall ? -0.42 : -0.28, hold) + run * 0.035, d.throws ? -0.12 - 0.12 * step(0.12, 0.4, t) : -0.15, p) + swing * mix(0.028, 0.07, run) - bob * mix(0.008, 0.016, run) - back * 0.05 - after * 0.02, d.tall ? -0.6 : -0.43, sit) - 0.12 * Math.sin(Math.PI * d.seated),
        mix(mix(d.tall ? -0.8 : -0.6, d.tall ? -0.74 : -0.52, hold), d.tall ? -0.97 : -0.75, p) - swing * mix(0.06, 0.13, run) + back * 0.12 + after * 0.03,
        // Forearms come up from below and a little from outside, thumbs in. The wrist follows after.
        -mix(mix(0.14 + Math.max(0, late) * mix(0.05, 0.2, run), 0.12, p), 0.2, hold) - 0.12 * sit,
        mix(0.42 + late * mix(0.1, 0.22, run) + run * 0.12 + heave * 1.5, 0.2, p) - 0.1 * sit,
        mix(mix(0.34 + late * 0.12, 0.08, p), 1.3, hold), 1, mix(0.5, 0.1, p),
      ];
      const add: Blend = (k, to) => { if (k > 0) for (let n = 0; n < 8; n++) now[n] = mix(now[n], to[n], k); };
      // A tall screen has room above and below, none beside.
      const near: Blend = (k, to) => add(k, d.tall ? [to[0] * 0.56, to[1] * 1.15 - 0.14, to[2] * 1.2, ...to.slice(3)] as unknown as Hold : to);
      if (this.act && this.t > 0) DEEDS[this.act]!(near, this.t, !!i, this.glad, this.sorry);
      if (this.floored) {
        // Up go the arms. Then they lie there, and at the end they push the floor away.
        const f = this.floored, flail = Math.sin(d.clock * 6 + i * 2) * 0.05;
        near(1, [0.62, -0.42, -0.6, 0.4, 0.5, 0.4, 1, 0.4]);
        near(swell(f, 0, 0.1, 0.36, 0.7), [0.5, 0.16 + flail, -0.6, 0.35, 1.7, 0.6, -0.3, 1]);
        near(swell(d.down, 0, 0.12, 0.6, 0.85), [0.36, -0.4, -0.5, 0.05, 0.12, 0.2, 1, 0]);
      }
      if (this.fresh) for (let n = 0; n < 8; n++) this.gap[i][n] -= now[n];
      const fade = Math.exp(-16 * dt);
      for (let n = 0; n < 8; n++) now[n] += this.gap[i][n] *= fade;
      this.last[i] = now;
      group.position.set(side * now[0] + this.lag.x + idle, now[1] + breath + this.lag.y + heave, now[2]);
      Z.set(side * now[3], now[4], -1).normalize();
      Y.set(side * now[5], now[6], now[7]);
      X.crossVectors(Y, Z).normalize();
      Y.crossVectors(Z, X);
      group.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    });
    this.fresh = false;
  }
}
