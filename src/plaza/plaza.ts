/**
 * The plaza: where friends are together between two games, and walk to the one they want to play. Everybody moves only
 * themselves and tells the others where they are; nobody's word is needed for it. layout.ts says what is where.
 * stage.ts draws it in place of the camp as soon as it is built.
 */
import * as THREE from 'three';
import { pictureHeight } from '../glass';
import { settings } from '../settings';
import { wearing } from '../render/cast';
import { Fires } from '../render/effects';
import { LitScene, WARM, type Mood } from '../render/light';
import { cleanLook } from '../safe';
import type { Glow } from '../render/post';
import { shadeUnder } from '../render/shade';
import { Actor, Place } from '../render/stage';
import { PRONE, SEEN, WIND } from '../render/surface';
import type { Drawing } from '../render/drawing';
import { warm } from '../render/warm';
import { Hands } from './hands';
import { GATES, RADIUS, along, arrival, clearBehind, onPad, outside, packPlace, padOf, readPlace, throughGate, walk, type Gate, type Walker } from './layout';
import { Slop } from './slop';
import { Wipe } from './wipe';
import { makeSky } from '../render/sky';
import { build, type Built } from './place';

export interface Friend { look: number; name: string; peer?: string }
export interface Spot { x: number; y: number; feet: number; id: number; /** Behind the camera, or too far to read. */ hidden?: boolean }

const { sin, cos, exp, min, max, hypot, atan2 } = Math;
const ease = (rate: number, dt: number) => 1 - exp(-rate * dt);
const DEEP = new THREE.Color('#ff7a2c');
const day: Mood = {
  direction: [-40, 45, 8], sun: ['#ffe5bb', 2.6], sky: ['#d8efff', '#b69974', 1.1],
  fog: ['#bbd6dd', 0.0045], zenith: '#488fc2', lamps: [26, 1.5, 1], exposure: 1.12, air: 0.025, glow: 0.95,
};
/** Far outside every island, and away from the camp. */
const [X, Z] = [3000, 1500];
/** Times a second that others hear where I am, and when I stand still. */
const [TELLS, IDLES] = [15, 1.5];

interface Body extends Walker { /** 0 is the plaza, and then the gates from 1. */ room: number; actor: Actor; key: string; peer: string; /** Theirs, as last heard, and when. */ heard?: Walker & { room: number }; at: number; before?: Actor }

