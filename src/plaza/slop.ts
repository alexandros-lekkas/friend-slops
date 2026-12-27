/** Slop's life on the plaza. The model and the still poses live in mascot.ts. */
import * as THREE from 'three';
import { chirpOf } from './chirps';
import { PHONE } from '../render/quality';
import { gatePoint, GATES, onPad, RADIUS, type Walker } from './layout';
import { Eyes, type Expression } from './eyes';
import { makeSlop } from './mascot';
import { DANCE_BEAT } from '../render/emotes';
import { Emote } from '../sim/emotes';

export { outline } from './mascot';

const { sin, cos, hypot, atan2, min, max, exp, PI } = Math;
const clamp = THREE.MathUtils.clamp;
const ease = (rate: number, dt: number) => 1 - exp(-rate * dt);
const SIZE = 0.42;
const [LETTER, PAUSE, STAY] = [0.062, 0.19, 2.1];

const TRICKS = { spin: 1.26, wheel: 1.28, wave: 1.6, leap: 1.08, bow: 1.15, wiggle: 1.38, doze: 4.8, peek: 1.9, shy: 2.6, startle: 0.85 };
type Trick = keyof typeof TRICKS;
const PLAY: Trick[] = ['spin', 'wheel', 'wave', 'leap', 'bow', 'wiggle', 'peek'];

const enum Notice { Away, Arrived, Gate, Speaking, Emote, Jump }
interface Friend extends Walker { room: number; peer: string; actor: { p: { emote: number }; person?: { motion: { acting: { readonly danceBeat: number } } } } }
export interface Around {
  x: number; z: number; yaw: number; title: boolean; tall: boolean;
  camera: THREE.PerspectiveCamera;
  mine?: Friend; host?: Friend; people: readonly Friend[];
  /** Somebody chooses among the patches tied to it: it stays where it is. */
  calm?: boolean;
  /** Pointed at: it comes a little closer. */
  hot?: boolean;
  /** It shows the way to here. */
  lead?: { x: number; z: number };
}
type Out = (x: number, y: number, z: number, into: THREE.Vector3) => THREE.Vector3;

