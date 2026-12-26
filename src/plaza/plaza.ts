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
import { cleanLook } from '../safe';
import type { Glow } from '../render/post';
import { quality } from '../render/quality';
import { FOLK, folk } from '../render/shade';
import { onScreen } from '../render/smooth';
import { Actor, Place } from '../render/stage';
import { PLAIN, PRONE, SEEN, WIND } from '../render/surface';
import type { View } from '../render/view';
import { warm } from '../render/warm';
import { Hands } from './hands';
import { GATES, RADIUS, along, arrival, clearBehind, onPad, outside, packPlace, padOf, readPlace, throughGate, walk, type Gate, type Walker } from './layout';
import { Slop } from './slop';
import { Wipe } from './wipe';
import { MASTHEAD, TOP, build, heaven, star, type Built } from './place';

export interface Friend { look: number; name: string; peer?: string }
export interface Spot { x: number; y: number; feet: number; id: number; /** Behind the camera, or too far to read. */ hidden?: boolean }

const { sin, cos, exp, min, max, hypot, atan2 } = Math;
const ease = (rate: number, dt: number) => 1 - exp(-rate * dt);
const WARM = new THREE.Color('#ffb670');
const DEEP = new THREE.Color('#ff7a2c');
/** From behind whoever arrives, over their left shoulder. */
const SUN = new THREE.Vector3(-0.42, 0.78, 0.5).normalize();
/** Far outside every island, and away from the camp. */
const [X, Z] = [3000, 1500];
/** Times a second that others hear where I am, and when I stand still. */
const [TELLS, IDLES] = [15, 1.5];
/** The three who hold up the light in the middle, by look, from below. */
const TOWER = ['plaza0', 'plaza2', 'plaza3'];
const TALL = 1.85;

interface Body extends Walker { /** 0 is the plaza, and then the gates from 1. */ room: number; actor: Actor; key: string; peer: string; /** Theirs, as last heard, and when. */ heard?: Walker & { room: number }; at: number; before?: Actor }

