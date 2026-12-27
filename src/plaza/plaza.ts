/**
 * The plaza: where friends are together between two games, and walk to the one they want to play. Everybody moves only
 * themselves and tells the others where they are; nobody's word is needed for it. layout.ts says what is where.
 * stage.ts draws it in place of the camp as soon as it is built.
 */
import * as THREE from 'three';
import { pictureHeight } from '../glass';
import { wearing } from '../render/cast';
import { ease, Follow } from '../render/follow';
import { Fires } from '../render/effects';
import { LitScene, WARM, type Mood } from '../render/light';
import { cleanLook } from '../safe';
import type { Glow } from '../render/post';
import { shadeUnder } from '../render/shade';
import { nameAt, type Spot } from '../render/onename';
import { Actor, Place } from '../render/stage';
import { PRONE, SEEN, WIND } from '../render/surface';
import type { Drawing } from '../render/drawing';
import { warm } from '../render/warm';
import { walker } from '../sim/stride';
import { Hands } from './hands';
import { GATES, RADIUS, along, arrival, clearBehind, destination, towards, onPad, outside, packPlace, padOf, readPlace, throughGate, walk, type Gate, type Walker } from './layout';
import { Slop } from './slop';
import { Wipe } from './wipe';
import { makeSky } from '../render/sky';
import { build, type Built } from './place';

export interface Friend { look: number; name: string; peer?: string }
const { sin, cos, min, max, hypot, atan2 } = Math;
const DEEP = new THREE.Color('#ff7a2c');
const day: Mood = {
  direction: [-40, 45, 8], sun: ['#ffe5bb', 2.6], sky: ['#d8efff', '#b69974', 1.1],
  fog: ['#bbd6dd', 0.0045], zenith: '#488fc2', lamps: [26, 1.5, 1], exposure: 1.12, air: 0.025, glow: 0.95,
};
/** Far outside every island, and away from the camp. */
const [X, Z] = [3000, 1500];
/** Times a second that others hear where I am, and when I stand still. */
const [TELLS, IDLES] = [15, 1.5];

