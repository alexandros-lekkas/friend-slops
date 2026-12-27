import { ConeGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, RingGeometry, SphereGeometry, Vector3, CircleGeometry, type Object3D, type PerspectiveCamera } from 'three';
import { look, Particles, Shape } from '../../render/particles';
import type { LitScene } from '../../render/light';
import type { Actor } from '../../render/stage';
import { swaying } from '../../settings';
import type { Anchors, Props } from '../game';
import { food, pan } from './food';
import { gull } from './gulls';
import { braced, down, FALL, goal, GULLS, heel, held, LENGTH, next, panAt, STATIONS, surge, sweep, wave, type Event, type Kind, type World } from './rules';
import { sea } from './sea';
import { ship } from './ship';
import './style.css';

const { sin, cos, PI, min, max, exp, abs, hypot, atan2 } = Math;
const TAU = PI * 2;
const pictogram = (kind: Kind) => kind === 'tomato'
  ? '<svg viewBox="0 0 64 52" role="img" aria-label="Tomato"><path fill="#d8432c" d="M32 12C8 3 3 44 27 47c30 9 38-36 13-35z"/><path fill="#4f8a3a" d="m31 19-14-9 13 1 3-11 4 11 13-1-13 10z"/></svg>'
  : '<svg viewBox="0 0 64 52" role="img" aria-label="Fish"><path fill="#4d99ad" d="M11 25C24 5 44 9 50 24l12-12v28L50 29c-12 16-30 14-39-4"/><circle cx="23" cy="22" r="3.500" fill="#17262c"/></svg>';
const DISH = '<svg viewBox="0 0 34 24" aria-hidden="true"><path d="M3 19h28" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M6 16a11 11 0 0 1 22 0zM17 2v3" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

const STEAM = look(Shape.puff, '#f3ead8', { alpha: 0.4, life: [0.9, 1.7], size: [0.12, 0.24], grow: 3.4, drag: 1.1, gravity: -1.1 });
const SPRAY = look(Shape.puff, '#e3f3f0', { alpha: 0.6, life: [0.5, 1], size: [0.14, 0.32], grow: 2.4, drag: 1.4, gravity: 6 });
const DROP = look(Shape.drop, '#c8ecec', { alpha: 0.95, life: [0.6, 1.1], size: [0.012, 0.03], gravity: 13, drag: 0.3, stretch: 0.45 });
const CRUMB: Record<Kind, ReturnType<typeof look>[]> = {
  tomato: ['#e2492a', '#f0705a', '#4f8a3a'].map((c) => look(Shape.chip, c, { life: [0.5, 1], size: [0.03, 0.075], gravity: 13, drag: 0.5, spin: 9 })),
  fish: ['#6fb0be', '#f3c0a6', '#dfe9dc'].map((c) => look(Shape.chip, c, { life: [0.5, 1], size: [0.03, 0.075], gravity: 13, drag: 0.5, spin: 9 })),
};
const STAR = look(Shape.burst, '#fff3c4', { bright: 1.05, life: [0.18, 0.24], size: [0.4, 0.5], grow: 1.5, glow: 0.4, lit: 0 });
const GOLD = look(Shape.glow, '#ffd36b', { bright: 1.5, life: [0.4, 0.9], size: [0.05, 0.1], grow: 0.4, glow: 1, lit: 0, drag: 1.5, gravity: -0.5 });

/** A puddle has no compass-drawn edge. */
function splat() {
  const geo = new CircleGeometry(1, 60).rotateX(-PI / 2), at = geo.attributes.position;
  for (let i = 1; i < at.count; i++) { const a = atan2(at.getX(i), at.getZ(i)), r = 0.82 + sin(a * 3 + 1) * 0.1 + sin(a * 5) * 0.07 + sin(a * 8 + 2) * 0.04; at.setXYZ(i, sin(a) * r, 0, cos(a) * r); }
  return geo;
}
let now: World | undefined, stage = true, fx: ReturnType<typeof effects> | undefined;
/** The clock of the ship, which also rolls while everybody waits for the round. */
let ship0 = 0;