export class Plaza {
  private scene = new LitScene(day);
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 160);
  private place = new Place(X, Z, 0);
  private sky = makeSky(this.scene.direction, day.zenith);
  private glare: Glow[] = [];
  private fires?: Fires;
  private built?: Built;
  private bodies: Body[] = [];
  private me = 0;
  private told = 0;
  private lastTold = '';
  private from = new THREE.Vector3();
  private eye = new THREE.Vector3();
  private far = 4.4;
  /** The first screen: nobody walks, and you stand there to be chosen. */
  title = false;
  readonly hands = new Hands();
  readonly slop = new Slop();
  readonly wipe = new Wipe();
  /** Where I am, for the others. */
  tell?: (bytes: Uint8Array) => void;
  /** Whether the lobby behind this gate is ready to be walked into. Until then one stands at its door. */
  approach?: (gate: Gate) => void;
  ready: (gate: Gate) => boolean = () => false;

  constructor(private view: Drawing) {
    this.scene.add(this.sky, this.place.root, this.slop.root, ...this.slop.loose);
    addEventListener('pointerup', (e) => this.touched(e));
  }

  async build(): Promise<void> {
    const built = (this.built = await build());
    this.place.root.add(built.root);
    this.fires = new Fires(built.fires.map((f) => { const p = this.place.out(f.x, f.y, f.z); return { x: p.x, y: p.y, z: p.z, size: f.size }; }));
    this.scene.add(this.fires.mesh);
    this.move(0.016, 0);
    this.look(0.016, true);
    this.light(0);
    const { renderer, post } = this.view;
    await warm(renderer, this.scene, this.camera, post?.scene);
  }

  /** Newly here: everybody arrives at the same end. `back`: from the lobby of a game, and then one stands before its gate. */
  enter(title = false, back = false): void {
    this.title = title;
    this.greet(back);
    // The page's own name stands there.
    const logo = this.built?.root.getObjectByName('logo');
    if (logo) logo.visible = !title;
    if (title || !back) this.bodies.forEach((b, i) => {
      Object.assign(b, { ...arrival(i), room: 0, y: 0, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, heard: undefined, at: -99 });
      b.actor.p.emote = 0;
    });
    const mine = this.bodies[this.me];
    if (title && mine) mine.yaw = 0;
    this.hands.let();
    // Keys walk from the first moment. The name is written once somebody taps it.
    if (!title) (document.activeElement as HTMLElement | null)?.blur?.();
    Object.assign(this.hands, { yaw: !title && back && mine ? mine.yaw : Math.PI, pitch: 0, turned: -9 });
    this.lastTold = '';
    this.look(0, true);
  }

  /** What the star says by itself: a few words when they help, and most of them only once. */
  private greet(back: boolean): void {
    const { slop } = this, once = (key: string, ...lines: string[]) => {
      if (this.said.has(key)) return;
      this.said.add(key);
      lines.forEach((l, i) => slop.say(l, !i));
    };
    this.lonely = 9;
    if (this.title) {
      const met = localStorage.getItem('slop');
      localStorage.setItem('slop', '1');
      once('hello', ...(met ? ['You came back!'] : ["Hi! I'm Slop!", 'Want to play?']));
    } else if (back) {
      if (this.played) slop.say('That was fun!', true);
      this.played = false;
    }
    else once('gate', 'Walk into the totem to play!');
  }
  /** A match has been played since one was last here. */
  played = false;
  private said = new Set<string>();
  private lonely = 9;
  private watch(dt: number): void {
    const { slop } = this, mine = this.bodies[this.me];
    if (this.title || !mine || mine.room) return;
    if (this.bodies.length > 1 || this.said.has('alone')) return;
    if ((this.lonely -= dt) > 0) return;
    this.said.add('alone');
    slop.say('Invite some friends!');
  }
  private poked = 0;
  /** A finger on the star. */
  private touched(e: PointerEvent): void {
    if (!document.body.dataset.plaza || (e.target as HTMLElement | null)?.closest?.('button, input, a, #settings, #manual')) return;
    const at = this.slop.seen(this.camera), near = max(38, pictureHeight() * 0.07);
    if (at.z > 1 || hypot(at.x * innerWidth - e.clientX, at.y * pictureHeight() - e.clientY) > near) return;
    this.slop.cheer();
    this.slop.say(['Hee hee!', 'That tickles!', 'Wheee!', 'Got any snacks?'][this.poked++ % 4], true);
  }

  setFriends(list: readonly Friend[], me: number): void {
    const old = [...this.bodies];
    if (!this.title && old.length && old[this.me]?.peer === 'me') {
      const fresh = list.find((f, i) => i !== me && f.peer && f.name && !old.some((b) => b.peer === f.peer));
      if (fresh) {
        this.slop.cheer();
        this.slop.say(`Yay, ${fresh.name}!`, true);
      }
    }
    // The same person keeps their body, whatever their place in the list is now.
    const id = (f: Friend, i: number) => (i === me ? 'me' : f.peer || `nobody ${i}`);
    this.bodies = list.map((f, i) => {
      const peer = id(f, i), seed = cleanLook(f.look), key = wearing('plaza', seed);
      const n = old.findIndex((b) => b.peer === peer);
      const had = n < 0 ? undefined : old.splice(n, 1)[0];
      if (had?.key === key) return had;
      const actor = new Actor(this.place, key, [0, 0], 0, false, seed + 0.3);
      actor.person.root.visible = false;
      this.scene.add(actor.person.root);
      if (had) {
        // Changed clothes: the old ones stay on until the new are here.
        if (had.before) this.leave(had.before);
        const before = had.actor.ready ? had.actor : undefined;
        if (!before) this.leave(had.actor);
        return Object.assign(had, { actor, key, before });
      }
      return { ...arrival(i), ...(this.title && { yaw: 0 }), room: 0, y: 0, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, actor, key, peer, at: -99 };
    });
    for (const b of old) {
      this.leave(b.actor);
      if (b.before) this.leave(b.before);
    }
    this.me = me;
    // Whoever is new has not heard where I am.
    this.lastTold = '';
  }
  private leave(a: Actor): void {
    this.scene.remove(a.person.root);
    a.person.dispose();
  }

  /** Somebody says where they are. */
  heard(peer: string, bytes: Uint8Array): void {
    const b = this.bodies.find((b) => b.peer === peer), at = readPlace(bytes);
    if (!b || !at) return;
    if (at.room !== b.room) this.into(b, at.room);
    if (at.room) return void (b.at = performance.now() / 1000);
    // Heard for the first time, or far off: there at once.
    if (!b.heard || hypot(at.x - b.x, at.z - b.z) > 5) Object.assign(b, { x: at.x, y: at.y, z: at.z, yaw: at.yaw });
    b.heard = at;
    b.at = performance.now() / 1000;
  }

  emote(who: number, emote: number, time: number): string | undefined {
    const b = this.bodies[who];
    b?.actor.act(emote, time);
    return b?.key;
  }

  /** The gate I have gone through, and who else is in there. */
  get inside(): Gate | undefined {
    return this.title ? undefined : GATES[(this.bodies[this.me]?.room ?? 0) - 1];
  }
  get here(): boolean[] {
    const room = this.bodies[this.me]?.room;
    return this.bodies.map((b) => b.room === room);
  }
  private into(b: Body, room: number): void {
    if (b === this.bodies[this.me]) room ? this.slop.hush() : this.slop.say('Welcome back!', true);
    const nth = this.bodies.indexOf(b), from = GATES[b.room - 1], place = room || !from ? arrival(nth) : outside(from, nth);
    Object.assign(b, place, { room, y: 0, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, heard: undefined });
    if (b === this.bodies[this.me]) {
      this.hands.let();
      Object.assign(this.hands, { yaw: place.yaw, pitch: 0, turned: -9 });
      this.lastTold = '';
      this.look(0, true);
    }
  }
  /** While I am in a game's lobby the others still have to hear that I am. */
  idle(): void { this.share(performance.now() / 1000); }
  /** Back out to the others. */
  comeOut(): void {
    const mine = this.bodies[this.me];
    if (mine?.room) this.wipe.close('#2f9be8', () => { if (mine.room) this.into(mine, 0); });
  }

  private move(dt: number, time: number): void {
    const now = performance.now() / 1000;
    const push = this.hands.read(dt, now);
    this.bodies.forEach((b, i) => {
      // In a game's own lobby: nobody sees them here.
      b.actor.person.root.visible = !b.room;
      if (b.room) return;
      if (i === this.me) {
        walk(b, push, dt);
        if (!this.title && this.approach) for (const g of GATES) if (g.game && onPad(g, b.x, b.z)) this.approach(g);
        const gate = !this.title && throughGate(b.x, b.z);
        if (gate && this.ready(gate)) this.wipe.close(gate.color, () => { if (!this.title && !b.room) this.into(b, GATES.indexOf(gate) + 1); });
      }
      else if (b.heard) {
        const { heard: h } = b, late = min(0.25, now - b.at);
        const [x, z] = [h.x + h.vx * late, h.z + h.vz * late], k = ease(14, dt);
        b.x += (x - b.x) * k;
        b.z += (z - b.z) * k;
        b.y += (h.y - b.y) * ease(20, dt);
        const off = atan2(sin(h.yaw - b.yaw), cos(h.yaw - b.yaw));
        b.yaw += off * k;
        const still = now - b.at > 1;
        [b.vx, b.vz, b.speed, b.grounded] = still ? [0, 0, 0, true] : [h.vx, h.vz, b.speed + (h.speed - b.speed) * k, h.grounded];
      }
      const { p } = b.actor;
      this.place.out(b.x, b.y, b.z, b.actor.spot);
      Object.assign(p, { x: b.actor.spot.x, y: b.y, z: b.actor.spot.z, vx: b.vx, vy: b.vy, vz: b.vz, yaw: b.yaw, aim: b.yaw, speed: b.speed, grounded: b.grounded });
      if (p.emote && (b.speed > 0.6 || time > b.actor.enough)) p.emote = 0;
      b.actor.person.update(p, dt, time, b.actor.mood);
      const ready = b.actor.ready;
      if (b.before) {
        if (ready) {
          this.leave(b.before);
          b.before = undefined;
        } else {
          Object.assign(b.before.p, p);
          b.before.person.update(b.before.p, dt, time, b.actor.mood);
        }
      }
      b.actor.person.root.visible &&= ready;
    });
    this.share(now);
  }

  private share(now: number): void {
    const mine = this.bodies[this.me];
    if (this.title || !mine || !this.tell || now - this.told < 1 / TELLS) return;
    const bytes = packPlace(mine, mine.room), says = bytes.join();
    if (says === this.lastTold && now - this.told < 1 / IDLES) return;
    this.told = now;
    this.lastTold = says;
    this.tell(bytes);
  }

  /** The camera follows from behind, a little above. */
  private look(dt: number, cut = false): void {
    const { hands, camera } = this;
    const me = this.bodies[this.me] ?? { ...arrival(0), y: 0 };
    const [w, h] = [innerWidth, pictureHeight()];
    camera.aspect = w / h;
    camera.fov = 58 + (settings.fov - 72) * 0.5 + (w < h ? 10 : 0);
    if (this.title) {
      // On the first screen one sees oneself from the front, with the park behind.
      const wide = w > h, off = wide ? -1.15 : 0, back = wide ? 4.1 : 5.4, sway = sin(performance.now() / 4000) * 0.12;
      camera.fov = wide ? 48 : 56;
      this.place.out(me.x + off + sway, 1.35, me.z + back, camera.position);
      camera.lookAt(this.place.out(me.x + off, wide ? 1.75 : 0.75, me.z - 4, this.eye));
      this.from.copy(this.eye);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      SEEN.value.set(this.place.out(me.x, 0, me.z).x, this.eye.z);
      return;
    }
    const { yaw, pitch } = hands;
    const most = w < h ? 5.6 : 4.8;
    const clear = clearBehind(me.x, me.z, yaw, most);
    // In at once, out slowly.
    this.far = cut || clear < this.far ? clear : this.far + (clear - this.far) * ease(3, dt);
    this.place.out(me.x, 1.62 + me.y * 0.6, me.z, this.eye);
    if (cut) this.from.copy(this.eye);
    else this.from.lerp(this.eye, ease(16, dt));
    const back = this.far * cos(pitch);
    camera.position.set(this.from.x - sin(yaw) * back, max(0.35, this.from.y + 0.35 + sin(pitch) * this.far), this.from.z - cos(yaw) * back);
    camera.lookAt(this.from.x + sin(yaw) * 3, this.from.y + 0.35 - sin(pitch) * 2.2, this.from.z + cos(yaw) * 3);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    SEEN.value.set(this.from.x, this.from.z);
  }

  private light(time: number): void {
    const { place, built } = this;
    if (!built) return;
    const me = this.bodies[this.me] ?? { x: 0, z: 9 };
    const centre = place.out(me.x * 0.75, 0, me.z * 0.75);
    this.scene.aim(centre.x, centre.y, centre.z);
    const hungry = GATES[0], [px, pz] = padOf(hungry);
    const [mx, mz] = along(hungry.turn, RADIUS - 1.6);
    const lamp = this.scene.lights[0];
    lamp.intensity = 3 * (1 + sin(time * 11) * 0.06 + sin(time * 23) * 0.04);
    lamp.color.copy(DEEP);
    place.out(mx, 1.9, mz, lamp.position);
    this.sky.material.uniforms.haze.value = this.scene.fog.color;
    this.sky.material.uniforms.time.value = time;
    this.glare = built.fires.map((f) => { const p = place.out(f.x, f.y + 0.4, f.z); return { x: p.x, y: p.y, z: p.z, color: WARM, tight: 0.6, power: 0.004 }; });
    if (this.fires) this.fires.mesh.material.uniforms.time.value = time;

    // The stone looks at whoever is nearest.
    const near = this.bodies.filter((b) => !b.room).reduce<Body | undefined>((a, b) => (!a || hypot(b.x - px, b.z - pz) < hypot(a.x - px, a.z - pz) ? b : a), undefined);
    const gap = near ? hypot(near.x - px, near.z - pz) : 99;
    const [gx, gz] = along(hungry.turn, RADIUS + 2.6);
    const yaw = near ? atan2(sin(atan2(near.x - gx, near.z - gz) + hungry.turn), cos(atan2(near.x - gx, near.z - gz) + hungry.turn)) : 0;
    this.gaze += (max(-0.9, min(0.9, yaw * 1.6)) - this.gaze) * 0.04;
    built.totem.update({ belly: gap < 6 ? 14 : 30, talk: 0, bloodMoon: false, gaze: { x: this.gaze, y: -0.35 }, maw: gap < 3 ? 1 : gap < 6 ? 0.8 : 0.35 }, 1 / 60, time);
    for (const { gate, ring, fill } of built.pads) {
      const here = this.bodies.filter((b) => !b.room && onPad(gate, b.x, b.z)).length;
      ring.material.opacity = here ? 1 : 0.55 + 0.25 * sin(time * 2.4);
      fill.scale.setScalar(max(0.001, here ? 0.5 + 0.5 * sin(time * 2.4) ** 2 : 0));
      fill.material.opacity = 0.35;
    }
  }
  private gaze = 0;

  private shadeUnder(): void {
    const { camera } = this;
    const list = this.bodies.map((b) => b.actor).filter((a) => a.person.root.visible).sort((a, b) => a.spot.distanceTo(camera.position) - b.spot.distanceTo(camera.position));
    shadeUnder(camera, list);
  }

  render(dt: number, time: number): void {
    const { scene, camera } = this;
    this.view.fit.update(scene, dt, 0, this.title);
    WIND.value = time;
    PRONE.value = 0;
    const step = min(0.1, dt);
    this.move(step, time);
    this.look(step);
    this.watch(step);
    // It keeps to whoever hosts, first in the list, on everybody's screen. While they are in a game's lobby it comes to you.
    const mine = this.bodies[this.me], host = this.title || !this.bodies[0] || this.bodies[0].room ? mine : this.bodies[0], tall = innerWidth < pictureHeight();
    this.slop.update(step, time, { x: host?.x ?? 0, z: host?.z ?? 9, yaw: !host || host === mine ? this.hands.yaw : host.yaw, title: this.title, tall, camera }, (x, y, z, into) => this.place.out(x, y, z, into));
    this.slop.place(camera, innerWidth, pictureHeight());
    this.light(time);
    this.shadeUnder();
    this.view.redress(scene, camera, this.view.tuning);
    this.view.draw(scene, camera, time, { glows: this.glare });
  }

  /** Where names hang, in CSS pixels, in the order of the list. */
  spots(): Spot[] {
    const v = new THREE.Vector3();
    return this.bodies.map((b, id) => {
      const on = (y: number) => {
        v.set(b.actor.spot.x, b.y + y, b.actor.spot.z).project(this.camera);
        return [(v.x / 2 + 0.5) * innerWidth, (0.5 - v.y / 2) * pictureHeight(), v.z];
      };
      const [, feet] = on(0), [x, y, deep] = on(1.9);
      return { x, y, feet, id, hidden: !!b.room || deep > 1 || x < -40 || x > innerWidth + 40 };
    });
  }
}
