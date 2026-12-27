/** The scene, the camera and everybody in it. */
import * as THREE from 'three';
import { Wardrobe } from '../../../render/bodies';
import { pictureHeight } from '../../../glass';
import type { Drawing } from '../../../render/drawing';
import { LitScene } from '../../../render/light';
import { detail, paint } from '../party/kit';
import type { Session } from '../../party/session';
import type { Body } from '../../party/types';
import { DAYS } from '../sim/evening';
import { DAY, standings, type Act, type Event, type World } from '../sim/world';
import { ground, PLACES } from '../sim/room';
import { Follow, HIGH } from '../../../render/follow';
import { settings } from '../../../settings';
import { lastTurn, turn, warm } from '../../../render/warm';
import { fadeTo, inWay } from '../../../render/makeway';
import { clearAisle, freeAisle } from './aisle';
import { HIDEABLE } from './part';
import { frameTable } from './framing';
import * as art from './art';
import { watch } from '../../../render/watch';
import { haze } from './haze';
import { Gates } from './rooms';
import { raiseCasino, WATCH_AT, WATCH_SIZE } from './casino';
import { Effects } from './effects';
import { Crown } from './crown';
import { props } from './props';
import { Finale } from './finale';
import { Stage, type Cast } from './stage';
import { Tonight } from './tonight';
import { flight } from '../flight';
import { evicted, hauled, held, PULLS, slams, THROWS } from '../sim/shark';
import type { Held } from '../games/roundtable';
import { GOLD, casino, SOFT } from './light';
import { screen } from '../screen';
import { babble } from '../people/feelings';
import { deeds, duty, stance } from './stances';
import { gaze, mood, stirs, weight, windfall as isWindfall } from './moods';
import { BARMAN, BOSS, Human, LOOKS, PAWN } from './people';
import { Regulars } from './regulars';
import { Tables } from './tables';
import { money } from '../money';
import { options } from '../options';

/** How near the camera people fade: on foot nobody's hat fills the picture, at a table the neighbours stay. And how tall they are. */
const WALKING = 1.2, SITTING = 0.6, TALL = 1.7;
const AT = new THREE.Vector3(), AWAY = new THREE.Vector3();
interface Coin { p: THREE.Vector3; v: THREE.Vector3; r: number; life: number; color: number; size: number }
const COINS = 420;
/** Milliseconds of work for each picture of the plaza: while somebody walks up, and when friends are inside already. */
const BRISK = 12, HURRY = 70, MOST = 150;
/** Milliseconds from one picture to the next. */
const CRAWL = 200;
const pace = () => new Promise<number>((done) => {
  // No pictures at all: nobody looks.
  const late = setTimeout(() => done(0), 3000);
  requestAnimationFrame((a) => requestAnimationFrame((b) => (clearTimeout(late), done(b - a))));
});
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const IN_VIEW = new THREE.Frustum(), SEEN = new THREE.Matrix4(), STANDING = new THREE.Sphere();

export class View {
  emote(id: number, n: number, lobby: boolean): void {
    if (lobby) this.stage?.emote(id, n);
    else this.people.get(id)?.human.play(n);
  }

