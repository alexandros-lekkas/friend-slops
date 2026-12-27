/**
 * The plaza: where friends are together between two games, and walk to the one they want to play. Everybody moves only
 * themselves and tells the others where they are; nobody's word is needed for it. layout.ts says what is where.
 * stage.ts draws it in place of the camp as soon as it is built.
 */
import * as THREE from 'three';
import { pictureHeight } from '../glass';
import { reducedMotion, swaying } from '../settings';
import { wearing } from '../render/cast';
import { ease, Follow } from '../render/follow';
import { Fires } from '../render/effects';
import { LitScene, WARM, type Mood } from '../render/light';
import { cleanLook } from '../safe';
import type { Glow } from '../render/post';
import { shadeUnder } from '../render/shade';
import { Actor, Place, settled } from '../render/stage';
import { PRONE, SEEN, WIND } from '../render/surface';
import type { Drawing } from '../render/drawing';
import { nameAt, type Spot } from '../render/onename';
import { shades, whole } from '../render/thrift';
import { warm } from '../render/warm';
import { bodiesReady } from '../render/bodies';
import { closest } from '../render/company';
import { Emote } from '../sim/emotes';
import { Footing, Recess } from './recess';
import { Field } from './field';
import { Toys } from './toys';
import { X, Z } from './day';
import { walker } from '../sim/stride';
import { Hands } from './hands';
import { GATES, RADIUS, along, arrival, ownSpot, clearBehind, ground, seatAt, destination, towards, nearest, outside, packPlace, padOf, readPlace, waitsAt, walk, way, type Gate, type Walker } from './layout';
import { Slop } from './slop';
import { choices, Patches } from './patches';
import { Wipe } from './wipe';
import { build, type Built } from './place';

export interface Friend { look: number; name: string; peer?: string }
const { sin, cos, min, max, hypot, atan2 } = Math;
const day: Mood = {
  direction: [-46, 39, 34], sun: ['#ffdfa5', 5.65], sky: ['#fff2d6', '#e3b891', 2.13],
  fog: ['#859db2', 0.0028], zenith: '#488fc2', exposure: 1.34, air: 0, glow: 0.66,
};
/** Times a second that others hear where I am, and when I stand still. */
const [TELLS, IDLES] = [15, 1.5];

interface Body extends Walker { strike?: number; /** 0 is the plaza, and then the gates from 1. */ room: number; actor: Actor; peer: string; /** Theirs, as last heard, and when. */ heard?: Walker & { room: number }; at: number }

/** A light on the ground round what the mouse is over. */
function halo() {
  const size = 64, dots = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) {
    const far = hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 32;
    dots[i * 4 + 3] = 255 * (0.3 * max(0, 1 - far) + Math.exp(-(((far - 0.72) / 0.13) ** 2))) * min(1, max(0, (1 - far) * 8));
  }
  const map = new THREE.DataTexture(dots, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, color: '#ffe9a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  mesh.renderOrder = 3;
  return mesh;
}