interface Body extends Walker { /** 0 is the plaza, and then the gates from 1. */ room: number; actor: Actor; peer: string; /** Theirs, as last heard, and when. */ heard?: Walker & { room: number }; at: number }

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
  private follow = new Follow();
  private eye = new THREE.Vector3();
  private approach?: { at: THREE.Vector3; turn: THREE.Quaternion; fov: number; t: number };
  /** The first screen: nobody walks, and you stand there to be chosen. */
  title = false;
  readonly hands = new Hands();
  readonly slop = new Slop();
  readonly wipe = new Wipe();
  /** Where I am, for the others. */
  tell?: (bytes: Uint8Array) => void;
  /** Whether the lobby behind this gate is ready to be walked into. Until then one stands at its door. */
  ready: (gate: Gate) => boolean = () => false;

  constructor(private view: Drawing) {
    this.scene.add(this.sky, this.place.root, this.slop.root);
    this.hands.point = (e) => {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(2 * e.clientX / innerWidth - 1, 1 - 2 * e.clientY / pictureHeight()), this.camera);
      this.target = destination(ray.ray.origin.sub(this.place.root.position), ray.ray.direction);
    };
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
    const { camera } = this;
    this.approach = this.title && !title && !back
      ? { at: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov, t: 0 }
      : undefined;
    this.title = title;
    this.greet(back);
    // The page's own name stands there.
    const logo = this.built?.root.getObjectByName('logo');
    if (logo) logo.visible = !title;
    if (title || !back) this.bodies.forEach((b, i) => {
      Object.assign(b, walker(), arrival(i), { room: 0, heard: undefined, at: -99 });
      b.actor.p.emote = 0;
    });
    const mine = this.bodies[this.me];
    if (title && mine) mine.yaw = 0;
    // Keys walk from the first moment. The name is written once somebody taps it.
    if (!title) (document.activeElement as HTMLElement | null)?.blur?.();
    this.face(!title && back && mine ? mine.yaw : Math.PI);
  }

  private face(yaw: number): void {
    this.target = undefined;
    this.hands.let();
    Object.assign(this.hands, { yaw, pitch: 0, turned: -9 });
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
      once('hello', ...(met ? ['You came back!'] : ["Hi! I'm Slop!", 'I brought a hat.']));
    } else if (back) {
      if (this.played) slop.say('Again?', true);
      this.played = false;
    }
    else once('gate', 'Walk to the totem!');
  }
  /** A match has been played since one was last here. */
  played = false;
  private said = new Set<string>();
  private lonely = 9;
  private watch(dt: number): void {
    const { slop } = this, mine = this.bodies[this.me];
    if (this.title || !mine || mine.room) return;
    if (!this.said.has('waiting') && this.bodies.some(b => GATES[b.room - 1]?.game === 'hungry-totem')) {
      this.said.add('waiting');
      slop.say('A friend’s in the totem!');
    }
    if (this.bodies.length > 1 || this.said.has('alone')) return;
    if ((this.lonely -= dt) > 0) return;
    this.said.add('alone');
    slop.say('Invite a friend?');
  }
  private target?: { x: number; z: number };
  private poked = 0;
  /** A finger on the star. */
  private touched(e: PointerEvent): void {
    if (!document.body.dataset.plaza || (e.target as HTMLElement | null)?.closest?.('button, input, a, #settings, #manual')) return;
    const at = this.slop.seen(this.camera), near = max(38, pictureHeight() * 0.07);
    if (at.z > 1 || hypot(at.x * innerWidth - e.clientX, at.y * pictureHeight() - e.clientY) > near) return;
    this.target = undefined;
    this.slop.cheer();
    this.slop.say(['Hee hee!', 'That tickles!', 'Wheee!', 'Mind the hat!'][this.poked++ % 4], true);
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
      if (had?.actor.key === key) return had;
      const actor = new Actor(this.place, key, [0, 0], 0, false, seed + 0.3).enter(this.scene);
      actor.replace(had?.actor);
      if (had) return Object.assign(had, { actor });
      return { ...walker(), ...arrival(i), ...(this.title && { yaw: 0 }), room: 0, actor, peer, at: -99 };
    });
    for (const b of old) b.actor.dispose();
    this.me = me;
    // Whoever is new has not heard where I am.
    this.lastTold = '';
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
    return b?.actor.key;
  }

  /** The gate I have gone through, and who else is in there. */
  get walking(): Walker | undefined { return this.title ? undefined : this.bodies[this.me]; }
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
    Object.assign(b, walker(), place, { room, heard: undefined });
    if (b === this.bodies[this.me]) this.face(place.yaw);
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
      if (b.room) return b.actor.walk(b, dt, time, true);
      if (i === this.me) {
        if (!this.hands.on || push.x || push.z) this.target = undefined;
        const step = this.target && towards(b, this.target);
        if (!step) this.target = undefined;
        walk(b, step ? { ...step, jump: push.jump } : push, dt);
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
      b.actor.walk(b, dt, time);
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
    const me = this.bodies[this.me] ?? { ...walker(), ...arrival(0) };
    const [w, h] = [innerWidth, pictureHeight()];
    camera.aspect = w / h;
    if (this.title) {
      // On the first screen one sees oneself from the front, with the park behind.
      const wide = w > h, off = wide ? -1.15 : 0, back = wide ? 4.1 : 5.4, sway = sin(performance.now() / 4000) * 0.12;
      camera.fov = wide ? 48 : 56;
      this.place.out(me.x + off + sway, 1.35, me.z + back, camera.position);
      camera.lookAt(this.place.out(me.x + off, wide ? 1.75 : 0.75, me.z - 4, this.eye));
      if (camera.view?.enabled) camera.clearViewOffset();
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      SEEN.value.set(this.place.out(me.x, 0, me.z).x, this.eye.z);
      return;
    }
    this.follow.update(camera, me, hands, dt, clearBehind, cut);
    camera.position.add(this.place.root.position);
    // Ease from the live title into the moving follow camera. Input stays live.
    const start = this.approach;
    if (start) {
      start.t = min(1, start.t + dt / 0.55);
      const left = 1 - start.t * start.t * (3 - 2 * start.t);
      camera.position.lerp(start.at, left);
      camera.quaternion.slerp(start.turn, left);
      camera.fov += (start.fov - camera.fov) * left;
      camera.updateProjectionMatrix();
      if (start.t === 1) this.approach = undefined;
    }
    camera.updateMatrixWorld();
    SEEN.value.set(X + me.x, Z + me.z);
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
    this.slop.update(step, time, { x: host?.x ?? 0, z: host?.z ?? 9, yaw: !host || host === mine ? this.hands.yaw : host.yaw, title: this.title, tall, camera, mine, host, people: this.bodies }, (x, y, z, into) => this.place.out(x, y, z, into));
    this.slop.place(camera, innerWidth, pictureHeight());
    this.light(time);
    this.shadeUnder();
    this.view.redress(scene, camera, this.view.tuning);
    this.view.draw(scene, camera, time, { glows: this.glare });
  }

  /** Where names hang, in CSS pixels, in the order of the list. */
  spots(): Spot[] {
    return this.bodies.map(({ actor, room }, id) => {
      const spot = nameAt(this.camera, actor.p, id, 1.9);
      spot.hidden ||= !!room;
      return spot;
    });
  }
}