function effects(scene: LitScene) {
  const dots = new Particles();
  dots.ambient.setRGB(0.85, 0.85, 0.8); dots.lamps = scene.lights; scene.add(dots.mesh);
  const crown = (l: ReturnType<typeof look>, n: number, x: number, y: number, z: number, out: number, up: number, vx = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i + Math.random()) / n * TAU, k = 0.4 + Math.random() * 0.8;
      dots.spawn(l, x + sin(a) * 0.08, y, z + cos(a) * 0.08, sin(a) * out * k + vx, up * (0.4 + Math.random() * 0.8), cos(a) * out * k, 1, 0.02);
    }
  };
  return { dots, crown };
}
/** What came of it, to see. */
export function tell(e: Event): void {
  if (!fx) return;
  const { crown, dots } = fx, { x, z } = e;
  if (e.k === 'chop') { const { x, z } = STATIONS.chop; for (const c of CRUMB[e.kind!]) crown(c, 4, x + 0.5, 1.35, z, 1.6, 3); }
  if (e.k === 'splat') { dots.spawn(STAR, x, 1.75, z); for (const c of CRUMB[e.kind!]) crown(c, 6, x, 1.7, z, 2.4, 2.6); crown(DROP, 8, x, 1.7, z, 2, 2); }
  if (e.k === 'cook') crown(STEAM, 7, STATIONS.cook.x, 1.7, z, 0.9, 1.6);
  if (e.k === 'ready') { crown(STEAM, 8, x, 1.75, z, 0.8, 2); crown(GOLD, 9, x, 1.75, z, 1.2, 1.6); }
  if (e.k === 'serve') { crown(GOLD, 12, x, 2, z + 0.5, 1.8, 2.2); for (const c of CRUMB[e.kind!]) crown(c, 3, x, 1.9, z + 0.5, 1.6, 2.4); }
  if (e.k === 'pan') { dots.spawn(STAR, x, 0.35, z); crown(GOLD, 4, x, 0.3, z, 2, 1.4); }
  if (e.k === 'fall') crown(SPRAY, 4, x, 0.15, z, 1.4, 1);
  if (e.k === 'wave') {
    const way = e.way!;
    // In through the portholes on the low side, and over the sill.
    for (const p of [-3.55, 0.62, 4.35]) { crown(SPRAY, 14, way * 5.7, 2.1, p, 1.5, 2, -way * 5); crown(DROP, 26, way * 5.7, 2.1, p, 1.7, 3.2, -way * 5.5); }
    for (const p of [-2, 0, 2]) for (let i = 0; i < 16; i++) dots.spawn(i % 3 ? DROP : SPRAY, p + Math.random() * 1.6 - 0.8, 1.5 + Math.random(), -5.6, way * 1.5, 1.5 + Math.random() * 3, 3 + Math.random() * 3.5, 1.2, 0.02);
  }
}

/** Both hands on the counter, dinner over the head, or no hold on anything. */
export function hands(w: World, id: number, time: number, { arms }: { arms: (side: number, lift: number, spread: number, bend: number) => void }): void {
  const p = w.players[id], s = w.state, big = surge(w.clock), f = held(w, id), fallen = w.clock - s.fell[id], busy = s.cooldown[id] - w.clock;
  for (const side of [0, 1]) {
    const out = side ? 1 : -1;
    if (fallen < FALL) arms(side, -2.5 + sin(time * 21 + side * 2) * 0.6, out * (0.8 + sin(time * 16) * 0.3), -0.3);
    else if (side && f) arms(1, -2.72 + sin(time * 5 + id) * 0.05, 0.28, -0.35);
    else if (big && big.t > -1.2 && big.t < 1.2 && braced(p)) arms(side, -1.45, out * 0.16, -0.12);
    else if (big && big.t < 0.1 && big.t > -1.2) arms(side, -1.2 + sin(time * 14 + side * 3) * 0.35, out * 1, -0.2);
    else if (side && busy > 0 && hypot(p.x - STATIONS.chop.x, p.z - STATIONS.chop.z) < 1.6) arms(1, -2.1 + (1 - busy / 0.24) * 1.3, 0.1, -0.2);
  }
}
/** Whoever is swept off their feet goes on running, on their back. */
export function legs(id: number, runner: object): void {
  if (now && !stage && down(now, id)) Object.assign(runner, { speed: 6.5, grounded: true });
}