export class Plaza {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 160);
  private place = new Place(X, Z, 0);
  private sky = heaven();
  private moon: THREE.DirectionalLight;
  private fill: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private lights: THREE.PointLight[] = [];
  private glare: Glow[] = [];
  private fires?: Fires;
  private built?: Built;
  private tower: Actor[] = [];
  private stack = new THREE.Group();
  private star = new THREE.Mesh(star(0.95, 0.3), new THREE.MeshStandardMaterial({ color: '#ffc93c', emissive: '#ff9d1c', emissiveIntensity: 0.35, roughness: 0.35 }));
  private bodies: Body[] = [];
  private me = 0;
  private exposure: number;
  private beat = 0;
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

  constructor(private view: View) {
    const { renderer, moon, ambient, fog } = view.tools;
    this.exposure = renderer.toneMappingExposure;
    this.moon = moon.clone();
    this.moon.shadow = moon.shadow.clone();
    this.moon.color.set('#fff3dc');
    this.moon.intensity = 3.1;
    this.fill = ambient.clone();
    this.fill.color.set('#d8efff');
    this.fill.groundColor.set('#b7d59a');
    this.fill.intensity = 1.1;
    this.fog = fog.clone() as THREE.FogExp2;
    this.fog.color.set('#a8e2f5');
    // The air is clear here, on phones too, where the haze would be drawn over the lawn.
    this.fog.density = 0.0002;
    this.scene.fog = this.fog;
    this.scene.add(this.sky, this.fill, this.moon, this.moon.target, this.place.root, this.stack, this.star, this.slop.root, ...this.slop.loose);
    addEventListener('pointerup', (e) => this.touched(e));
    // As many as in a match, so both use the same shaders.
    for (let i = 0; i < (PLAIN ? 3 : 6); i++) {
      const light = new THREE.PointLight(WARM, 0, 26, 1.5);
      this.lights.push(light);
      this.scene.add(light);
    }
  }

  async build(): Promise<void> {
    const built = (this.built = await build());
    this.place.root.add(built.root);
    this.fires = new Fires(built.fires.map((f) => { const p = this.place.out(f.x, f.y, f.z); return { x: p.x, y: p.y, z: p.z, size: f.size }; }));
    this.scene.add(this.fires.mesh);
    // They stand in a world of their own that is twice as large, and are moved to the middle of this one.
    this.stack.scale.setScalar(TALL);
    this.stack.position.set(X * (1 - TALL), TOP, Z * (1 - TALL));
    this.tower = TOWER.map((key, i) => {
      const a = new Actor(this.place, key, [0, 0], i === 1 ? 0.25 : -0.12, false, i + 0.4);
      a.lift = i * 1.36;
      this.stack.add(a.person.root);
      return a;
    });
    this.star.position.copy(this.place.out(0, MASTHEAD + 2.2, 0));
    for (let n = 0; n < 200 && this.tower.some((a) => !a.ready); n++) await new Promise((done) => setTimeout(done, 40));
    this.move(0.016, 0);
    this.look(0.016, true);
    this.light(0);
    const { renderer, post } = this.view.tools;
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
  private closed = false;
  private watch(dt: number): void {
    const { slop } = this, mine = this.bodies[this.me];
    if (this.title || !mine || mine.room) return;
    const closed = GATES.some((g) => !g.game && onPad(g, mine.x, mine.z));
    if (closed && !this.closed) slop.say('Not open yet. Soon!', true);
    this.closed = closed;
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
    this.tower.forEach((a) => a.update(dt, time, []));
    // They wave and cheer by turns, as statues at a fair do.
    const turn = Math.floor(time / 7) % 6;
    this.tower.forEach((a, i) => { a.mood.act = i === 2 || turn === i * 2 ? 'win' : undefined; });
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
    this.moon.position.copy(centre).addScaledVector(SUN, 60);
    this.moon.target.position.copy(centre);
    this.moon.target.updateMatrixWorld();
    const hungry = GATES.find((g) => g.game)!, [px, pz] = padOf(hungry);
    const [mx, mz] = along(hungry.turn, RADIUS - 1.6);
    const list: { at: THREE.Vector3; power: number; color: THREE.Color }[] = [
      { at: place.out(mx, 1.9, mz), power: 3, color: DEEP },
    ];
    this.lights.forEach((l, i) => {
      const s = list[i];
      l.intensity = s ? s.power * (1 + sin(time * 11) * 0.06 + sin(time * 23) * 0.04) : 0;
      if (!s) return;
      l.color.copy(s.color);
      l.position.copy(s.at);
    });
    this.glare = built.fires.map((f) => { const p = place.out(f.x, f.y + 0.4, f.z); return { x: p.x, y: p.y, z: p.z, color: WARM, tight: 0.6, power: 0.004 }; });
    if (this.fires) this.fires.mesh.material.uniforms.time.value = time;
    this.star.rotation.y = time * 0.6;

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
    const at = new THREE.Vector3(), { camera } = this;
    const list = this.bodies.map((b) => b.actor).filter((a) => a.person.root.visible).sort((a, b) => a.spot.distanceTo(camera.position) - b.spot.distanceTo(camera.position));
    for (let i = 0; i < FOLK; i++) {
      const a = list[i];
      if (a) at.set(a.p.x, a.p.y, a.p.z).applyMatrix4(camera.matrixWorldInverse).toArray(folk, i * 4);
      folk[i * 4 + 3] = a ? 1.65 : 0;
    }
  }

  render(dt: number, time: number): void {
    const { renderer, post } = this.view.tools, { scene, camera } = this;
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
    renderer.toneMappingExposure = this.exposure * 1.12 * 1.3 ** settings.light;
    renderer.info.reset();
    renderer.shadowMap.autoUpdate = this.beat++ % quality.now.every === 0;
    if (!post) onScreen(renderer, () => renderer.render(scene, camera));
    else {
      renderer.setRenderTarget(post.scene);
      renderer.render(scene, camera);
      post.draw(camera, this.moon, this.glare, { mist: this.fog.color, time, red: 0, dread: 0, hunter: new THREE.Vector4(), fine: quality.now.fine, camp: true, clear: true });
    }
    renderer.shadowMap.autoUpdate = true;
    renderer.toneMappingExposure = this.exposure;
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
