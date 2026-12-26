/** The scene, the camera and everybody in it. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { lightRoom } from './baked';
import { detail, paint } from '../party/kit';
import type { Session } from '../party/session';
import type { Body } from '../party/types';
import { DAY, standings, type Act, type Event, type World } from '../sim/world';
import { PLACES } from '../sim/room';
import { frameTable } from './framing';
import * as art from './art';
import { watch } from './watch';
import { haze } from './haze';
import { buildCasino } from './casino';
import { Effects } from './effects';
import { Crown } from './crown';
import { Stage, type Cast } from './stage';
import { Tonight } from './tonight';
import { flight } from '../flight';
import { GOLD, light, SOFT } from './light';
import { babble } from '../people/feelings';
import { deeds, duty, stance } from './stances';
import { gaze, mood, stirs, weight, windfall as isWindfall } from './moods';
import { OwnHands, PUSH } from './ownhands';
import { BARMAN, BOSS, Human, LOOKS, PAWN } from './people';
import { Regulars } from './regulars';
import { Tables } from './tables';
import { money } from '../money';
import { options } from '../options';

interface Coin { p: THREE.Vector3; v: THREE.Vector3; r: number; life: number; color: number; size: number }
const COINS = 420;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.05, 80);
  readonly tables: Tables;
  private composer?: EffectComposer;
  private people = new Map<number, { human: Human; look: number; name: string; tag: THREE.Sprite; wave: THREE.Mesh }>();
  private staff: { human: Human; yaw: number; x: number; y: number; z: number; place: number }[] = [];
  private coins: Coin[] = [];
  /** Coins that fly in a moment. */
  private showers: { in: number; n: number; x: number; z: number; force: number }[] = [];
  private coinMesh: THREE.InstancedMesh;
  private effects = new Effects(this.scene);
  private tonight = new Tonight();
  private stage?: Stage;
  private clock = watch();
  private mist: ReturnType<typeof haze>;
  private crown = new Crown();
  private regulars: Regulars;
  private ring = { shape: new THREE.TorusGeometry(0.09, 0.02, 8, 24), paint: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6dff9a).multiplyScalar(1.8) }) };
  private hands: OwnHands;
  /** The last push was a throw, with one hand. */
  private throws = false;
  private shove = 0;
  shake = 0;
  private bob = 0;
  private offset = new THREE.Vector2();
  private seatedness = 0;
  private lean = 0;
  private hemi: THREE.HemisphereLight;
  private look = new THREE.Vector3();
  /** -1 to 1, where the mouse is while you sit. */
  readonly mouse = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, readonly weak: boolean) {
    detail.low = weak;
    this.tables = new Tables();
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: weak, powerPreference: 'high-performance' }));
    r.info.autoReset = false;
    r.shadowMap.enabled = !weak;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    this.scene.background = new THREE.Color(0x0a0508);
    this.scene.fog = new THREE.FogExp2(0x3c2433, 0.021);
    this.hemi = light(this.scene, r, weak);
    this.mist = haze(weak);
    this.clock.root.position.set(0, 3.53, 2.55);
    this.scene.add(this.mist.root, this.clock.root, buildCasino(weak, this.tables.list), this.tables.root, this.tables.sideRoot, this.camera);
    this.scene.add(this.tonight.root, (this.regulars = new Regulars(weak)).root);
    this.camera.add((this.hands = new OwnHands(weak)));

    for (const [kind, scene] of this.tables.byKind) {
      if (!scene.staff) continue;
      const [style, x, z, yaw, y] = scene.staff;
      const place = PLACES.findIndex((p) => p.kind === kind);
      const human = new Human(style, weak);
      human.root.position.set(x, y, z);
      human.root.rotation.y = yaw;
      this.scene.add(human.root);
      this.staff.push({ human, yaw, x, y, z, place });
    }

    this.coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 12), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.75, emissive: 0x332200 }), COINS);
    this.coinMesh.count = 0;
    this.coinMesh.setColorAt(0, new THREE.Color());
    this.coinMesh.frustumCulled = false;
    this.scene.add(this.coinMesh);

    if (!weak) {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(r, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.26, 0.38, 1.25));
      this.composer.addPass(new OutputPass());
    }
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('mousemove', (e) => { this.mouse.x = (e.clientX / innerWidth) * 2 - 1; this.mouse.y = (e.clientY / innerHeight) * 2 - 1; });
  }

  /** Fewer pixels when the graphics card cannot keep up. */
  private scale = 1;
  private slow = 0;
  private pace(dt: number): void {
    if (document.hidden || dt > 0.2) return;
    this.slow += dt > 1 / 45 ? 1 : dt < 1 / 56 ? -1 : 0;
    this.slow = Math.max(-600, this.slow);
    if (this.slow > 50 && this.scale > 0.5) { this.scale -= 0.12; this.slow = 0; this.resize(); }
    else if (this.slow <= -600 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.06); this.slow = 0; this.resize(); }
  }
  private resize(): void {
    const ratio = Math.min(devicePixelRatio, this.weak ? 1.5 : 2) * this.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
  }

  /** Whoever leads now, a friend or a guest of the house. */
  private richest(w: World): Human | undefined {
    if (w.phase !== 'day' && w.phase !== 'last') return;
    const [a, b] = standings(w);
    return !a || a.worth === b?.worth ? undefined : a.p >= 0 ? this.people.get(a.p)?.human : this.regulars.human(a.look);
  }
  private person(id: number, name: string, look: number) {
    let one = this.people.get(id);
    if (one && one.look === look && one.name === name) return one;
    if (one) this.forget(id);
    const human = new Human(LOOKS[look % LOOKS.length], this.weak);
    const map = paint(512, 96, (g, w, h) => { g.font = `54px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#180a0e'; g.strokeText(name, w / 2, h / 2); g.fillStyle = '#fff4dc'; g.fillText(name, w / 2, h / 2); });
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    tag.scale.set(1.28, 0.24, 1);
    const wave = new THREE.Mesh(this.ring.shape, this.ring.paint);
    this.scene.add(human.root, tag, wave);
    one = { human, look, name, tag, wave };
    this.people.set(id, one);
    return one;
  }
  private forget(id: number): void {
    const one = this.people.get(id);
    if (!one) return;
    this.scene.remove(one.human.root, one.tag, one.wave);
    one.human.dispose();
    one.tag.material.map?.dispose();
    one.tag.material.dispose();
    this.people.delete(id);
  }

  burst(n: number, x: number, y: number, z: number, force: number, color?: number): void {
    for (let i = 0; i < n && this.coins.length < COINS; i++) {
      const a = Math.random() * 6.28, f = Math.random() * force;
      this.coins.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.cos(a) * f, force * (0.7 + Math.random() * 0.8), Math.sin(a) * f), r: Math.random() * 9, life: 1.5 + Math.random(), color: color ?? (Math.random() < 0.7 ? 0xffc23a : 0xffe9a0), size: 0.7 + Math.random() * 0.8 });
    }
  }

  event(e: Event, w: World, poses: Body[], me: number): void {
    const at = 'p' in e ? poses[e.p] : undefined;
    if (e.k === 'net' && at) {
      const net = e.pay - e.stake;
      const share = weight(w, e.p, net);
      const place = PLACES[e.s];
      if (net > 0) {
        // A windfall showers the whole table, small wins make a quick flick of coins.
        const windfall = isWindfall(w, e.p, net, e.stake);
        // From the rail in front of the winner, once everybody has seen what won.
        const dx = place.x - at.x, dz = place.z - at.z, reach = Math.min(0.5, 0.7 / (Math.hypot(dx, dz) || 1));
        this.showers.push({ in: 0.35, n: Math.min(130, (windfall ? 48 : 12) + Math.round(share * 90)), x: at.x + dx * reach, z: at.z + dz * reach, force: windfall ? 3.65 : 2.6 });
      }
      if (e.p !== me) this.effects.float(`${net > 0 ? '+' : ''}${money(net)}`, net > 0 ? '#ffd23c' : net < 0 ? '#ff5a5a' : '#ffffff', at.x, at.y + 2.55, at.z, share > 0.3);
    }
    for (const [i, act, delay] of deeds(e, w)) if (i === me) this.hands.does(act, delay); else this.people.get(i)?.human.does(act, delay);
    for (const [i, feeling, seconds] of stirs(e, w)) this.people.get(i)?.human.feel(feeling, seconds);
    if (e.k === 'net' && isWindfall(w, e.p, e.pay - e.stake, e.stake)) this.staff.find((s) => s.place === e.s)?.human.feel('shock', 0.8);
    if (e.k === 'shove') { if (e.p === me) { this.shove = PUSH; this.throws = false; } if (e.hit === me) this.shake = 0.5; }
    if (e.k === 'throw' && at) {
      const from = new THREE.Vector3(at.x, at.y + 1.4, at.z);
      const hit = poses[e.hit];
      const to = hit ? new THREE.Vector3(hit.x, hit.y + 1.2, hit.z) : from.clone().add(new THREE.Vector3(Math.sin(at.yaw) * 9, -1.2, Math.cos(at.yaw) * 9));
      this.effects.throwShoe(from, to, flight(e, w.clock), !!hit);
      if (e.p === me) { this.shove = PUSH; this.throws = true; }
      if (e.hit === me) this.shake = 0.6;
    }
    for (const scene of this.tables.list) scene.event?.(this, e, w, me, at);
    if (e.k === 'spill') this.burst(14, e.x, 1, e.z, 2.2);
    if (e.k === 'pick' && at) this.effects.float(`+${money(e.amt)}`, '#ffd23c', at.x, at.y + 1.6, at.z, false);
    if (e.k === 'golden') for (let i = 0; i < 12; i++) this.burst(12, (Math.random() - 0.5) * 24, 4.4, (Math.random() - 0.5) * 18, 1.4);
  }

  /** `talking` may also say how loud each one is, 0 to 1. */
  frame(dt: number, session: Session<World, Act, Event> | undefined, talking: { has(id: number): boolean; get?(id: number): number | undefined }, yaw: number, pitch: number, cast?: Cast): void {
    // After a slow start the first picture is dated before the page was ready, and time going back throws every bone about.
    dt = Math.max(0, dt);
    this.pace(dt);
    this.renderer.toneMappingExposure = 1.12 * options.bright;
    const w = session?.world;
    if (!cast) this.stage?.hide();
    if (w && session && !cast) {
      const mySeat = w.players[session.me]?.at ?? -1;
      w.players.forEach((p, i) => {
        const pose = session.poses[i];
        if (!p.here || !pose) return this.forget(i);
        const one = this.person(i, p.name, p.look);
        const mine = i === session.me;
        const seated = p.at >= 0;
        one.human.mood = mood(w, i);
        one.human.loud = talking.has(i) ? talking.get?.(i) ?? babble(w.clock + i) : 0;
        one.human.gazes = gaze(w, session.poses, i, talking, one.human.gaze);
        one.human.root.position.set(pose.x, pose.y, pose.z);
        one.human.live(dt, stance(w, i, pose, talking.has(i), one.human.gazes ? one.human.gaze : undefined));
        const inShot = seated && mySeat === p.at && this.tables.byKind.get(PLACES[p.at].kind)?.hide?.(pose, this.camera.position);
        // Nobody is seen from inside.
        const inside = Math.hypot(this.camera.position.x - pose.x, this.camera.position.z - pose.z) < 0.6 && Math.abs(this.camera.position.y - pose.y - 1.2) < 1;
        one.human.root.visible = !mine && !inShot && !inside;
        one.tag.position.set(pose.x, pose.y + (seated ? 1.95 : 2.12), pose.z);
        const away = this.camera.position.distanceTo(one.tag.position);
        one.tag.visible = !mine && !inShot && away > 1.2;
        // No larger on the screen than from five metres.
        one.tag.scale.set(1.28, 0.24, 1).multiplyScalar(Math.min(1, away / 5));
        one.wave.visible = !mine && talking.has(i);
        one.wave.position.set(pose.x, pose.y + 2.35, pose.z);
        one.wave.lookAt(this.camera.position);
        one.wave.scale.setScalar(1 + Math.sin(performance.now() / 80) * 0.18);
      });
      for (const id of [...this.people.keys()]) if (!w.players[id]) this.forget(id);
      this.tables.frame(w);
      this.tonight.frame(w, session.poses, session.me);
      this.watch(dt, w, session, yaw, pitch);
      const gold = w.clock < w.golden;
      this.hemi.color.lerp(new THREE.Color(gold ? 0xffb020 : 0xfff0de), 0.05);
      this.hemi.intensity += ((gold ? GOLD : SOFT) - this.hemi.intensity) * 0.05;
    } else {
      this.tables.frame(w ?? IDLE(performance.now() / 1000));
      this.tonight.frame();
      for (const { human, tag, wave } of this.people.values()) human.root.visible = tag.visible = wave.visible = false;
      this.hands.visible = false;
      if (cast) (this.stage ??= new Stage(this.scene, this.weak)).frame(dt, cast, this.camera, this.mouse);
    }
    if (!calm.matches) this.mist.time.value += dt;
    const time = w?.clock ?? this.mist.time.value;
    // One minute on the wall for each minute on the HUD. In the lobby it is always five to.
    const left = !w || w.phase === 'lobby' ? 5 : w.phase === 'day' ? Math.ceil(Math.max(0, w.until - time) * 240 / DAY) : 0;
    this.clock.tick(left * 60, time);
    this.staffFrame(dt, w, session?.poses);
    this.crown.wear(w && !cast ? this.richest(w) : undefined);
    const seat = w?.players[session!.me]?.at ?? -1;
    this.regulars.frame(dt, cast ? undefined : w, this.camera.position, (at, pose) => seat >= 0 && at === seat && !!this.tables.byKind.get(PLACES[seat].kind)?.hide?.(pose as Body, this.camera.position));
    this.bits(dt);
    this.camera.updateProjectionMatrix();
    lightRoom(this.scene);
    this.renderer.info.reset();
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  /** The shark leaves his desk before midnight. */
  private stroll(dt: number, s: View['staff'][number], w?: World): boolean {
    const { root } = s.human, to = w?.shark ?? { x: s.x, z: s.z, yaw: s.yaw };
    const { x, z } = root.position, blend = 1 - Math.exp(-10 * dt);
    root.position.x += (to.x - x) * blend;
    root.position.z += (to.z - z) * blend;
    root.position.y += ((w?.shark ? 0 : s.y) - root.position.y) * blend;
    if (!w?.shark) return false;
    const pace = Math.max(dt, 1e-3);
    // Next to somebody who owes him he holds out his hand.
    const owes = w.players[w.shark.to], waits = owes && Math.hypot(owes.x - w.shark.x, owes.z - w.shark.z) < 1.4;
    s.human.live(dt, { now: w.clock, vx: (root.position.x - x) / pace, vz: (root.position.z - z) / pace, yaw: to.yaw, pitch: waits ? 0.35 : 0, hold: waits ? 'owed' : undefined });
    s.human.mood = 'smug';
    return true;
  }

  private staffFrame(dt: number, w?: World, poses?: Body[]): void {
    for (const s of this.staff) {
      if (s.human.s === BOSS && this.stroll(dt, s, w)) continue;
      // They look at whoever is closest.
      let near = 6, guest: Body | undefined;
      poses?.forEach((p, i) => {
        const far = Math.hypot(p.x - s.x, p.z - s.z);
        if (!w!.players[i]?.here || far >= near) return;
        near = far;
        guest = p;
      });
      s.human.gazes = !!guest;
      if (guest) s.human.gaze.set(guest.x, guest.y + 1.5, guest.z);
      // The shark enjoys a visit.
      s.human.mood = s.human.s === BOSS && near < 2.6 ? 'smug' : 'calm';
      s.human.live(dt, duty(w, s.place, s.human.s === BOSS ? 'boss' : s.human.s === PAWN || s.human.s === BARMAN ? 'pawn' : 'dealer', s.yaw, guest && s.human.gaze));
    }
  }

  private watch(dt: number, w: World, session: Session<World, Act, Event>, yaw: number, pitch: number): void {
    const p = w.players[session.me], pose = session.poses[session.me];
    if (!p || !pose) return;
    const cam = this.camera;
    const place = PLACES[p.at];
    const down = w.clock < p.down;
    this.seatedness += ((place ? 1 : 0) - this.seatedness) * (1 - Math.exp(-9 * dt));
    const speed = place ? 0 : Math.hypot(pose.vx, pose.vz);
    this.bob += speed * dt * 2.3;
    this.lean += ((down ? 0.3 : 0) - this.lean) * (1 - Math.exp(-10 * dt));
    const eye = down ? 0.8 : 1.6 - this.seatedness * 0.02;
    const want = new THREE.Vector3(pose.x, pose.y + eye + Math.cos(this.bob) ** 2 * 0.03 * Math.min(1, speed / 4), pose.z);
    const framing = place && !down ? frameTable(place, want, this.tables.byKind.get(place.kind)!.camera, this.mouse) : undefined;
    // Following on foot is exact. Sitting down and falling glide.
    const glide = place || down || this.seatedness > 0.05 ? 1 - Math.exp(-13 * dt) : 1;
    cam.position.lerp(want, cam.position.distanceTo(want) > 4 ? 1 : glide);
    const flat = Math.cos(pitch);
    const ahead = new THREE.Vector3(cam.position.x + Math.sin(yaw) * flat, cam.position.y - Math.sin(pitch), cam.position.z + Math.cos(yaw) * flat);
    const dir = framing?.dir ?? ahead.sub(cam.position).normalize();
    if (this.seatedness > 0.02) this.look.lerp(dir, 1 - Math.exp(-11 * dt)).normalize();
    else this.look.copy(dir);
    cam.lookAt(cam.position.clone().add(this.look));
    if (this.lean > 0.002) cam.rotateZ(this.lean);
    this.shake = Math.max(0, this.shake - dt);
    if (this.shake && options.shake) { cam.rotateX((Math.random() - 0.5) * 0.09 * this.shake); cam.rotateZ((Math.random() - 0.5) * 0.12 * this.shake); }
    const tall = innerWidth < innerHeight;
    const blend = 1 - Math.exp(-12 * dt);
    cam.fov += ((framing?.fov ?? (tall ? 88 : 74) * options.wide) + Math.max(0, speed - 5) * 1.6 - cam.fov) * blend;
    this.offset.lerp(new THREE.Vector2(framing?.dx, framing?.dy), blend);
    if (this.offset.lengthSq() > 1) cam.setViewOffset(innerWidth, innerHeight, this.offset.x, this.offset.y, innerWidth, innerHeight);
    else if (cam.view) cam.clearViewOffset();

    this.hands.wear(LOOKS[p.look % LOOKS.length].key);
    this.shove = Math.max(0, this.shove - dt);
    this.hands.visible = true;
    const high = Math.tan((cam.fov * Math.PI) / 360), px = (2 * high) / innerHeight;
    this.hands.frame(dt, { step: this.bob, walk: Math.min(1, speed / 4), run: Math.max(0, Math.min(1, (speed - 4.8) / 1.6)), rise: place ? 0 : pose.vy, seated: this.seatedness, since: PUSH - this.shove, throws: this.throws, carries: w.tonight.parcel?.by === session.me, yaw, pitch, clock: w.clock, tall, down: Math.max(0, p.down - w.clock), view: high, aside: this.offset.x * px, up: -this.offset.y * px });
  }

  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private bits(dt: number): void {
    const c = new THREE.Color(), s = new THREE.Vector3();
    this.showers = this.showers.filter((s) => (s.in -= dt) > 0 || void this.burst(s.n, s.x, 1.05, s.z, s.force));
    this.coins = this.coins.filter((k) => (k.life -= dt) > 0);
    this.coins.forEach((k, i) => {
      k.v.y -= 9 * dt;
      k.p.addScaledVector(k.v, dt);
      if (k.p.y < 0.02) { k.p.y = 0.02; k.v.y *= -0.35; k.v.x *= 0.6; k.v.z *= 0.6; }
      this.coinMesh.setMatrixAt(i, this.m.compose(k.p, this.q.setFromEuler(this.e.set(k.r + k.life * 9, k.r, k.life * 7)), s.setScalar(Math.min(1, k.life * 3) * k.size)));
      this.coinMesh.setColorAt(i, c.setHex(k.color));
    });
    this.coinMesh.count = this.coins.length;
    this.coinMesh.instanceMatrix.needsUpdate = true;
    if (this.coinMesh.instanceColor) this.coinMesh.instanceColor.needsUpdate = true;
    this.effects.frame(dt);
  }
}

/** Behind the menu the machines stand still, but the shark swims. */
let idle: World | undefined;
const IDLE = (clock: number): World => {
  idle ??= { players: [], tables: PLACES.map(() => ({ phase: 'open', since: 0, until: 0, bets: [], result: [] })) } as unknown as World;
  idle.clock = clock;
  return idle;
};