  private wardrobe = new Wardrobe(['casino', 'guest', 'staff']);
  readonly scene = new LitScene({ ...casino }, this.wardrobe.signal);
  private counter?: THREE.Group;
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.05, 80);
  tables!: Tables;
  private people = new Map<number, { human: Human; look: number; name: string; wide: number; tag: THREE.Sprite; wave: THREE.Mesh }>();
  private staff: { human: Human; yaw: number; x: number; y: number; z: number; place: number; late: number }[] = [];
  private coins: Coin[] = [];
  /** Coins that fly in a moment. */
  private showers: { in: number; n: number; x: number; z: number; force: number }[] = [];
  private coinMesh: THREE.InstancedMesh;
  private effects = new Effects(this.scene);
  private tonight = new Tonight();
  private stage?: Stage;
  private finale?: Finale;
  /** How far the last wheel is made ahead: pictures until its next piece, and whether the card has it. */
  private ahead = { wait: 0, sent: false, gone: false };
  private clock = watch();
  private gates = new Gates();
  private mist!: ReturnType<typeof haze>;
  private crown = new Crown();
  private regulars: Regulars;
  private ring = { shape: new THREE.TorusGeometry(0.09, 0.02, 8, 24), paint: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6dff9a).multiplyScalar(1.8) }) };
  shake = 0;
  private bob = 0;
  private offset = new THREE.Vector2();
  private seatedness = 0;
  private lean = 0;
  private look = new THREE.Vector3();
  /** -1 to 1, where the mouse is while you sit. */
  private held = new Map<number, Held>();
  private showing?: Held;
  private glance = { x: 0, y: 0 };
  private floor = screen.getElementById('view')!;
  readonly mouse = { x: 0, y: 0 };

  constructor(private drawing: Drawing, readonly weak: boolean) {
    detail.low = weak;

    this.floor.addEventListener('pointermove', (e) => {
      this.glance.x = e.clientX * 2 / innerWidth - 1;
      this.glance.y = e.clientY * 2 / innerHeight - 1;
    });
    this.scene.background = new THREE.Color(0x0a0508);
    this.clock.root.position.copy(WATCH_AT);
    this.clock.root.scale.setScalar(WATCH_SIZE);
    this.scene.add(this.gates.root, this.clock.root, this.camera);
    this.scene.add(this.tonight.root, (this.regulars = new Regulars(weak, this.wardrobe)).root);

    this.coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 12), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.75, emissive: 0x332200 }), COINS);
    this.coinMesh.count = 0;
    this.coinMesh.setColorAt(0, new THREE.Color());
    this.coinMesh.frustumCulled = false;
    this.scene.add(this.coinMesh);
  }

  private *raise(): Generator<void> {
    const { weak } = this;
    this.scene.add((this.mist = haze(weak)).root);
    yield;
    this.scene.add((this.tables = new Tables(true)).root);
    yield;
    yield* this.tables.fill();
    this.scene.add(yield* raiseCasino(weak, this.tables));
    for (const [kind, scene] of this.tables.byKind) {
      if (!scene.staff) continue;
      const [style, centre, z, yaw, y] = scene.staff;
      const x = centre;
      const place = PLACES.findIndex((p) => p.kind === kind);
      const human = new Human(style, weak, this.wardrobe);
      human.root.position.set(x, y + ground(x, z), z);
      human.root.rotation.y = yaw;
      this.scene.add(human.root);
      this.staff.push({ human, yaw, x, y, z, place, late: 0 });
      yield;
    }
  }

  private gone = false;
  private shown = false;
  private raising = this.raise();
  /** Everything until the first picture, a little at a time, while another place is on the screen. */
  async prepare(cast: () => Cast, waited: () => boolean): Promise<void> {
    // Where a picture takes long, as long again for this, or it would never be done.
    const brisk = () => Math.max(waited() ? HURRY : BRISK, Math.min(lastTurn, MOST));
    const alive = () => !this.gone && !this.shown, { drawing, scene, camera } = this;
    // A machine that draws so slowly is done sooner in one go.
    if (!document.hidden && Math.min(await pace(), await pace()) > CRAWL) return;
    if (!alive()) return;
    let from = performance.now();
    while (!this.raising.next().done) {
      if (performance.now() - from < brisk()) continue;
      await turn();
      if (!alive()) return;
      from = performance.now();
    }
    this.frame(0.016, undefined, new Set(), 0, 0, cast(), false);
    await turn();
    // Without clothes and faces their shaders would be made in the first picture.
    const late = performance.now() + 3500;
    while (alive() && !this.wardrobe.ready && performance.now() < late) await turn();
    if (!alive()) return;
    this.frame(0.016, undefined, new Set(), 0, 0, cast(), false);
    await turn();
    if (!alive()) return;
    drawing.fit.prepare(scene);
    await turn();
    if (alive()) await warm(drawing.renderer, scene, camera, drawing.post?.scene, alive, undefined, brisk);
  }

  dispose(): void {
    this.gone = true;
    // A blink or a held object may already have left the scene.
    this.stage?.hide();
    this.finale?.hide();
    this.finale?.clear();
    this.ahead.gone = true;
    this.regulars.dispose();
    for (const { human } of this.staff) human.dispose();
    for (const { human } of this.people.values()) human.dispose();
    this.drawing.release(this.scene, this.crown.mesh, this.stage?.crown.mesh, this.effects.shoe, ...props());
    if (!this.people.size) {
      this.ring.shape.dispose();
      this.ring.paint.dispose();
    }
    this.scene.unload();
    this.wardrobe.dispose();
  }

  private stageLast(): Finale { return (this.finale ??= new Finale(this.scene, this.weak, this.wardrobe, (...a) => this.burst(...a))); }
  /** The last wheel and its people are built a piece at a time from the receipt before the last night on, and sent to the card. Its first picture then waits for nothing. */
  private readyLast(w: World): void {
    const soon = w.day === DAYS ? w.phase === 'day' || w.phase === 'last' : w.day === DAYS - 1 && w.phase === 'night';
    if (!soon) {
      if (this.ahead.sent && w.day < DAYS - 1) { this.ahead.sent = false; this.finale?.clear(); }
      return;
    }
    if (this.ahead.sent || w.dragging || this.ahead.wait-- > 0) return;
    this.ahead.wait = 8;
    if (!this.finale) return void this.stageLast();
    if (this.finale.expect(standings(w).filter((a) => !a.out).map((a) => ({ id: a.p < 0 ? 200 + a.look : a.p, look: a.look })))) return;
    this.ahead.sent = true;
    const { scene, drawing, finale } = this;
    // Only what is new, in the light of the whole room.
    const part = Object.create(scene, { traverse: { value: (f: (o: THREE.Object3D) => void) => { scene.traverse((o) => { if ((o as THREE.Light).isLight) f(o); }); finale.traverse(f); } } }) as THREE.Scene;
    void warm(drawing.renderer, part, this.camera, drawing.post?.scene, () => !this.ahead.gone).catch(() => undefined);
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
    const human = new Human(LOOKS[look % LOOKS.length], this.weak, this.wardrobe);
    let wide = 1;
    const map = paint(512, 96, (g, w, h) => { g.font = `54px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#180a0e'; g.strokeText(name, w / 2, h / 2); g.fillStyle = '#fff4dc'; g.fillText(name, w / 2, h / 2); wide = (g.measureText(name).width + 12) / w; });
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    tag.scale.set(1.28, 0.24, 1);
    const wave = new THREE.Mesh(this.ring.shape, this.ring.paint);
    this.scene.add(human.root, tag, wave);
    one = { human, look, name, wide, tag, wave };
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
    for (const [i, act, delay] of deeds(e, w)) if (i !== me) this.people.get(i)?.human.does(act, delay);
    for (const [i, feeling, seconds] of stirs(e, w)) this.people.get(i)?.human.feel(feeling, seconds);
    if (e.k === 'net' && isWindfall(w, e.p, e.pay - e.stake, e.stake)) this.staff.find((s) => s.place === e.s)?.human.feel('shock', 0.8);
    if (e.k === 'toast') this.staff.find((s) => s.human.s === BARMAN)?.human.does('cheer', 0.1);
    if (e.k === 'shove' && e.hit === me) this.shake = 0.5;
    if (e.k === 'throw' && at) {
      const from = new THREE.Vector3(at.x, at.y + 1.4, at.z);
      const hit = poses[e.hit];
      const to = hit ? new THREE.Vector3(hit.x, hit.y + 1.2, hit.z) : from.clone().add(new THREE.Vector3(Math.sin(at.yaw) * 9, -1.2, Math.cos(at.yaw) * 9));
      this.effects.throwShoe(from, to, flight(e, w.clock), !!hit);
      if (e.hit === me) this.shake = 0.6;
    }
    for (const scene of this.tables.list) scene.event?.(this, e, w, me, at);
    if (e.k === 'spill') this.burst(14, e.x, 1, e.z, 2.2);
    if (e.k === 'pick' && at) this.effects.float(`+${money(e.amt)}`, '#ffd23c', at.x, at.y + 1.6, at.z, false);
    if (e.k === 'golden') for (let i = 0; i < 12; i++) this.burst(12, (Math.random() - 0.5) * 24, 4.4, (Math.random() - 0.5) * 18, 1.4);
  }

  /** `talking` may also say how loud each one is, 0 to 1. */
  frame(dt: number, session: Session<World, Act, Event> | undefined, talking: { has(id: number): boolean; get?(id: number): number | undefined }, yaw: number, pitch: number, cast?: Cast, seen = true): void {
    // After a slow start the first picture is dated before the page was ready, and time going back throws every bone about.
    dt = Math.max(0, dt);
    const { scene, camera, drawing } = this;
    if (seen && !this.shown) {
      this.shown = true;
      // Nobody waits for ever: what is missing comes now.
      while (!this.raising.next().done);
    }
    if (seen) drawing.fit.update(scene, dt);
    camera.aspect = innerWidth / pictureHeight();
    const w = session?.world;
    if (cast) this.following = false;
    if (!cast || cast.last) this.stage?.hide();
    if (!cast?.last) this.finale?.hide();
    if (w) this.readyLast(w);
    if (w && session && !cast) {
      if (w.dragging) this.eviction(dt, w, session);
      else { this.filmed = undefined; this.watch(dt, w, session, yaw, pitch); }
      const mySeat = w.players[session.me]?.at ?? -1;
      const company = session.poses.flatMap((p, id) => !p || !w.players[id]?.here || w.players[id].at >= 0 ? [] : [{
        id, x: p.x, y: p.y + ground(p.x, p.z), z: p.z, yaw: p.yaw, aim: p.yaw, tilt: p.pitch,
        speed: Math.hypot(p.vx, p.vz), status: 'up', hiding: -1, emote: this.people.get(id)?.human.emote ?? 0,
      }]);
      w.players.forEach((p, i) => {
        const pose = session.poses[i];
        if (!p.here || !pose) return this.forget(i);
        const one = this.person(i, p.name, p.look);
        const mine = i === session.me;
        const seated = p.at >= 0;
        one.human.mood = mood(w, i);
        one.human.loud = talking.has(i) ? talking.get?.(i) ?? babble(w.clock + i) : 0;
        one.human.gazes = gaze(w, session.poses, i, talking, one.human.gaze);
        const y = pose.y + ground(pose.x, pose.z);
        one.human.root.position.set(pose.x, y, pose.z);
        one.human.live(dt, stance(w, i, pose, talking.has(i), one.human.gazes ? one.human.gaze : undefined), i, company);
        const inShot = seated && mySeat === p.at && this.tables.byKind.get(PLACES[p.at].kind)?.hide?.(pose, this.camera.position);
        // Nobody is seen from inside.
        const inside = Math.hypot(this.camera.position.x - pose.x, this.camera.position.z - pose.z) < (mine ? 0.6 : 1.05) && Math.abs(this.camera.position.y - y - 1.2) < 1;
        one.human.root.visible = (!mine || this.following || !!w.dragging) && !inShot && !inside;
        if (w.dragging) fadeTo(one.human.root, 1, 1);
        else if (one.human.root.visible && session) {
          const minePose = session.poses[session.me];
          fadeTo(one.human.root, minePose && inWay(one.human.root.position, this.camera.position, new THREE.Vector3(minePose.x, minePose.y + 1.2, minePose.z), 0.35, undefined, !mine && mySeat < 0 ? WALKING : SITTING, TALL) ? 0 : 1, dt);
        }
        one.tag.position.set(pose.x, y + (seated ? 1.95 : 2.12), pose.z);
        const away = this.camera.position.distanceTo(one.tag.position);
        one.tag.visible = !mine && !w.dragging && !inShot && away > 1.2 && !(p.at === mySeat && PLACES[mySeat]?.kind === 'poker' && w.tables[mySeat].poker?.hands.length);
        // No larger on the screen than from five metres.
        one.tag.scale.set(1.28, 0.24, 1).multiplyScalar(Math.min(1, away / 5));
        // At a table a narrow picture would cut a name off: it stays eight pixels inside the edge.
        if (seated && mySeat === p.at && one.tag.visible) {
          const at = AT.copy(one.tag.position).project(camera), half = one.wide * one.tag.scale.x / 2 / Math.max(0.1, AWAY.copy(one.tag.position).applyMatrix4(camera.matrixWorldInverse).z * -1) * camera.projectionMatrix.elements[0];
          const most = 1 - half - 16 / innerWidth;
          // Whoever sits beside me needs no name: it would float above the picture.
          if (Math.abs(at.y) > 0.86) one.tag.visible = false;
          else if (Math.abs(at.x) > most && Math.abs(at.x) < 1.5) { at.x = Math.sign(at.x) * most; one.tag.position.copy(at.unproject(camera)); }
        }
        one.wave.visible = !mine && talking.has(i);
        one.wave.position.set(pose.x, y + 2.35, pose.z);
        one.wave.lookAt(this.camera.position);
        one.wave.scale.setScalar(1 + Math.sin(performance.now() / 80) * 0.18);
      });
      for (const id of [...this.people.keys()]) if (!w.players[id]) this.forget(id);
      this.tables.frame(w, session.me);
      this.tonight.frame(w, session.poses, session.me);
      const gold = w.clock < w.golden;
      scene.ambient.color.lerp(new THREE.Color(gold ? 0xffb020 : 0xfff0de), 0.05);
      scene.ambient.intensity += ((gold ? GOLD : SOFT) - scene.ambient.intensity) * 0.05;
    } else {
      this.tables.frame(w ?? IDLE(performance.now() / 1000));
      this.tonight.frame();
      for (const { human, tag, wave } of this.people.values()) human.root.visible = tag.visible = wave.visible = false;
      if (cast?.last) this.stageLast().frame(dt, w!, cast.crew, cast.last.free, camera, cast.last.sign);
      else if (cast) (this.stage ??= new Stage(this.scene, this.weak, this.wardrobe)).frame(dt, cast, this.camera, this.mouse);
    }
    if (!calm.matches) this.mist.time.value += dt;
    const time = w?.clock ?? this.mist.time.value;
    // One minute on the wall for each minute on the HUD. In the lobby it is always five to.
    const left = !w || w.phase === 'lobby' ? 5 : w.phase === 'day' ? Math.ceil(Math.max(0, w.until - time) * 240 / DAY) : 0;
    this.gates.frame(dt, cast ? undefined : w);
    this.clock.tick(left * 60, time);
    // On the steps below it the clock would only show its lower half: it makes way for the salon, like the plants do.
    fadeTo(this.clock.root, cast || this.camera.position.distanceTo(WATCH_AT) > 5.6 ? 1 : 0, dt);
    this.staffFrame(dt, w, session?.poses, session?.me);
    this.crown.wear(w && !cast ? this.richest(w) : undefined);
    const seat = w?.players[session!.me]?.at ?? -1;
    this.regulars.frame(dt, cast ? undefined : w, this.camera.position, (at, pose) =>
      Math.hypot(pose.x - this.camera.position.x, pose.z - this.camera.position.z) < 1.05 ||
      (seat >= 0 && at === seat && !!this.tables.byKind.get(PLACES[seat].kind)?.hide?.(pose as Body, this.camera.position)));
    for (const guest of this.regulars.root.children) {
      const p = guest.position;
      p.y = ground(p.x, p.z);
    }
    this.makeWay(dt, w?.dragging ? undefined : session?.poses[session.me]);
    this.bits(dt);
    this.camera.updateProjectionMatrix();
    const at = !cast && w && session ? w.players[session.me]?.at : undefined;
    let prop = at === undefined ? undefined : this.held.get(at);
    if (!prop && at !== undefined && PLACES[at]) {
      prop = this.tables.byKind.get(PLACES[at].kind)?.held?.(this.floor, this.wardrobe);
      if (prop) this.held.set(at, prop);
    }
    if (this.showing !== prop) this.showing?.cancel();
    this.showing = prop;
    if (w && session) prop?.frame(this.camera, dt, w, session.me);
    this.camera.updateMatrixWorld();
    this.tables.chairs.sort(this.camera);
    const display = w && !cast && seat >= 0 ? this.tables.byKind.get(PLACES[seat].kind)?.counter?.(w, this.camera) : undefined;
    if (display !== this.counter) {
      // Keep both displays in the scene so leaving the casino releases their GPU resources.
      if (this.counter) this.counter.visible = false;
      this.counter = display;
      if (display) {
        display.visible = true;
        if (!display.parent) this.camera.add(display);
      }
    }
    // Specular highlights should glow on brass, never on a card or a face at arm’s length.
    const felt = !cast && seat >= 0 && ['blackjack', 'poker', 'roulette', 'craps'].includes(PLACES[seat].kind);
    scene.mood.glow = felt ? 1.15 : casino.glow;
    scene.mood.bloom = felt ? 0.48 : casino.bloom;
    if (seen) drawing.draw(scene, camera, performance.now() / 1000, { every: this.weak ? 6 : 1 });
  }

  /** The shark leaves his desk before midnight. */
  private stroll(dt: number, s: View['staff'][number], w?: World): boolean {
    const { root } = s.human, to = w?.shark ?? { x: s.x, z: s.z, yaw: s.yaw };
    const { x, z } = root.position, blend = w?.dragging ? 1 : 1 - Math.exp(-10 * dt);
    root.position.x += (to.x - x) * blend;
    root.position.z += (to.z - z) * blend;
    root.position.y += ((w?.shark ? ground(x, z) : s.y) - root.position.y) * blend;
    if (!w?.shark) return false;
    const pace = Math.max(dt, 1e-3);
    // Next to somebody who owes him he holds out his hand.
    if (w.dragging) {
      const t = hauled(w), out = evicted(w), steady = t < PULLS + 0.1 ? 0 : 1;
      if (t > THROWS - 0.1 && !this.flung) { this.flung = true; s.human.does('shove'); }
      s.human.live(dt, { now: w.clock, vx: (root.position.x - x) / pace * steady, vz: (root.position.z - z) / pace * steady, yaw: to.yaw, stiff: true, hold: out.some((p) => held(w, p.id)) ? out.length > 1 ? 'haul2' : 'haul' : undefined });
      s.human.mood = 'smug';
      return true;
    }
    this.flung = false;
    const owes = w.players[w.shark.to], waits = owes && Math.hypot(owes.x - w.shark.x, owes.z - w.shark.z) < 1.4;
    s.human.live(dt, { now: w.clock, vx: (root.position.x - x) / pace, vz: (root.position.z - z) / pace, yaw: to.yaw, pitch: waits ? 0.35 : 0, hold: waits ? 'owed' : undefined });
    s.human.mood = 'smug';
    return true;
  }

  private beat = 0;
  private staffFrame(dt: number, w?: World, poses?: Body[], viewer?: number): void {
    this.camera.updateMatrixWorld();
    IN_VIEW.setFromProjectionMatrix(SEEN.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    this.beat = (this.beat + 1) % 3;
    for (const [i, s] of this.staff.entries()) {
      if (s.human.s === BOSS && this.stroll(dt, s, w)) continue;
      // Out of the picture nobody has to move. Their shadow reaches a step further than they do.
      if (!IN_VIEW.intersectsSphere(STANDING.set(AT.set(s.x, s.y + ground(s.x, s.z) + 0.9, s.z), 2))) continue;
      // Across the house a third of the steps is plenty.
      s.late += dt;
      if (i % 3 !== this.beat && AT.distanceTo(this.camera.position) > 12) continue;
      const step = Math.min(0.1, s.late);
      s.late = 0;
      // They look at whoever is closest.
      let near = 6, guest: Body | undefined;
      poses?.forEach((p, i) => {
        const far = Math.hypot(p.x - s.x, p.z - s.z);
        if (!w!.players[i]?.here || far >= near) return;
        near = far;
        guest = p;
      });
      if (viewer !== undefined && w?.players[viewer]?.at === s.place && PLACES[s.place].kind === 'blackjack') guest = poses?.[viewer];
      s.human.gazes = !!guest;
      if (guest) s.human.gaze.set(guest.x, guest.y + 1.5, guest.z);
      // The shark enjoys a visit.
      s.human.mood = s.human.s === BOSS && near < 2.6 ? 'smug' : 'calm';
      s.human.live(step, duty(w, s.place, s.human.s === BOSS ? 'boss' : s.human.s === PAWN || s.human.s === BARMAN ? 'pawn' : 'dealer', s.yaw, guest && s.human.gaze));
    }
  }

  private flung = false;
  /** Which of the two pictures of an eviction is on. */
  private filmed?: string;
  /** Whoever is thrown out sees it from outside: along with them through the house, then from the alley. The others see it across the pit. */
  private eviction(dt: number, w: World, { me, poses }: Session<World, Act, Event>): void {
    const cam = this.camera, t = hauled(w), mine = w.players[me]?.short, him = w.shark ?? poses[me];
    const shot = !mine ? 'across' : t < (innerWidth < innerHeight ? 1.93 : 2.12) ? 'along' : 'alley', cut = t < 0.12 || this.filmed !== shot, tall = innerWidth < innerHeight;
    this.filmed = shot;
    this.following = false;
    this.lean = this.shake = 0;
    if (cam.view) cam.clearViewOffset();
    const eye = AT, at = AWAY;
    let half = 0.5;
    if (shot === 'along') {
      // Before their heels, low, as he pulls them away from us.
      const p = poses[me], dx = Math.sin(him.yaw), dz = Math.cos(him.yaw), back = tall ? 3.1 : 2.5, side = tall ? 0.3 : 0.7, on = tall ? 0.3 : 0.7;
      eye.set(p.x - dx * back - dz * side, 1.05, p.z - dz * back + dx * side);
      at.set(p.x + dx * on, tall ? 1.3 : 1.22, p.z + dz * on);
      half = tall ? 0.72 : 0.6;
    } else if (shot === 'alley') {
      eye.set(tall ? 15.05 : 16.2, 1.15, tall ? -12.85 : -12.9);
      at.set(14.25, tall ? 1.1 : 1, -10.2);
      half = tall ? 0.8 : 0.58;
      // Light falls out of the open door, so a dark face reads as well.
      this.scene.ambient.intensity = SOFT * 3;
    } else {
      eye.set(4.4, 2.2, -1.8);
      at.set(him.x, 1.25, him.z);
      half = tall ? 0.44 : 0.26;
    }
    const quick = cut || calm.matches ? 1 : 1 - Math.exp(-7 * dt);
    cam.position.lerp(eye, quick);
    this.look.lerp(at.sub(cam.position).normalize(), quick).normalize();
    cam.lookAt(eye.copy(cam.position).add(this.look));
    // The door shuts, and the picture shakes with it.
    const slam = mine && options.shake && !calm.matches ? Math.max(0, 1 - Math.abs(t - slams(evicted(w).length) - 0.26) / 0.16) : 0;
    if (slam) cam.rotateX(Math.sin(t * 90) * 0.012 * slam);
    cam.fov = 2 * Math.atan(half) * 180 / Math.PI;
  }

  private follow = new Follow();
  private following = false;
  private hideables: THREE.Object3D[] = [];
  private wayside = new Map<THREE.Object3D, { at: THREE.Vector3; box: THREE.Box3 }>();

  /** Plants, lamps and ornaments nearer than 60 cm, people within arm's reach while walking, and whatever stands between camera and player, fade out and come back softly. */
  private makeWay(dt: number, me?: { x: number; y: number; z: number }): void {
    if (!this.hideables.length) this.scene.traverse((obj) => { if (obj.name === HIDEABLE) this.hideables.push(obj); });
    const cam = this.camera.position, near = this.following ? WALKING : SITTING;
    const player = me ? new THREE.Vector3(me.x, me.y + 1.2, me.z) : cam;
    for (const obj of this.hideables) {
      let where = this.wayside.get(obj);
      // Measuring is dear. What is far away stays as it was measured.
      if (!where || where.box.distanceToPoint(cam) < 3) this.wayside.set(obj, where = { at: obj.getWorldPosition(new THREE.Vector3()), box: new THREE.Box3().setFromObject(obj) });
      const { at, box } = where;
      fadeTo(obj, me && inWay(at, cam, player, 0.4, box) ? 0 : 1, dt);
    }
    for (const s of this.staff) {
      fadeTo(s.human.root, me && inWay(s.human.root.position, cam, player, 0.35, undefined, near, TALL) ? 0 : 1, dt);
    }
    for (const guest of this.regulars.root.children) {
      if (!guest.visible) continue;
      fadeTo(guest, me && inWay(guest.position, cam, player, 0.35, undefined, near, TALL) ? 0 : 1, dt);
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
    if (!place && !down && !settings.first) {
      this.follow.update(cam, { x: pose.x, y: pose.y + ground(pose.x, pose.z), z: pose.z, speed }, { yaw, pitch }, dt, clearAisle, !this.following);
      freeAisle(cam.position, pose);
      this.following = true;
      this.offset.set(0, 0);
      this.lean = this.shake = 0;
      cam.getWorldDirection(this.look);
      return;
    }
    this.following = false;
    this.bob += speed * dt * 2.3;
    this.lean += ((down ? 0.3 : 0) - this.lean) * (1 - Math.exp(-10 * dt));
    const eye = down ? 0.8 : HIGH - this.seatedness * 0.08;
    const want = new THREE.Vector3(pose.x, pose.y + eye + (options.shake ? Math.cos(this.bob) ** 2 * 0.03 * Math.min(1, speed / 4) : 0), pose.z);
    const framing = place && !down ? frameTable(place, want, this.tables.byKind.get(place.kind)!.camera, this.mouse, this.glance) : undefined;
    this.glance.x *= Math.exp(-3.2 * dt);
    this.glance.y *= Math.exp(-3.2 * dt);
    want.y += ground(pose.x, pose.z);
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
    const blend = 1 - Math.exp(-12 * dt);
    // Keep a neighbour in view to each side on a narrow phone. Seated cameras frame their own tables.
    const extra = THREE.MathUtils.clamp(2 * Math.atan(0.61 / cam.aspect) * 180 / Math.PI - 78, 18, 30);
    cam.fov += ((framing?.fov ?? this.follow.lens(cam.aspect, speed, dt, 0, extra)) - cam.fov) * blend;
    this.offset.lerp(new THREE.Vector2(framing?.dx, framing?.dy ?? (cam.aspect < 1 && !down ? innerHeight * 0.047 : 0)), blend);
    if (this.offset.lengthSq() > 1) cam.setViewOffset(innerWidth, innerHeight, this.offset.x, this.offset.y, innerWidth, innerHeight);
    else if (cam.view) cam.clearViewOffset();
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