export class Slop {
  private doll = makeSlop(true);
  readonly root = this.doll.root;
  private at = new THREE.Vector3(NaN, 0, 0);
  private v = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private delta = new THREE.Vector3();
  private squash = 0;
  private squashing = 0;
  private eyes = new Eyes();
  private pointer = new THREE.Vector2();
  private pointed = 0;
  private glance = new THREE.Vector2();
  private lag = 0;
  private stare = 1;
  private blink = 1.6;
  private trick?: { kind: Trick; done: number };
  private celebrating = 0;
  private last?: Trick;
  private bored = 3;
  private side = 1;
  private roam = 8;
  private still = 0;
  private focus?: Friend;
  private noticed = new Map<string, Notice>();
  private tilted = 0;
  private wobble = 0;
  private crossing = 1;
  private calm = false;
  private lift = 0;
  private kept?: THREE.Vector3;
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
    this.bubble.hidden = true;
    this.bubble.ariaLive = 'polite';
    this.rest.ariaHidden = 'true';
    this.bubble.append(this.words, this.rest);
    document.body.append(this.bubble);
    globalThis.addEventListener?.('pointermove', e => {
      if (document.body.dataset.plaza !== 'home') return;
      this.pointer.set(e.clientX / innerWidth, e.clientY / innerHeight);
      this.pointed = 1.8;
    });
  }
  /** One line after the other. `now`: what it was saying does not matter any more. */
  say(line: string, now = false): void {
    if (now) [this.lines, this.text] = [[], ''];
    if (line !== this.text && !this.lines.includes(line)) this.lines.push(line);
  }
  hush(): void {
    [this.lines, this.text, this.bubble.hidden] = [[], '', true];
  }
  get talking(): boolean { return this.shown < this.text.length; }
  /** Where it is in the picture, from 0 to 1 and downwards, for a finger that wants to touch it. */
  seen(camera: THREE.Camera, over = 0): THREE.Vector3 {
    if (!this.root.visible) return new THREE.Vector3(-1, -1, 2);
    const p = this.root.position.clone().setY(this.root.position.y + over).project(camera);
    return p.set(p.x / 2 + 0.5, 0.5 - p.y / 2, p.z);
  }

  private read(dt: number): void {
    const before = this.text ? this.shown : -1;
    if (!this.text) {
      const next = this.lines.shift();
      if (!next) return;
      [this.text, this.shown, this.wait] = [next, 0, 0.12];
      this.squashing = 3;
    }
    this.wait -= dt;
    while (this.wait <= 0 && this.shown < this.text.length) {
      const c = this.text[this.shown++], chirp = chirpOf(c);
      // It goes up at the end of a question, and wanders otherwise.
      const asked = this.text.endsWith('?') && this.shown > this.text.length * 0.7;
      if (chirp) this.voice?.(chirp.name, chirp.take, (asked ? 1.18 : 1) * (0.94 + 0.08 * sin(this.shown * 1.6)));
      // It has no mouth: every letter is a little hop.
      if (chirp) this.squashing -= 0.65;
      this.wait += /[.!?,]/.test(c) ? PAUSE : LETTER;
      if (this.shown === this.text.length) this.wait = STAY;
    }
    if (this.wait <= 0 && this.shown >= this.text.length) {
      this.text = '';
      this.bubble.hidden = true;
      return;
    }
    if (this.shown === before) return;
    this.words.textContent = this.text.slice(0, this.shown);
    // The bubble is as large as all of it from the start.
    this.rest.textContent = this.text.slice(this.shown);
    this.bubble.hidden = false;
  }

  private start(kind: Trick): void {
    this.last = kind;
    this.trick = { kind, done: 0 };
    this.bored = 3 + Math.random() * 4;
  }
  cheer(friend?: Friend): void {
    if (friend) { this.focus = friend; this.stare = 2.2; }
    this.celebrating = TRICKS.spin;
    this.start('spin');
  }
  /** Pressed: it laughs, and leaves the place over its head to what is tied to it. */
  giggle(): void {
    this.hush();
    this.start('wiggle');
    this.squashing -= 1.6;
    [...'heehee'].forEach((c, i) => {
      const { name, take } = chirpOf(c)!;
      setTimeout(() => this.voice?.(name, take, 1.16 + 0.07 * (i % 3)), i * 74);
    });
  }

  /** Notice the start of an action, even for a guest whose jump comes over the wire without a vertical speed. */
  private watch(dt: number, me: Around): void {
    if (me.title) {
      this.focus = undefined;
      this.still = 0;
      if (this.trick?.kind === 'doze') this.trick = undefined;
      return;
    }
    const signs = document.getElementById('members')?.children;
    let interest = Notice.Away;
    let speaker: Friend | undefined;
    me.people.forEach((b, i) => {
      const was = this.noticed.get(b.peer);
      if (!b.room && signs?.[i]?.classList.contains('speaks')) speaker ??= b;
      const event = b.room ? Notice.Away : !b.grounded ? Notice.Jump : b.actor.p.emote ? Notice.Emote
        : signs?.[i]?.classList.contains('speaks') ? Notice.Speaking : GATES.some(g => onPad(g, b.x, b.z)) ? Notice.Gate : Notice.Arrived;
      this.noticed.set(b.peer, event);
      if (!this.celebrating && !b.room && b.speed > 0.2 && this.stare < .2) {
        this.focus = b;
        this.stare = .85;
      }
      if (!event || event === was || event <= interest || (event === Notice.Arrived && (was || b === me.mine))) return;
      interest = event;
      if (this.celebrating) return;
      this.focus = b;
      this.stare = 1.35;
      if (event === Notice.Jump) this.start('startle');
      else if (event === Notice.Emote) this.start('wiggle');
      else if (event === Notice.Gate) this.start('peek');
      else if (event === Notice.Arrived) this.start(b === me.host ? 'wave' : 'shy');
    });
    // Listening lasts as long as the voice, even while that person moves or emotes.
    const dancer = me.people.find(b => !b.room && b.actor.p.emote === Emote.dance);
    if (!this.celebrating && (speaker || dancer)) { this.focus = speaker ?? dancer; this.stare = 0.4; }
    for (const peer of this.noticed.keys()) if (!me.people.some(b => b.peer === peer)) this.noticed.delete(peer);
    const moving = me.people.some(b => !b.room && (!b.grounded || b.speed > 0.2 || !!b.actor.p.emote)) || !!speaker;
    if (moving || interest || this.text) {
      this.still = 0;
      if (this.trick?.kind === 'doze') this.trick = undefined;
    } else if (!this.celebrating && (this.still += dt) > 18) {
      this.start('doze');
      this.still = 0;
    }
  }

  private play(dt: number): void {
    this.celebrating = max(0, this.celebrating - dt);
    if (this.trick) {
      this.trick.done += dt / TRICKS[this.trick.kind];
      if (this.trick.done < 1) return;
      this.trick = undefined;
    }
    if ((this.bored -= dt) > 0 || this.text || this.calm) return;
    const choices = PLAY.filter(kind => kind !== this.last);
    this.start(choices[Math.floor(Math.random() * choices.length)]);
  }

  /** Eyes catch the movement before the whole star follows. */
  private look(dt: number, turn: number, me: Around, mood: Expression) {
    const { focus, at, glance } = this;
    if (focus && !this.noticed.has(focus.peer)) this.stare = 0;
    if (!this.celebrating && this.trick && this.trick.done < .145 && (this.trick.kind === 'spin' || this.trick.kind === 'wheel')) {
      glance.set(.15, .06);
      this.stare = .17;
    } else if (me.title && (this.pointed -= dt) > 0) {
      const here = this.seen(me.camera);
      glance.set(clamp((this.pointer.x - here.x) * .55, -.17, .17), clamp((here.y - this.pointer.y) * .38, -.13, .13));
      this.stare = .15;
    } else if ((this.stare -= dt) <= 0) {
      this.focus = undefined;
      this.stare = 0.65 + Math.random() * 1.7;
      const span = this.text ? 0.035 : 0.15;
      glance.set((Math.random() * 2 - 1) * span, (Math.random() - 0.45) * span);
    } else if (focus && !focus.room) {
      const gate = this.noticed.get(focus.peer) === Notice.Gate && GATES.find(g => onPad(g, focus.x, focus.z));
      const [x, z] = gate ? gatePoint(gate, RADIUS) : [focus.x, focus.z];
      const dx = x - at.x, dz = z - at.z;
      const angle = atan2(dx, dz) - turn;
      glance.set(clamp(atan2(sin(angle), cos(angle)), -1, 1) * 0.17, clamp(((gate ? 3 : focus.y + 1.6) - at.y) / max(1, hypot(dx, dz)), -1, 1) * 0.14);
    }

    if ((this.blink -= dt) < -0.15) this.blink = Math.random() < 0.15 ? 0.14 : 1.7 + Math.random() * 3;
    const blink = this.blink > 0 ? 0 : sin(-this.blink * PI / 0.15) ** 2;
    return this.eyes.follow(dt, glance, mood, blink);
  }

  update(dt: number, time: number, me: Around, out: Out): void {
    this.calm = !!me.calm;
    this.read(dt);
    this.watch(dt, me);
    this.play(dt);
    const { root, at, v, goal, trick } = this;
    const kind = trick?.kind, t = trick?.done ?? 0, pulse = sin(PI * t) ** 2;
    const dancer = !me.calm && this.focus?.actor.p.emote === Emote.dance && !this.focus.room ? this.focus : undefined;
    const dance = dancer ? (dancer.actor.person?.motion.acting.danceBeat ?? time) * PI * 2 / DANCE_BEAT : 0;
    const rest = kind === 'doze' ? min(1, 5 * pulse) : 0;
    const fly = kind === 'spin' || kind === 'wheel' || kind === 'leap';
    const flight = clamp((t - 0.15) / 0.56, 0, 1);
    const rise = fly ? 4 * flight * (1 - flight) : 0;
    const twist = flight * flight * (3 - 2 * flight) * PI * 2;
    if ((this.roam -= dt) < 0 && !this.text && !trick && !me.title && !me.calm && !me.lead) {
      this.roam = 8 + Math.random() * 8;
      this.side *= -1;
      this.crossing = 0;
    }
    if (me.title) me.tall ? goal.set(me.x - 0.74, 1.9, me.z + 0.13) : goal.set(me.x + 0.93, 1.48, me.z + 0.16);
    else {
      this.crossing = min(1, this.crossing + dt / 1.05);
      const arc = sin(PI * this.crossing);
      const ahead = 0.85 + arc * 0.36, aside = -(me.tall ? 0.99 : me.people.length > 2 ? 2.03 : 1.26) * this.side * cos(PI * this.crossing);
      goal.set(me.x + sin(me.yaw) * ahead - cos(me.yaw) * aside, 2.02 + arc * 0.62, me.z + cos(me.yaw) * ahead + sin(me.yaw) * aside);
    }
    if (kind === 'shy' && me.host && !me.calm && !me.lead) {
      // Peep beside the host rather than covering their face or the menu.
      const dx = me.camera.position.x - me.x, dz = me.camera.position.z - me.z, d = hypot(dx, dz) || 1;
      const shy = sin(PI * t) ** 2;
      this.delta.set(me.x - dx / d * 0.65 + dz / d * 0.8 * this.side, 1.95, me.z - dz / d * 0.65 - dx / d * 0.8 * this.side);
      goal.lerp(this.delta, shy);
    }
    if (me.lead) {
      const dx = me.lead.x - me.x, dz = me.lead.z - me.z, far = hypot(dx, dz) || 1, on = min(far, 3.1);
      // Beside the straight line, so that one sees where one goes.
      goal.set(me.x + (dx * on - dz * 0.75) / far, 2.1, me.z + (dz * on + dx * 0.75) / far);
    }
    if (me.calm) goal.copy(this.kept ??= at.clone());
    else this.kept = undefined;
    goal.y += sin(time * 2.1) * 0.085;
    goal.x += sin(time * 1.3) * 0.06;
    goal.lerp(this.delta.set(me.x, 1.91 + 0.012 * sin(time * 3.8), me.z), rest);
    if (!(goal.distanceToSquared(at) < 25)) {
      at.copy(goal);
      v.set(0, 0, 0);
    }
    // A soft spring with a short step, so the landing feels the same on a slow phone.
    for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = min(left, 1 / 120);
      v.addScaledVector(this.delta.subVectors(goal, at), 60 * h).multiplyScalar(exp(-10 * h));
      at.addScaledVector(v, h);
      this.squashing += (-this.squash * 240 - this.squashing * 12) * h;
      this.squash += this.squashing * h;
    }
    const push = fly ? sin(PI * min(1, t / 0.15)) + min(1, 1.35 * sin(PI * clamp((t - 0.69) / 0.15, 0, 1))) : 0;
    const bounce = fly ? sin(PI * clamp((t - 0.84) / 0.16, 0, 1)) : 0;
    const hop = (me.title ? 0.25 : kind === 'leap' ? 0.9 : 0.56) * rise - 0.125 * push + 0.065 * bounce;
    out(at.x, at.y + hop, at.z, root.position);
    this.frame(me, out, rest);
    const eye = me.camera.position, turn = atan2(eye.x - root.position.x, eye.z - root.position.z);
    const right = v.x * cos(turn) - v.z * sin(turn);
    const mood = kind === 'startle' ? 'surprised' : kind === 'shy' ? 'puzzled' : kind === 'doze' ? 'sleepy' : kind === 'peek' ? 'puzzled' : kind === 'wiggle' || kind === 'wave' ? 'happy'
      : kind === 'bow' ? 'narrow' : fly && rise > .2 ? 'surprised' : this.talking ? 'wide' : 'plain';
    const eyes = this.look(dt, turn, me, mood);
    const wave = kind === 'wave' ? pulse * (0.76 - 0.24 * cos(t * PI * 8)) : 0;
    const wobble = kind === 'wiggle' ? pulse * sin(PI * t * 6) : 0;
    const roll = (dancer ? sin(dance) * 0.22 : 0) + clamp(-right * 0.09, -0.32, 0.32) + sin(time * 1.65) * 0.075 + wobble * 0.38 + wave * 0.14 + rest * 0.21;
    const tilt = this.tilted - roll;
    this.tilted += (roll - this.tilted) * ease(9, dt);
    // The hat catches up a beat after the points do.
    this.wobble += ((push - bounce) * 0.25 - this.wobble) * ease(12, dt);
    this.lag += ((tilt + this.wobble) * 0.62 - this.lag) * ease(6.5, dt);
    this.doll.detail(PHONE || me.tall || root.position.distanceToSquared(eye) > 56);
    this.doll.pose({
      ...eyes, wave, lag: this.lag,
      stretch: clamp(-this.squash + (dancer ? 0.055 * cos(dance) : 0) + (kind === 'startle' ? -0.19 * pulse : 0) + rise * (0.06 + 0.13 * cos(PI * flight) ** 2) + 0.062 * bounce - 0.26 * push - rest * 0.11 + 0.022 * sin(time * 3.8), -0.27, 0.23),
      yaw: turn + this.eyes.turn.x * 4.4 + (kind === 'spin' ? twist : 0),
      pitch: -this.eyes.turn.y * 2.8 - rise * 0.2 + (kind === 'bow' ? pulse * 0.72 : 0) + (this.talking ? sin(time * 10) * 0.065 : 0),
      roll: roll + (kind === 'wheel' ? -twist : kind === 'peek' ? pulse * 0.46 : kind === 'shy' ? pulse * -0.28 : kind === 'startle' ? pulse * 0.18 : 0),
      tilt: clamp(tilt * 0.85 + this.wobble, -0.18, 0.18),
    });
  }

  /** Camera cuts and walls can put the spring between the lens and the player. Keep it beyond arm's reach. */
  private frame(me: Around, out: Out, rest: number): void {
    const { camera, mine, title, tall } = me, { position, scale } = this.root;
    position.applyMatrix4(camera.matrixWorldInverse);
    const local = !me.host || me.host === mine;
    const depth = local ? max(3.6, -position.z) : -position.z;
    this.root.visible = depth > 1.8;
    if (!this.root.visible) return;
    position.z = -depth;
    const half = depth / camera.projectionMatrix.elements[5], wide = half * camera.aspect;
    const size = min(SIZE, wide * (title ? 0.32 : 0.24), half * 0.23);
    this.lift += ((me.hot ? 1 : 0) - this.lift) * 0.2;
    scale.setScalar(size * (1 + 0.09 * this.lift));
    const edge = wide - size * 1.26;
    if (local) {
      position.x = clamp(position.x, -edge, edge);
      position.y = clamp(position.y, -half * 0.4, half - size * 1.85);
    }
    if (mine) {
      const head = out(mine.x, mine.y + 1.8, mine.z, this.delta).applyMatrix4(camera.matrixWorldInverse);
      const ratio = depth / max(0.55, -head.z);
      const gap = Math.abs(position.x - head.x * ratio);
      const clear = size * 1.1 + 0.4 * ratio;
      if (gap < clear && !title) {
        const top = head.y * ratio + size * (1.14 - rest * 0.91);
        position.y = max(position.y, top - clear + Math.sqrt(clear ** 2 - gap ** 2));
      }
    }
    if (title && tall) position.y = min(position.y, half * 0.44);
    position.applyMatrix4(camera.matrixWorld);
  }
  /** After the camera: the bubble goes over it and stays in the picture. */
  place(camera: THREE.Camera, width: number, height: number): void {
    if (this.bubble.hidden) return;
    const p = this.seen(camera, 1.56 * this.root.scale.y), b = this.bubble, half = b.offsetWidth / 2 + 10;
    if (p.z > 1 || p.x < 0 || p.x > 1 || p.y > 1 || p.y * height < b.offsetHeight + 20) return void (b.style.opacity = '0');
    const x = max(half, min(width - half, p.x * width)), y = max(b.offsetHeight + 24, min(height - 90, p.y * height));
    // A clipped bubble over a menu looks like a button. Leave the controls and the player's face clear.
    for (const id of ['gear', 'logo', 'room', 'self', 'settings', 'manual', 'open', 'tiles']) {
      const el = document.getElementById(id);
      if (!el || el.hidden) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width && rect.left < x + half && rect.right > x - half && rect.top < y && rect.bottom > y - b.offsetHeight - 22) return void (b.style.opacity = '0');
    }
    b.style.translate = `calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 100% - 14px)`;
    b.style.setProperty('--tip', `${max(22, min(half * 2 - 42, p.x * width - x + half - 10)).toFixed(0)}px`);
    b.style.opacity = '1';
  }
}
