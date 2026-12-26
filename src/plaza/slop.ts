/**
 * Slop, the star in a party hat who shows people round the plaza: floats beside you, says a few words in a bubble, and
 * is glad when somebody comes. Belongs to no game. The numbers of its walk are in the plaza's own metres (layout.ts).
 */
import * as THREE from 'three';
import { chirpOf } from './chirps';

const { sin, cos, hypot, atan2, min, max, exp, PI } = Math;
/** The star of the icon (favicon.svg): straight sides, all corners as round as `round`. */
const CORNERS = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.531 : 0.782, a = (i * PI) / 5; return [sin(a) * r, cos(a) * r]; });
/** How far the outline is from the middle at this turn, 0 at the top. */
export function outline(turn: number, round = 0.218): number {
  const [dx, dy] = [sin(turn), cos(turn)];
  // From outside inwards until the rounded side is there.
  let r = 1.4;
  for (let n = 0; n < 40; n++) {
    let near = 9;
    for (let i = 0; i < 10; i++) {
      const [ax, ay] = CORNERS[i], [bx, by] = CORNERS[(i + 1) % 10], [ex, ey, px, py] = [bx - ax, by - ay, dx * r - ax, dy * r - ay];
      const k = max(0, min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
      near = min(near, hypot(px - ex * k, py - ey * k));
    }
    if (near - round < 1e-4) break;
    r -= near - round;
  }
  return r;
}
const THICK = 0.5;
/** Round all over, like a balloon. */
const bulge = (r: number) => THICK * (1 - min(1, r) ** 2.3) ** 0.55;
/** How far the front stands out at this spot. */
const front = (x: number, y: number) => bulge(hypot(x, y) / outline(atan2(x, y)));
const SIZE = 0.42;
/** Seconds for a letter, for a comma and a stop, and how long the words stay when all are there. */
const [LETTER, PAUSE, STAY] = [0.06, 0.2, 2.4];

const paint = (color: string, roughness = 0.4, glow = 0) => new THREE.MeshStandardMaterial({ color, roughness, emissive: color, emissiveIntensity: glow });
const ball = (w = 28, h = 20) => new THREE.SphereGeometry(1, w, h);

function body(): THREE.BufferGeometry {
  const [ROUND, DEEP] = [160, 18], at: number[] = [], index: number[] = [];
  const rim = Array.from({ length: ROUND }, (_, i) => outline((i / ROUND) * PI * 2));
  for (const side of [1, -1]) {
    const first = at.length / 3;
    at.push(0, 0, side * THICK);
    for (let j = 1; j <= DEEP; j++) for (let i = 0; i < ROUND; i++) {
      // Closer together towards the rim, where it bends.
      const k = sin((j / DEEP) * (PI / 2)), a = (i / ROUND) * PI * 2;
      at.push(sin(a) * rim[i] * k, cos(a) * rim[i] * k, side * bulge(k));
      const [here, next] = [first + 1 + (j - 1) * ROUND + i, first + 1 + (j - 1) * ROUND + ((i + 1) % ROUND)];
      const tri = (p: number, q: number, r: number) => (side > 0 ? index.push(p, r, q) : index.push(p, q, r));
      if (j === 1) tri(first, here, next);
      else { tri(here - ROUND, here, next); tri(here - ROUND, next, next - ROUND); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Once round and round again, a cartwheel, a leap, a lap round you, and a look right into the picture. */
type Trick = 'spin' | 'wheel' | 'leap' | 'lap' | 'peek';
const TRICKS: Record<Trick, number> = { spin: 1.1, wheel: 1.0, leap: 0.9, lap: 2.6, peek: 2.2 };
const smooth = (t: number) => t * t * (3 - 2 * t);

export interface Around {
  x: number; z: number;
  /** Which way the picture looks, and whether it is the first screen or upright like a phone. */
  yaw: number; title: boolean; tall: boolean;
  camera: THREE.PerspectiveCamera;
}

export class Slop {
  readonly root = new THREE.Group();
  /** Squashed and stretched, apart from where it is and looks. */
  private skin = new THREE.Group();
  private eyes: THREE.Mesh[] = [];
  private dust: { mesh: THREE.Mesh; left: number; v: THREE.Vector3 }[] = [];
  private at = new THREE.Vector3(NaN, 0, 0);
  private v = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private squash = 0;
  private squashing = 0;
  /** Where the eyes are on its face, where they are going, and until when they stay. */
  private gaze = new THREE.Vector2();
  private glance = new THREE.Vector2();
  private stare = 1;
  /** What it is up to, and how far it is, from 0 to 1. */
  private trick?: { kind: Trick; done: number };
  private bored = 3;
  private blink = 2;
  private side = 1;
  private roam = 6;
  private sown = 0;
  private bubble = Object.assign(document.createElement('div'), { id: 'slop' });
  private words = document.createElement('span');
  private rest = document.createElement('span');
  private lines: string[] = [];
  private text = '';
  private shown = 0;
  private wait = 0;
  /** A letter that is heard. */
  voice?: (name: string, take: number, rate: number) => void;

  constructor() {
    // A little light of its own keeps the yellow yellow where the sun does not reach.
    const gold = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.8, 0.43, 0.005), emissive: new THREE.Color(0.17, 0.09, 0), roughness: 0.3 }), ink = new THREE.MeshStandardMaterial({ color: '#0d0807', roughness: 0.2 }), white = paint('#ffffff', 0.4, 0.25), red = paint('#e8453c', 0.45, 0.1);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, at: [number, number, number], size: [number, number, number] = [1, 1, 1], to: THREE.Object3D = this.skin) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(...at);
      mesh.scale.set(...size);
      mesh.castShadow = to === this.skin;
      to.add(mesh);
      return mesh;
    };
    add(body(), gold, [0, 0, 0]);
    for (let i = 0; i < 2; i++) this.eyes.push(add(new THREE.CapsuleGeometry(0.066, 0.17, 8, 20), ink, [0, 0, 0]));
    // The hat sits on the topmost point, a little to one side.
    const hat = new THREE.Group();
    hat.position.set(0.05, 0.88, 0);
    hat.rotation.z = -0.2;
    this.skin.add(hat);
    add(new THREE.ConeGeometry(0.235, 0.5, 32), red, [0, 0.25, 0], undefined, hat).castShadow = true;
    for (const [y, r] of [[0.015, 0.232], [0.2, 0.146], [0.345, 0.077]]) add(new THREE.TorusGeometry(r, 0.026, 10, 32).rotateX(PI / 2), white, [0, y, 0], undefined, hat);
    add(ball(), white, [0, 0.52, 0], [0.085, 0.085, 0.085], hat);
    this.root.add(this.skin);
    this.skin.scale.setScalar(SIZE);
    const speck = new THREE.OctahedronGeometry(0.045, 0);
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(speck, i % 3 ? gold : white);
      mesh.visible = false;
      this.dust.push({ mesh, left: 0, v: new THREE.Vector3() });
    }
    this.bubble.hidden = true;
    this.bubble.ariaLive = 'polite';
    this.rest.ariaHidden = 'true';
    this.bubble.append(this.words, this.rest);
    document.body.append(this.bubble);
  }
  /** What stays behind in the air has no part in where it goes. */
  get loose(): THREE.Object3D[] { return this.dust.map((d) => d.mesh); }

  /** One line after the other. `now`: what it was saying does not matter any more. */
  say(line: string, now = false): void {
    if (now) [this.lines, this.text] = [[], ''];
    if (line !== this.text && !this.lines.includes(line)) this.lines.push(line);
  }
  hush(): void {
    [this.lines, this.text, this.bubble.hidden] = [[], '', true];
  }
  get talking(): boolean { return this.shown < this.text.length; }
  /** A leap for joy, once round. */
  cheer(): void {
    this.trick = { kind: 'spin', done: 0 };
    this.v.y += 2.4;
    this.squashing = -7;
  }
  /** Where it is in the picture, from 0 to 1 and downwards, for a finger that wants to touch it. */
  seen(camera: THREE.Camera, over = 0): THREE.Vector3 {
    const p = this.root.position.clone().setY(this.root.position.y + over).project(camera);
    return p.set(p.x / 2 + 0.5, 0.5 - p.y / 2, p.z);
  }

  private read(dt: number): void {
    if (!this.text) {
      const next = this.lines.shift();
      if (!next) return;
      [this.text, this.shown, this.wait] = [next, 0, 0.12];
      this.squashing = 5;
    }
    this.wait -= dt;
    while (this.wait <= 0 && this.shown < this.text.length) {
      const c = this.text[this.shown++], chirp = chirpOf(c);
      // It goes up at the end of a question, and wanders otherwise.
      const asked = this.text.endsWith('?') && this.shown > this.text.length * 0.7;
      if (chirp) this.voice?.(chirp.name, chirp.take, (asked ? 1.18 : 1) * (0.88 + Math.random() * 0.26));
      // It has no mouth: every letter is a little hop.
      if (chirp) this.squashing -= 0.9;
      this.wait += /[.!?,]/.test(c) ? PAUSE : LETTER;
      if (this.shown === this.text.length) this.wait = STAY;
    }
    if (this.wait <= 0 && this.shown >= this.text.length) {
      this.text = '';
      this.bubble.hidden = true;
      return;
    }
    this.words.textContent = this.text.slice(0, this.shown);
    // The bubble is as large as all of it from the start.
    this.rest.textContent = this.text.slice(this.shown);
    this.bubble.hidden = false;
  }

  /** Now and then it does something nobody asked for. */
  private play(dt: number): void {
    if (this.trick) {
      this.trick.done += dt / TRICKS[this.trick.kind];
      if (this.trick.done < 1) return;
      this.trick = undefined;
      this.squashing += 4;
    }
    this.bored -= dt;
    if (this.bored > 0 || this.text) return;
    this.bored = 2.5 + Math.random() * 5;
    const all = Object.keys(TRICKS) as Trick[];
    this.trick = { kind: all[Math.floor(Math.random() * all.length)], done: 0 };
    this.squashing -= 3;
  }
  /** The eyes slide about on its face: a quick glance, and then they stay a while. While it talks they are on you. */
  private see(dt: number): void {
    const { gaze, glance } = this;
    this.stare -= dt;
    if (this.stare < 0) {
      this.stare = 0.5 + Math.random() * 1.9;
      const wide = this.text || Math.random() < 0.35 ? 0.05 : 0.2;
      glance.set((Math.random() * 2 - 1) * wide, (Math.random() * 1.7 - 0.7) * wide * 0.7);
    }
    gaze.lerp(glance, 1 - exp(-15 * dt));
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = Math.random() < 0.2 ? 0.12 : 1.4 + Math.random() * 3;
    this.eyes.forEach((e, i) => {
      const x = gaze.x + (i ? 0.155 : -0.155), y = gaze.y + 0.05, z = front(x, y), d = 0.03;
      e.position.set(x, y, z - 0.012);
      // They lie flat on it, however it bends there.
      e.rotation.set(atan2(front(x, y + d) - front(x, y - d), 2 * d), -atan2(front(x + d, y) - front(x - d, y), 2 * d), 0);
      e.scale.set(1, this.blink < 0 ? 0.12 : 1, 0.42);
    });
  }

  /** `out` puts a spot of the plaza into the world. */
  update(dt: number, time: number, me: Around, out: (x: number, y: number, z: number, into: THREE.Vector3) => THREE.Vector3): void {
    this.read(dt);
    this.roam -= dt;
    if (this.roam < 0) {
      this.roam = 7 + Math.random() * 7;
      if (!this.text) this.side = -this.side;
    }
    const { root, skin, at, v, goal } = this;
    if (me.title) me.tall ? goal.set(me.x - 0.72, 1.98, me.z + 0.3) : goal.set(me.x + 1.0, 1.55, me.z + 0.45);
    else {
      const ahead = me.tall ? 1.1 : 0.9, aside = (me.tall ? 0.75 : 1.25) * this.side;
      goal.set(me.x + sin(me.yaw) * ahead - cos(me.yaw) * aside, 1.95, me.z + cos(me.yaw) * ahead + sin(me.yaw) * aside);
    }
    this.play(dt);
    const { trick } = this, on = trick ? smooth(trick.done) : 0, there = trick ? sin(trick.done * PI) : 0;
    if (trick?.kind === 'lap') {
      // Begins and ends where it was.
      const from = atan2(goal.x - me.x, goal.z - me.z), far = hypot(goal.x - me.x, goal.z - me.z), a = from + on * PI * 2;
      goal.set(me.x + sin(a) * far, goal.y + there * 0.25, me.z + cos(a) * far);
    } else if (trick?.kind === 'leap') goal.y += there * 0.75;
    goal.y += sin(time * 1.9) * 0.09;
    goal.x += sin(time * 0.9) * 0.07;
    if (!(goal.distanceTo(at) < 9)) {
      at.copy(goal).y += 2.5;
      v.set(0, 0, 0);
    }
    // A soft spring, so it hurries after you and overshoots a little.
    for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = min(left, 1 / 120);
      v.addScaledVector(goal.clone().sub(at), 26 * h).multiplyScalar(exp(-6.2 * h));
      at.addScaledVector(v, h);
      this.squashing += (-this.squash * 210 - this.squashing * 9) * h;
      this.squash += this.squashing * h;
    }
    out(at.x, at.y, at.z, root.position);
    if (trick?.kind === 'peek') root.position.lerp(me.camera.position, there ** 0.6 * 0.42);
    const pace = v.length(), long = max(-0.3, min(0.3, -this.squash)) + min(0.14, pace * 0.03) + (this.text && this.talking ? sin(time * 21) * 0.03 : sin(time * 3.8) * 0.018);
    skin.scale.set(SIZE * (1 - long * 0.6), SIZE * (1 + long), SIZE * (1 - long * 0.5));
    // It looks at whoever looks at the picture, leans into where it goes, and nods as it talks.
    const eye = me.camera.position, turn = atan2(eye.x - root.position.x, eye.z - root.position.z);
    const right = v.x * cos(turn) - v.z * sin(turn);
    const yaw = trick?.kind === 'spin' ? on * PI * 4 : trick?.kind === 'lap' ? on * PI * 2 : 0;
    const roll = trick?.kind === 'wheel' ? -on * PI * 2 : trick?.kind === 'peek' ? there * 0.4 : 0;
    root.rotation.set(this.text && this.talking ? sin(time * 9) * 0.07 : this.gaze.y * -0.6, turn + yaw + this.gaze.x * 1.5 + max(-0.5, min(0.5, right * 0.2)), roll + max(-0.45, min(0.45, -right * 0.16)) + sin(time * 1.3) * 0.1, 'YXZ');
    this.see(dt);
    // Stars fall off it when it is quick.
    this.sown -= dt * min(3, pace);
    for (const d of this.dust) {
      if (d.left <= 0 && this.sown <= 0 && pace > 1.1) {
        this.sown = 0.22;
        d.left = 0.8;
        d.mesh.position.copy(root.position).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.6, Math.random() - 0.5).multiplyScalar(0.4));
        d.v.set(Math.random() - 0.5, 0.2, Math.random() - 0.5).multiplyScalar(0.6);
      }
      d.left -= dt;
      d.mesh.visible = d.left > 0;
      if (d.left <= 0) continue;
      d.v.y -= dt * 0.9;
      d.mesh.position.addScaledVector(d.v, dt);
      d.mesh.rotation.y += dt * 6;
      d.mesh.scale.setScalar(min(1, d.left * 2));
    }
  }
  /** After the camera: the bubble goes over it and stays in the picture. */
  place(camera: THREE.Camera, width: number, height: number): void {
    if (this.bubble.hidden) return;
    const p = this.seen(camera, 1.48 * SIZE), b = this.bubble, half = b.offsetWidth / 2 + 10;
    const x = max(half, min(width - half, p.x * width)), y = max(b.offsetHeight + 24, min(height - 90, p.y * height));
    b.style.translate = `calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 100% - 14px)`;
    b.style.setProperty('--tip', `${max(22, min(half * 2 - 42, p.x * width - x + half - 10)).toFixed(0)}px`);
    b.style.opacity = p.z > 1 ? '0' : '1';
  }
}