export class Plaza {
  talking?: () => Set<number>;
  private scene = new LitScene(day);
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 160);
  private place = new Place(X, Z, 0);
  private glare: Glow[] = [];
  private fires?: Fires;
  private built?: Built;
  private toys?: Toys;
  private recess = new Recess();
  private footing = new Footing();
  private field?: Field;
  private bodies: Body[] = [];
  private me = 0;
  private told = 0;
  private lastTold = '';
  private follow = new Follow();
  private eye = new THREE.Vector3();
  private axis = new THREE.Vector3();
  private across = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private other = new THREE.Quaternion();
  private titleStart?: { at: THREE.Vector3; turn: THREE.Quaternion; fov: number; t: number };
  /** The first screen: nobody walks, and you stand there to be chosen. */
  title = false;
  private time = 0;
  readonly hands = new Hands();
  readonly slop = new Slop();
  readonly wipe = new Wipe();
  readonly patches = new Patches();
  /** An emote for everybody to see. */
  act?: (emote: number) => void;
  /** The page has nothing open in front. */
  clear = false;
  listen?: (list: readonly Body[], me: number, yaw: number, title: boolean) => void;
  /** Where I am, for the others. */
  tell?: (bytes: Uint8Array) => void;
  /** Whether the lobby behind this gate is ready to be walked into. Until then one stands at its door. */
  nearGate?: (gate: Gate) => void;
  ready: (gate: Gate) => boolean = () => false;

  constructor(private view: Drawing) {
    if (day.zenith) this.scene.background = new THREE.Color(day.zenith);
    this.scene.add(this.place.root, this.slop.root, this.halo);
    this.hands.point = (e) => {
      if (this.patches.shut(e.pointerId)) return;
      const { who, to } = this.under(e.clientX, e.clientY);
      if (who === this.me) return document.querySelector<HTMLElement>('#self [data-look="1"]')?.click();
      if (this.title) return;
      if (who >= 0) return this.waveAt(who);
      if (to?.gate) return this.lead(to.gate);
      this.goTo(to);
    };
    this.patches.list = () => choices(this.title, GATES, document.getElementById('host')?.textContent ?? undefined);
    this.patches.onOpen = () => { this.goTo(); this.slop.giggle(); };
    this.patches.choose = ({ id, gate }) => {
      const press = (what: string) => document.querySelector<HTMLElement>(what)?.click();
      if (gate) this.lead(gate);
      else if (id === 'dance') this.act?.(Emote.dance);
      else press({ play: '#host', code: '#joiner', person: '#self [data-look="1"]', invite: '#invite' }[id]!);
    };
  }

  async build(): Promise<void> {
    const { renderer, post } = this.view;
    // Submit the common shaders while the CPU still has the hills and trees to build.
    // The usual warm pass checks readiness and uploads the completed scene.
    const built = (this.built = await build((group) => {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(post?.scene ?? null);
      try {
        // The cast and the idol arrive asynchronously. A shader linked before
        // their colours arrive would take RGB and lose the fourth pattern channel.
        for (const part of [...group.children, ...this.scene.children]) {
          if (part instanceof THREE.Light) continue;
          let ready = true;
          part.traverse(o => {
            if (o instanceof THREE.Mesh && !o.geometry.attributes.position) ready = false;
          });
          if (ready) renderer.compile(part, this.camera, this.scene);
        }
        renderer.getContext().flush();
      } finally {
        renderer.setRenderTarget(previous);
      }
    }));
    // warm() skips empty meshes. If the body arrives a frame later, three
    // links its first skin shader synchronously in front of the first step.
    const deadline = performance.now() + 3500;
    while (!bodiesReady() && performance.now() < deadline) await new Promise((done) => setTimeout(done, 8));
    this.toys = new Toys(built.toys);
    this.field = new Field();
    this.place.root.add(built.root, this.toys.mesh, this.field.root);
    this.fires = new Fires(built.fires.map((f) => { const p = this.place.out(f.x, f.y, f.z); return { x: p.x, y: p.y, z: p.z, size: f.size }; }));
    this.scene.add(this.fires.mesh);
    this.move(0.016, 0);
    this.look(0.016, true);
    this.light(0);
    // On a wide screen the first picture goes through passes of its own.
    await Promise.all([warm(renderer, this.scene, this.camera, post?.scene), post?.compile()]);
    performance.mark('plaza: warm');
  }

  /** Newly here: everybody arrives at the same end. `back`: from the lobby of a game, and then one stands before its gate. */
  enter(title = false, back = false): void {
    const { camera } = this;
    this.titleStart = this.title && !title && !back && !reducedMotion()
      ? { at: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov, t: 0 }
      : undefined;
    this.title = title;
    this.waits = undefined;
    if (title) this.recess = new Recess();
    if (this.field) this.field.root.visible = !title;
    this.toys?.reset();
    this.greet(back);
    if (title || !back) this.bodies.forEach((b, i) => {
      Object.assign(b, walker(), arrival(i), { room: 0, heard: undefined, at: -99 });
      b.actor.p.emote = 0;
    });
    const mine = this.bodies[this.me];
    if (title && mine) mine.yaw = -0.32;
    // Keys walk from the first moment. The name is written once somebody taps it.
    if (!title) (document.activeElement as HTMLElement | null)?.blur?.();
    this.face(!title && back && mine ? mine.yaw : Math.PI);
  }

  private face(yaw: number): void {
    this.goTo();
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
    else once('gate', GATES.length > 1 ? 'Pick a gate!' : 'Walk to the totem!');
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
  private ray = new THREE.Raycaster();
  /** What a press at this spot of the screen would mean: somebody, or a place to walk to. */
  private under(x: number, y: number): { who: number; to?: ReturnType<typeof destination> } {
    let who = -1, near = Infinity;
    this.bodies.forEach((b, i) => {
      const s = nameAt(this.camera, b.actor.p, i, 1.9), tall = s.feet - s.y, far = this.camera.position.distanceToSquared(b.actor.spot);
      if (b.room || s.hidden || tall < 16 || far > near || Math.abs(x - s.x) > tall * 0.21 || y < s.y || y > s.feet + 4) return;
      [who, near] = [i, far];
    });
    if (who >= 0 || this.title) return { who };
    const { ray } = this.ray;
    this.ray.setFromCamera(new THREE.Vector2(2 * x / innerWidth - 1, 1 - 2 * y / pictureHeight()), this.camera);
    return { who, to: destination(ray.origin.sub(this.place.root.position), ray.direction) };
  }
  private waveAt(who: number): void {
    const mine = this.bodies[this.me], b = this.bodies[who];
    this.goTo();
    if (mine?.grounded) mine.yaw = atan2(b.x - mine.x, b.z - mine.z);
    this.act?.(Emote.wave);
  }
  private halo = halo();
  private asked = 0;
  /** What can be pressed shows it: the cursor, and a light on the ground. */
  private hover(dt: number, time: number): void {
    const { hands, halo } = this, at = this.clear && !this.patches.open && !this.wipe.busy && hands.thumbless ? hands.over : undefined;
    if (at && time - this.asked > 0.07) {
      this.asked = time;
      const { who, to } = this.under(at.x, at.y);
      this.shows = who >= 0 ? who : to?.gate;
    } else if (!at) this.shows = undefined;
    const { shows } = this, hit = shows !== undefined, page = document.body.dataset;
    if (hit !== (page.hover !== undefined)) hit ? page.hover = '' : delete page.hover;
    if (hit) {
      const b = typeof shows === 'number' ? this.bodies[shows] : undefined;
      const [x, z] = b ? [b.x, b.z] : padOf(shows as Gate);
      this.place.out(x, ground(x, z) + 0.07, z, halo.position);
      halo.scale.setScalar(b ? 0.95 : 2.7);
    }
    halo.material.opacity += ((hit ? 0.62 + 0.1 * sin(time * 4) : 0) - halo.material.opacity) * ease(12, dt);
    halo.visible = halo.material.opacity > 0.01;
  }
  private shows?: number | Gate;

  /** What is walked to one after the other, and the gate Slop flies ahead to. */
  private steps: { x: number; z: number }[] = [];
  private leads?: Gate;
  /** Whose doorway I wait at while its game loads. */
  waits?: Gate;
  private goTo(at?: { x: number; z: number }): void {
    [this.target, this.steps, this.leads] = [at, [], undefined];
  }
  /** Slop flies ahead to a gate, and you walk after it. */
  lead(gate: Gate): void {
    const mine = this.bodies[this.me];
    if (!mine || mine.room || this.title) return;
    const steps = way(mine, gate);
    this.goTo(steps.shift());
    this.steps = steps;
    this.leads = gate;
    this.waits = undefined;
    this.hands.turned = -9;
  }
  walkToGate(gate: Gate): void {
    if (this.leads === gate) return;
    // "Pick a gate!" is no news to those who just did.
    this.slop.hush();
    this.lead(gate);
  }

  /** The button over Slop, and what is tied to it. */
  private menu(): void {
    const { slop, camera } = this, h = pictureHeight();
    const at = this.clear && (this.title || !this.bodies[this.me]?.room) && !this.wipe.busy ? slop.seen(camera) : undefined;
    if (!at || at.z > 1 || at.x < 0 || at.x > 1 || at.y < 0 || at.y > 1) return this.patches.place();
    const body = Math.abs(slop.seen(camera, slop.root.scale.y).y - at.y) * h;
    const mine = this.bodies[this.me], s = mine && nameAt(camera, mine.actor.p, 0, 1.9), half = s ? (s.feet - s.y) * 0.17 : 0;
    this.patches.place({ x: at.x * innerWidth, y: at.y * h, body }, s && !s.hidden ? { left: s.x - half, right: s.x + half, top: s.y, bottom: s.y + (s.feet - s.y) * (this.title ? 1 : 0.8) } : undefined);
  }

  setFriends(list: readonly Friend[], me: number): void {
    const old = [...this.bodies], alone = old.length === 1;
    if (!this.title && old.length && old[this.me]?.peer === 'me') {
      const fresh = list.find((f, i) => i !== me && f.peer && f.name && !old.some((b) => b.peer === f.peer));
      if (fresh) {
        this.slop.say(`Yay, ${fresh.name}!`, true);
      }
    }
    // The same person keeps their body, whatever their place in the list is now.
    const id = (f: Friend, i: number) => (i === me ? 'me' : f.peer || `nobody ${i}`);
    this.bodies = list.map((f, i) => {
      const peer = id(f, i), seed = cleanLook(f.look), key = wearing('plaza', seed);
      const n = old.findIndex((b) => b.peer === peer);
      const had = n < 0 ? undefined : old.splice(n, 1)[0];
      if (had && i === me && alone) ownSpot(had, this.me, me);
      if (had?.actor.key === key) return had;
      const make = () => new Actor(this.place, key, [0, 0], 0, false, seed + 0.3).enter(this.scene);
      // You stand as in the picture of the title, not somewhere else in your breath each time.
      const actor = i === me ? settled(1, make) : make();
      actor.replace(had?.actor);
      if (had) return Object.assign(had, { actor });
      return { ...walker(), ...arrival(i), ...(this.title && { yaw: -0.32 }), room: 0, actor, peer, at: -99 };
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
    if (b === this.referee) this.recess.read(bytes);
    b.strike = bytes[10] >> 1;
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

  /** Where I stand, for the others and for scripts. */
  get at(): { x: number; z: number; room: number } | undefined {
    const b = this.bodies[this.me];
    return b && { x: b.x, z: b.z, room: b.room };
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
    if (b === this.bodies[this.me]) this.waits = undefined;
    if (b === this.bodies[this.me]) room ? this.slop.hush() : this.slop.say('Welcome back!', true);
    const nth = this.bodies.indexOf(b), from = GATES[b.room - 1], place = room || !from ? arrival(nth) : outside(from, nth);
    Object.assign(b, walker(), place, { room, heard: undefined });
    if (b === this.bodies[this.me]) this.face(place.yaw);
  }
  /** A game reported a winner in the room; welcome that person back. */
  celebrate(row: number): void {
    const friend = this.bodies[row];
    if (friend) this.slop.cheer(friend);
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
    this.toys?.ride.step(this.title ? [] : this.bodies, dt, swaying());
    const company = this.bodies.flatMap((b, i) => {
      b.actor.p.id = i;
      return b.room ? [] : [b.actor.p];
    });
    const talking = this.talking?.();
    this.bodies.forEach((b, i) => {
      // The first moment of the title: one pose, however many frames it lasts.
      if (this.title && !time) {
        if (!b.actor.ready || this.posed === b.actor) return;
        this.posed = b.actor;
      }
      // In a game's own lobby: nobody sees them here.
      if (b.room) return b.actor.walk(b, dt, time, true);
      if (i === this.me) {
        if (!this.hands.on || push.x || push.z) this.goTo();
        if (push.x || push.z) this.patches.close();
        const { target } = this;
        // A corner on the way is only passed, not stopped at.
        if (target && this.steps.length && hypot(target.x - b.x, target.z - b.z) < 1.2) this.target = this.steps.shift();
        const step = this.target && towards(b, this.target);
        if (!step) this.goTo();
        else if (this.leads && now - this.hands.turned > 1) {
          const off = atan2(sin(atan2(step.x, step.z) - this.hands.yaw), cos(atan2(step.x, step.z) - this.hands.yaw));
          this.hands.yaw += off * ease(2.4, dt);
        }
        // On the title you turn along a little, or your neck would have to do it all.
        if (this.title) b.yaw = -0.32 + this.hands.lean.yaw * 0.6;
        if (!this.title) this.footing.step(b, this.bodies, dt);
        walk(b, step ? { ...step, jump: push.jump } : push, dt);
        const gate = this.waits = this.title ? undefined : waitsAt(this.waits, b.x, b.z);
        const close = gate || this.title ? undefined : nearest(b.x, b.z);
        if (close) this.nearGate?.(close);
        if (gate && this.ready(gate)) this.wipe.close(gate.color, () => { if (!this.title && !b.room) this.into(b, GATES.indexOf(gate) + 1); });
      }
      else if (b.heard) {
        const { heard: h } = b, late = min(0.25, now - b.at);
        const [x, z] = [h.x + h.vx * late, h.z + h.vz * late], k = ease(14, dt);
        const feet = ground(b.x, b.z) + b.y;
        b.x += (x - b.x) * k;
        b.z += (z - b.z) * k;
        // Interpolate the height of the feet, not the offset. A stride across the
        // lip of a high rock changes the offset by several metres in one packet.
        const next = ground(h.x, h.z) + h.y;
        b.y = h.grounded ? 0 : max(0, feet + (next - feet) * ease(20, dt) - ground(b.x, b.z));
        const off = atan2(sin(h.yaw - b.yaw), cos(h.yaw - b.yaw));
        b.yaw += off * k;
        const still = now - b.at > 1;
        [b.vx, b.vz, b.speed, b.grounded] = still ? [0, 0, 0, true] : [h.vx, h.vz, b.speed + (h.speed - b.speed) * k, h.grounded];
      }
      const ride = this.toys?.ride.seat(b);
      const seat = ride ?? (b.grounded && b.speed < 0.12 && seatAt(b.x, b.z));
      if (seat && !b.actor.p.emote) b.actor.act(Emote.sit, time);
      b.actor.mood.company = company;
      const speaker = talking?.size ? closest(b.actor.p, company, talking) : undefined;
      b.actor.mood.start = !!speaker;
      b.actor.mood.look = this.title ? { x: this.camera.position.x, y: this.camera.position.y - 1.3, z: this.camera.position.z } : speaker;
      b.actor.walk({ ...b, x: ride?.x ?? b.x, z: ride?.z ?? b.z, y: ride?.y ?? ground(b.x, b.z) + b.y, yaw: seat ? seat.yaw : b.yaw }, dt, time);
      const crowd = this.bodies.length >= 4;
      // Until the worker returns a friend's cheaper shadow, keep the contact shade
      // under their feet without a second full-detail draw of hair and clothes.
      if (b.actor.ready && (i !== this.me || crowd)) for (const mesh of b.actor.person.root.children) {
        if (!(mesh instanceof THREE.SkinnedMesh)) continue;
        shades(mesh.geometry);
        mesh.castShadow = mesh.geometry.drawRange.count < (crowd ? (i === this.me ? 12000 : 0) : 54000);
        whole(mesh.geometry);
      }
    });
    if (!this.title) {
      this.recess.step(this.bodies, dt, this.referee === this.bodies[this.me]);
      this.field?.update(this.recess, this.bodies, dt, time);
    }
    this.share(now);
  }

  private get referee() { return this.bodies.find(b => !b.room && !b.peer.startsWith('nobody ')); }

  private share(now: number): void {
    const mine = this.bodies[this.me];
    if (this.title || !mine || !this.tell || now - this.told < 1 / TELLS) return;
    const owner = mine === this.referee;
    const bytes = packPlace(mine, mine.room, mine.strike, owner);
    if (owner) this.recess.write(bytes);
    const says = bytes.join();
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
      const wide = w > h, off = wide ? -0.37 : -1.32, back = wide ? 4.82 : 5.92, sway = reducedMotion() ? 0 : sin(this.time / 4) * 0.12;
      camera.fov = wide ? 56 : 68;
      this.place.out(me.x + off + sway, ground(me.x, me.z) + 2.37, me.z + back, camera.position);
      camera.lookAt(this.place.out(me.x + (wide ? -2.25 : 0.44), ground(me.x, me.z) + (wide ? (h < 480 ? 0.92 : 1.27) : 0.52), me.z - 4, this.eye));
      // Round you, so that you stay above your name while the park turns behind.
      const { lean } = hands;
      if (!reducedMotion() && (lean.yaw || lean.pitch)) {
        this.place.out(me.x, ground(me.x, me.z) + 1.2, me.z, this.axis);
        this.turn.setFromAxisAngle(this.across.set(1, 0, 0).applyQuaternion(camera.quaternion), -lean.pitch * 0.7).premultiply(this.other.setFromAxisAngle(this.across.set(0, 1, 0), lean.yaw));
        camera.position.sub(this.axis).applyQuaternion(this.turn).add(this.axis);
        camera.quaternion.premultiply(this.turn);
      }
      if (camera.view?.enabled) camera.clearViewOffset();
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      SEEN.value.set(this.place.out(me.x, 0, me.z).x, this.eye.z);
      return;
    }
    this.follow.update(camera, { ...me, y: ground(me.x, me.z) + me.y }, { yaw: hands.yaw + (swaying() ? hands.lean.yaw : 0), pitch: max(-0.6, min(1.1, hands.pitch + (swaying() ? hands.lean.pitch : 0))) }, dt, clearBehind, cut);
    camera.position.add(this.place.root.position);
    // Ease from the live title into the moving follow camera. Input stays live.
    if (reducedMotion()) this.titleStart = undefined;
    const start = this.titleStart;
    if (start) {
      start.t = min(1, start.t + dt / 0.55);
      const left = 1 - start.t * start.t * (3 - 2 * start.t);
      camera.position.lerp(start.at, left);
      camera.quaternion.slerp(start.turn, left);
      camera.fov += (start.fov - camera.fov) * left;
      camera.updateProjectionMatrix();
      if (start.t === 1) this.titleStart = undefined;
    }
    camera.updateMatrixWorld();
    SEEN.value.set(X + me.x, Z + me.z);
  }

  private light(time: number, dt = 0): void {
    const { place, built } = this;
    if (!built) return;
    const me = this.bodies[this.me] ?? { x: 0, z: 9 };
    // Warm sky reflected off the path when looking back at the player's face.
    this.scene.ambient.intensity = day.sky[2] + (this.title ? 0.83 : 0);
    const centre = place.out(me.x * 0.75, 0, me.z * 0.75);
    this.scene.aim(centre.x, centre.y, centre.z);
    const hungry = GATES[0], [px, pz] = padOf(hungry);
    this.glare = built.fires.map((f) => { const p = place.out(f.x, f.y + 0.4, f.z); return { x: p.x, y: p.y, z: p.z, color: WARM, tight: 1.16, power: 0.051 }; });
    if (this.fires) this.fires.mesh.material.uniforms.time.value = time;
    let party = 0, hop = 0;
    for (const b of this.bodies) if (!b.room) {
      party++;
      if (ground(b.x, b.z) > 5.4) hop = max(hop, min(0.82, b.y));
    }
    built.move(time, this.camera, party, hop, this.title);

    // The stone looks at whoever is nearest. In the first moment of the title it already does, as in its picture.
    const first = this.title && !time;
    const near = this.bodies.filter((b) => !b.room).reduce<Body | undefined>((a, b) => (!a || hypot(b.x - px, b.z - pz) < hypot(a.x - px, a.z - pz) ? b : a), undefined);
    const motion = swaying();
    for (const [i, door] of built.doors.entries()) door.update(this.bodies, i + 1, time, dt, motion);
    const open = built.doors[0].open;
    const [gx, gz] = along(hungry.turn, RADIUS + 2.6);
    const yaw = near ? atan2(sin(atan2(near.x - gx, near.z - gz) + hungry.turn), cos(atan2(near.x - gx, near.z - gz) + hungry.turn)) : 0;
    this.gaze += (max(-0.9, min(0.9, yaw * 1.6)) - this.gaze) * (first ? 1 : 0.04);
    built.totem.update({ belly: 30 - 16 * open, talk: 0, keen: 0.24, bloodMoon: false, gaze: { x: this.gaze, y: -0.35 }, maw: 1.08 + 0.76 * open }, first ? 20 : dt, time);
  }
  private gaze = 0;
  private posed?: Actor;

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
    this.time = time;
    // The first moment of the title, as in its picture.
    const step = this.title && !time ? 0.0005 : min(0.1, dt);
    this.move(step, time);
    this.listen?.(this.bodies, this.me, this.hands.yaw, this.title);
    this.toys?.update(this.title ? [] : this.bodies, time, step, this.hands.yaw, swaying(), this.bodies[this.me]);
    this.hands.title = this.title;
    // The first moment of the title stands still.
    if (time || !this.title) this.hands.look(step, swaying(), !this.clear || this.patches.open);
    this.look(step);
    this.watch(step);
    // It keeps to whoever hosts, first in the list, on everybody's screen. While they are in a game's lobby it comes to you.
    const mine = this.bodies[this.me], leads = this.leads && padOf(this.leads), host = this.title || leads || !this.bodies[0] || this.bodies[0].room ? mine : this.bodies[0], tall = innerWidth < pictureHeight();
    this.slop.update(this.title && !time ? 0 : step, time, { x: host?.x ?? 0, z: host?.z ?? 9, yaw: !host || host === mine ? this.hands.yaw : host.yaw, title: this.title, tall, camera, mine, host, people: this.bodies, calm: this.patches.open, hot: this.patches.open || this.patches.hot, lead: leads && { x: leads[0], z: leads[1] } }, (x, y, z, into) => this.place.out(x, y + (host ? ground(host.x, host.z) : 0), z, into));
    this.slop.place(camera, innerWidth, pictureHeight());
    this.menu();
    this.hover(step, time);
    this.light(time, step);
    this.shadeUnder();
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