const Q = new Quaternion(), T = new Quaternion(), AXIS = new Vector3(), V = new Vector3();
const lean = () => heel(ship0) * (swaying() ? 1 : 0.35);

/** The eye keeps level, as eyes do, and the ship goes round it. */
export function level(_scene: LitScene, camera: PerspectiveCamera): Props<World> {
  return {
    press() {},
    frame(s) { stage = !s; now = s?.world; return undefined; },
    pose(actor: Actor, id: number) {
      actor.person.root.rotation.set(0, 0, 0);
      const big = surge(ship0);
      actor.mood.scared = !stage && big && big.t < 1.3 ? 1 : 0;
      if (id) return;
      const tilt = lean() * 0.85;
      AXIS.set(0, 0, 1).applyQuaternion(Q.copy(camera.quaternion).invert());
      camera.rotateZ(tilt * AXIS.z); camera.rotateX(tilt * AXIS.x * 0.3);
      camera.updateMatrixWorld();
    },
  };
}
const rootOf = (o: Object3D, scene: Object3D) => { let r = o; while (r.parent && r.parent !== scene) r = r.parent; return r; };

export const scene = (scene: LitScene, signal: AbortSignal) => {
  const { root, swings, lamps, pots, flags, knife } = ship(), water = sea(), birds = [0, 1, 2].map(gull);
  scene.add(root, water);
  birds.forEach((b, i) => { b.position.set(GULLS[i], 1.11, -5.32); b.scale.setScalar(0.92); root.add(b); });
  fx = effects(scene);
  scene.lights.forEach((l, i) => { l.color.set(i > 2 ? '#ff8a3a' : '#ffdcae'); });
  const pans = Array.from({ length: 3 }, () => { const p = pan(0.46); root.add(p); return p; });
  // Whatever fell out of its crate rolls about. It trips nobody, so it is only drawn.
  const loose = Array.from({ length: 9 }, (_, i) => {
    const mesh = new Mesh(new SphereGeometry([0.13, 0.1, 0.16][i % 3], 14, 10), new MeshStandardMaterial({ color: ['#f0922d', '#f6d743', '#d9a05a'][i % 3], roughness: 0.6 }));
    mesh.castShadow = true; root.add(mesh);
    return { mesh, r: [0.13, 0.1, 0.16][i % 3], x: sin(i * 7) * 3, v: 0, z: -2.9 + i * 0.86 + sin(i * 5) * 0.3, end: 3.45 + (i * 0.37) % 0.7 };
  });
  // Water on the deck, always on the low side.
  const puddle = new Mesh(splat().rotateX(-PI / 2), new MeshStandardMaterial({ color: '#9fd0d0', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false }));
  puddle.position.y = 0.03; puddle.receiveShadow = true; root.add(puddle);
  let wet = 0, slosh = 0;
  const yellow = new MeshBasicMaterial({ color: '#ffd23e' }), arrow = new Mesh(new ConeGeometry(0.17, 0.32, 24), yellow), ring = new Mesh(new RingGeometry(0.62, 0.72, 40).rotateX(-PI / 2), new MeshBasicMaterial({ color: '#ffd23e', transparent: true, opacity: 0.75, depthWrite: false }));
  arrow.rotation.x = PI;
  // At your feet, the way there.
  const pointer = new Mesh(new ConeGeometry(0.2, 0.42, 3).rotateX(PI / 2).scale(1, 0.12, 1), yellow);
  root.add(arrow, ring, pointer);
  const models = new Map<number, { mesh: Mesh; key: string; size: number }>();
  const hud = document.createElement('div'); hud.className = 'galley-hud'; hud.hidden = true; document.body.append(hud);
  signal.addEventListener('abort', () => { hud.remove(); now = undefined; fx = undefined; }, { once: true });
  hud.innerHTML = `<time></time><span class="galley-count">${DISH}<b></b></span><span class="galley-orders"></span>`;
  const [time, count, orders] = [hud.querySelector('time')!, hud.querySelector('b')!, hud.querySelector<HTMLElement>('.galley-orders')!];
  let steam = 0, delivered = 0, wants = '', sway = 0, swayed = 0;

  return (w: World, dt: number, seconds: number, me: number, people: Anchors[]) => {
    const clock = ship0 = w.clock && w.clock < LENGTH ? w.clock : seconds % 9, s = w.state, playing = w.clock > 0 && w.clock < LENGTH;
    const tilt = lean(), big = surge(clock), wild = 0.75 + wave(w) * 0.18 + (big ? 0.5 * max(0, 1 - abs(big.t) / 1.5) : 0);
    water.frame(seconds, tilt, wild);
    // Hanging things overshoot.
    swayed += ((tilt - sway) * 34 - swayed * 2.1) * min(dt, 0.04); sway += swayed * min(dt, 0.04);
    for (const { hook, long, late } of swings) { hook.rotation.z = sway * (1.15 + late * 0.3) + sin(seconds * (3.1 - long * 0.6) + late * 9) * 0.035; hook.rotation.x = sin(seconds * 1.7 + late * 7) * 0.05; }
    flags.rotation.x = sin(seconds * 2.1) * 0.12 + 0.1; flags.rotation.z = sin(seconds * 1.3) * 0.012;
    lamps.forEach(({ hook, long }, i) => {
      V.set(0, -long - 0.12, 0).applyQuaternion(hook.quaternion).add(hook.position);
      const l = scene.lights[i]; if (l) { l.position.copy(V); l.intensity = (i === 2 ? 13 : 17) * (big && big.t > 0 && big.t < 0.7 ? 0.55 + 0.45 * abs(sin(seconds * 37)) : 1); }
    });
    if (scene.lights[3]) { scene.lights[3].position.set(3.7, 0.8, STATIONS.cook.z); scene.lights[3].intensity = 6 + sin(seconds * 9) * 0.8 + sin(seconds * 23) * 0.5; }

    pans.forEach((p, i) => {
      const at = panAt(clock, i), v = (panAt(clock + 0.05, i).x - at.x) / 0.05;
      p.visible = i < wave(w); p.position.set(at.x, 0.02, at.z); p.rotation.set(0, sin(clock * 0.9 + i) * 0.8 + i * 2 + at.x * 0.5, 0);
      if (p.visible && abs(v) > 3 && Math.random() < dt * 14) fx!.dots.spawn(SPRAY, at.x, 0.08, at.z, -v * 0.2, 0.5, 0, 0.35, 0.02);
    });
    for (const o of loose) {
      o.v += (tilt * 15 - o.v * 0.5) * dt; o.x += (o.v + sweep(clock) * 0.4) * dt;
      if (abs(o.x) > o.end) { o.x = Math.sign(o.x) * o.end; o.v *= -0.45; }
      o.mesh.position.set(o.x, o.r, o.z); o.mesh.rotation.z = -o.x / o.r;
    }
    wet += ((big && big.t > 0 ? 1 : 0.45) - wet) * (1 - exp(-dt * (big ? 4 : 0.4)));
    slosh += (tilt * 9 - slosh) * (1 - exp(-dt * 2.6));
    puddle.position.set(max(-2.9, min(2.9, slosh)), 0.03, 0.5); puddle.scale.set(0.9 + wet * 1.2 + abs(slosh) * 0.12, 1, 1.4 + wet * 2.6);

    // Gulls watch whoever carries what they want.
    birds.forEach((b, i) => {
      const kind = s.orders[i], meal = s.food.find((f) => f.stage === 4 && f.kind === kind && !f.cook), who = meal && (meal.holder >= 0 ? w.players[meal.holder] : meal);
      const to = who ?? w.players[i % max(1, w.players.length)], turn = to ? max(-1.1, min(1.1, atan2(to.x - GULLS[i], to.z + 5.3))) : 0;
      b.frame(kind, seconds, dt, w.clock ? w.clock - s.gulps[i] : 9, playing ? turn : sin(seconds * 0.6 + i) * 0.5, who ? max(0.3, 1 - hypot(who.x - GULLS[i], who.z + 4) / 6) : 0, big && big.t > 0.05 && big.t < 1.4 ? sin((big.t - 0.05) / 1.35 * PI) : 0, tilt);
    });

    // People stand up straight in a crooked room, or go down it.
    for (const p of w.players) {
      const hold = people[p.id];
      if (!hold?.chest.parent) continue;
      const who = rootOf(hold.chest, scene), fallen = w.clock - s.fell[p.id];
      if (w.clock && fallen < FALL) {
        const way = big ? big.way : Math.sign(p.vx) || 1, k = min(1, fallen / 0.14) * min(1, (FALL - fallen) / 0.22);
        Q.setFromAxisAngle(AXIS.set(0, 1, 0), way * PI / 2 + sin(fallen * 11 + p.id * 2) * 0.5);
        Q.multiply(T.setFromAxisAngle(AXIS.set(1, 0, 0), -1.22 + sin(fallen * 17) * 0.08));
        who.quaternion.slerp(Q, k);
        who.position.y += k * (0.2 + max(0, sin(min(1, fallen / 0.32) * PI)) * 0.4);
        who.position.x -= way * 0.55 * k;
      } else who.quaternion.premultiply(Q.setFromAxisAngle(AXIS.set(0, 0, 1), tilt * 0.75 + (big && braced(p) ? 0 : swayed * 0.03)));
      who.updateMatrixWorld(true);
    }

    for (const [id, model] of models) if (!s.food.some((f) => f.id === id)) { model.mesh.removeFromParent(); models.delete(id); }
    for (const f of s.food) {
      const key = f.kind + f.stage;
      let model = models.get(f.id);
      if (model?.key !== key) { model?.mesh.removeFromParent(); model = { mesh: food(f.kind, f.stage), key, size: 1.45 }; models.set(f.id, model); }
      const { mesh } = model, hold = f.holder >= 0 ? people[f.holder] : undefined;
      model.size += (1 - model.size) * (1 - exp(-dt * 11));
      // Who fades before the camera takes the plate with them.
      mesh.visible = !f.cook && !(hold?.chest.parent && (rootOf(hold.chest, scene).userData.fade ?? 1) < 0.6);
      if (hold?.head.parent && f.stuck) {
        if (mesh.parent !== hold.head) hold.head.add(mesh);
        const n = s.food.filter((o) => o.holder === f.holder && o.stuck && o.id < f.id).length;
        mesh.position.set(0, -0.06 + n * 0.3, 0.05); mesh.rotation.set(0, f.id * 1.9, 0.18 * (n % 2 ? -1 : 1) + sin(seconds * 9) * 0.05); mesh.scale.setScalar(model.size * 1.12);
        continue;
      }
      if (mesh.parent !== root) root.add(mesh);
      mesh.scale.setScalar(model.size * 1.08);
      const cook = w.players[f.holder];
      if (cook && f.stage && f.stage < 3 && hypot(cook.x - STATIONS.chop.x, cook.z - STATIONS.chop.z) < 1.55) {
        // On the board, one place for each.
        mesh.position.set(STATIONS.chop.x + 0.22, 1.21, STATIONS.chop.z - 0.45 + (f.holder % 3) * 0.45); mesh.rotation.set(0, PI / 2 + 0.3, 0);
      } else if (hold?.hand.parent) {
        hold.hand.getWorldPosition(V);
        mesh.position.set(V.x, V.y + 0.05, V.z); mesh.rotation.set(0, w.players[f.holder].yaw + (f.stage < 3 ? PI / 2 : 0.25), tilt * 0.8 + sin(seconds * 7 + f.id) * 0.05);
      } else {
        mesh.position.set(f.x, max(0.02, f.y - 0.18), f.z);
        if (f.flight) mesh.rotation.set(seconds * 9, seconds * 5, 0); else mesh.rotation.set(0, f.id, 0);
      }
    }
    pots.forEach((pot, i) => {
      const f = s.food.find((o) => o.cook > 0 && abs(o.z - pot.position.z) < 0.1), done = f?.stage === 4;
      pot.lid.position.y = 0.39 + (done ? 0.09 + abs(sin(seconds * 15)) * 0.13 : f ? abs(sin(seconds * 9)) * 0.03 : 0);
      pot.lid.rotation.z = done ? sin(seconds * 23) * 0.22 : 0;
      pot.position.x = STATIONS.cook.x + (f ? sin(seconds * 31 + i) * (done ? 0.022 : 0.008) : 0);
    });
    if ((steam -= dt) < 0) {
      steam = 0.07;
      for (const f of s.food) {
        if (f.cook) fx!.dots.spawn(STEAM, STATIONS.cook.x + Math.random() * 0.3 - 0.15, 1.68, f.z, -tilt * 1.2, f.stage === 4 ? 2.1 : 1.1, 0, f.stage === 4 ? 1.2 : 0.8, 0.02);
        else if (f.stage === 4 && Math.random() < 0.35) { const at = models.get(f.id)!.mesh.getWorldPosition(V); fx!.dots.spawn(STEAM, at.x, at.y + 0.25, at.z, 0, 0.7, 0, 0.45, 0.02); }
      }
    }
    fx!.dots.begin(dt); fx!.dots.end();
    knife.visible = !(playing && w.players.some((p) => { const f = held(w, p.id); return f && f.stage < 3 && hypot(p.x - STATIONS.chop.x, p.z - STATIONS.chop.z) < 1.55; }));

    let to = playing && !(w.clock - s.fell[me] < FALL) ? next(w, me) : undefined;
    if (to && hypot(to.x - w.players[me].x, to.z - w.players[me].z) < 1.5) to = undefined;
    arrow.visible = ring.visible = pointer.visible = !!to;
    if (to) {
      const deck = abs(to.x) < 4.1 && to.z > -4.1, y = deck ? 1.05 : to === STATIONS.serve ? 1.55 : 2.05;
      arrow.position.set(to.x * (deck ? 1 : 0.93), y + abs(sin(seconds * 4.2)) * 0.22, to.z); arrow.rotation.y = seconds * 2.2;
      const self = w.players[me], dx = to.x - self.x, dz = to.z - self.z, far = hypot(dx, dz), out = 0.95 + sin(seconds * 6) * 0.08;
      pointer.visible = far > 1.9; pointer.position.set(self.x + dx / far * out, 0.07, self.z + dz / far * out); pointer.rotation.y = atan2(dx, dz);
      ring.position.set(deck ? to.x : max(-3.6, min(3.6, to.x)), 0.035, deck ? to.z : max(-3.7, to.z)); ring.scale.setScalar(0.9 + sin(seconds * 4.2) * 0.07);
    }
    hud.hidden = !playing;
    if (playing) {
      const left = Math.ceil(LENGTH - w.clock), clocked = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, plates = `${s.delivered}/${goal(w)}`, list = s.orders.join();
      if (time.textContent !== clocked) { time.textContent = clocked; time.classList.toggle('late', left <= 15); }
      if (count.textContent !== plates) {
        count.textContent = plates;
        if (s.delivered > delivered) count.parentElement!.animate([{ scale: 1.2 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
        delivered = s.delivered;
      }
      if (wants !== list) { wants = list; orders.innerHTML = s.orders.map(pictogram).join(''); }
    }
  };
};
