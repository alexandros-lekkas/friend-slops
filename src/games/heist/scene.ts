import { type PerspectiveCamera, AdditiveBlending, AlwaysDepth, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SpotLight, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three';
import type { Anchors } from '../game';
import type { Library } from '../gate';
import type { Juice } from '../juice';
import { ball, box, join, shape, smooth, solid, tube } from '../../render/kit';
import { night, type LitScene, type Mood } from '../../render/light';
import { GLOW, SMOOTH } from '../../render/patterns';
import { reducedMotion } from '../../settings';
import { goose as bird } from './goose';
import { guard } from './guard';
import { museum, VAN } from './hall';
import { treasure } from './loot';
import './heist.css';
import { beamOn, closing, displays, DOUBT, goose, lasers, SHOW, stuck, TORCH, ZAP, type Cue, type Hall } from './rules';

export const moonlight: Mood = {
  ...night, sun: ['#a9c8ff', 2.1], sky: ['#8fb4e6', '#7d6a58', 0.95], direction: [-0.42, 0.84, -0.42], fog: ['#24435a', 0.008],
  exposure: 1.42, lamps: [8.5, 1.5, 5], glow: 0.95, bloom: 0.6, saturation: 1.12, contrast: 1.05,
};
const { sin, cos, max, min, abs, exp, atan2, hypot, PI } = Math;
const ease = (t: number) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); };
const RISE = 0.5;

/** From inside, a shaft of light would only be fog. */
const clear = (x: number, z: number) => eye ? ease((hypot(eye.x - x, eye.z - z) - 1) / 2.2) : 1;
/** The world the pictures are drawn from, for `pose` and `event`. */
let now: Hall | undefined, back = 0, eye: Vector3 | undefined, tap: Library['sound'] | undefined;
const cues: Cue[] = [];
export const heard = (e: Cue, sound: Library['sound']) => { tap = sound; cues.push(e); };
export const spot = (seat: number) => now?.players[seat] ?? { x: 0, y: 0, z: 0 };
/** Seconds since they went on show, or -1. */
const shown = (w: Hall, id: number) => w.clock < w.state.bags[id].box ? SHOW - (w.state.bags[id].box - w.clock) : -1;
const carries = (w: Hall, id: number) => w.state.lift.length === 2 && w.state.lift.includes(id);

const starts: number[] = [];
const spin = (id: number, t: number) => (starts[id] ?? 0) + PI + t * 1.5;

/** A step back for whoever has their arms full of goose, or stands on a plinth. After the usual camera, before the names. */
export function retreat(camera: PerspectiveCamera, me: number | undefined): void {
  eye = camera.position;
  if (me === undefined || !now?.clock) { back = 0; return; }
  const want = carries(now, me) || now.state.lift.includes(me) ? 1.5 : shown(now, me) >= 0 ? 1.7 : 0;
  back += (want - back) * 0.09;
  if (back < 0.01) return;
  const e = camera.matrixWorld.elements;
  camera.position.set(max(-12, min(12, camera.position.x + e[8] * back)), camera.position.y + back * 0.14, max(-18.5, min(6.6, camera.position.z + e[10] * back)));
  camera.rotateX(-0.045 * back);
  camera.updateMatrixWorld();
}

/** On show they turn slowly on their plinth. Two with a goose face each other. */
export function stance(id: number, runner: { x: number; y: number; z: number; yaw: number }): void {
  if (!now?.clock) return;
  const t = shown(now, id);
  if (t >= 0) { runner.y = RISE * ease(t / 0.25) * ease((SHOW - t) / 0.2); starts[id] ??= runner.yaw; runner.yaw = spin(id, t); return; }
  delete starts[id];
  const left = now.state.bags[id].zap - now.clock;
  if (left > 0) { runner.y = abs(sin(left / ZAP * PI * 2)) * 0.45; runner.yaw += left * 14; return; }
  if (carries(now, id)) {
    const pal = now.players[now.state.lift.find((n) => n !== id)!];
    if (hypot(pal.x - runner.x, pal.z - runner.z) > 0.2) runner.yaw = atan2(pal.x - runner.x, pal.z - runner.z);
  }
}

export function hands(w: Hall, id: number, time: number, { arms }: { arms: (side: number, lift: number, spread: number, bend: number) => void }): void {
  const t = shown(w, id), bag = w.state.bags[id];
  for (const side of [0, 1]) {
    const sign = side ? 1 : -1;
    // Both fists on the glass.
    if (t >= 0) arms(side, -1.75 + sin(time * 15 + side * PI) * 0.4, sign * 0.3, -0.35);
    else if (w.clock < bag.zap) arms(side, -2.7 + sin(time * 47 + side) * 0.25, sign * (0.75 + sin(time * 39) * 0.2), -0.1);
    else if (carries(w, id)) arms(side, -1.15 + sin(time * 9 + side) * 0.1, sign * 0.2, -0.25);
    else if (w.state.lift.includes(id)) arms(side, -1.7 + sin(time * 12) * 0.12, sign * 0.25, -0.2);
  }
}

function paper(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = width; canvas.height = height;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  const paint = () => { c.clearRect(0, 0, width, height); c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c); map.needsUpdate = true; };
  paint();
  void document.fonts.load('900 60px Nunito').then(paint);
  return { map, paint };
}
function cry(words: string, ink: string, burst = true) {
  const { map } = paper(512, 256, (c) => {
    if (burst) {
      c.beginPath();
      for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2, r = i % 2 ? 0.76 : 1; c.lineTo(256 + cos(a) * 248 * r, 128 + sin(a) * 122 * r); }
      c.closePath(); c.fillStyle = '#fff3d3'; c.fill(); c.lineWidth = 9; c.strokeStyle = ink; c.stroke();
    }
    c.fillStyle = ink; c.font = '900 104px Nunito, sans-serif'; c.fillText(words, 256, 134, 390);
  });
  const sprite = new Sprite(new SpriteMaterial({ map, depthFunc: AlwaysDepth, depthWrite: true, alphaTest: 0.5, fog: false, toneMapped: false }));
  sprite.renderOrder = 9; sprite.raycast = () => {}; sprite.visible = false;
  return sprite;
}

const pane = new MeshStandardMaterial({ color: '#cfeaf5', transparent: true, opacity: 0.17, roughness: 0.08, depthWrite: false, side: DoubleSide, emissive: '#9fd3ea', emissiveIntensity: 0.12 });
/** A bell of glass with a knob, standing open below. */
function bell(r: number, h: number) {
  const g = new Group(), wall = tube(r, r, h, 28).translate(0, h / 2, 0), top = new SphereGeometry(r, 28, 10, 0, PI * 2, 0, PI / 2).translate(0, h, 0);
  wall.deleteAttribute('uv'); top.deleteAttribute('uv');
  const glass = new Mesh(join([wall.toNonIndexed(), top.toNonIndexed()]), pane);
  glass.renderOrder = 2;
  g.add(glass, solid([shape(tube(r + 0.03, r + 0.05, 0.07, 28), '#dba645', SMOOTH, { at: [0, 0.035, 0] }), shape(ball(1, 12), '#dba645', SMOOTH, { at: [0, h + r + 0.05, 0], size: r * 0.14 })], smooth));
  return g;
}

/** A plinth, a plate with the name of the new piece, and the glass over it. */
function exhibit(name: string) {
  const root = new Group(), plinth = new Group(), glass = bell(0.68, 1.95);
  plinth.add(solid([shape(tube(0.76, 0.82, 0.1, 32), '#ddd8cd', SMOOTH, { at: [0, -0.37, 0] }), shape(tube(0.7, 0.74, 0.32, 32), '#a72c3b', SMOOTH, { at: [0, -0.16, 0] }), shape(tube(0.76, 0.76, 0.045, 32), '#dba645', SMOOTH, { at: [0, -0.02, 0] })], smooth));
  const { map } = paper(512, 160, (c) => {
    c.fillStyle = '#f7e3ae'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#7a5420'; c.lineWidth = 8; c.strokeRect(10, 10, 492, 140);
    c.fillStyle = '#4b2f14'; c.font = '900 62px Nunito, sans-serif'; c.fillText(name, 256, 60, 450); c.font = '700 38px Nunito, sans-serif'; c.fillText('Thief, 21st century', 256, 115, 450);
  });
  const plate = new Mesh(new PlaneGeometry(0.98, 0.31), new MeshBasicMaterial({ map }));
  plate.position.set(0, -0.17, 0.78); plate.raycast = () => {};
  const turn = new Group(); turn.add(plate);
  root.add(plinth, glass, turn);
  root.visible = false;
  return { root, plinth, glass, turn, name };
}

/** Warm light that falls from a lamp in the roof. */
function shaft(top: number, bottom: number, h: number, color: string, strength: number) {
  const g = tube(top, bottom, h, 24).toNonIndexed(), p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const v = max(0, p.getY(i) / h + 0.5) ** 1.3 * 0.85 + 0.05; c.push(v, v, v); }
  g.setAttribute('color', new Float32BufferAttribute(c, 3));
  const mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, color, transparent: true, opacity: strength, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
  mesh.raycast = () => {}; mesh.renderOrder = 1;
  return mesh;
}

const CART = '<svg viewBox="0 0 54 40" aria-hidden="true"><path fill="currentColor" d="M3 5h29v23H3zM34 12h9l8 9v7H34z"/><circle cx="14" cy="31" r="6" fill="#ffe9bd"/><circle cx="41" cy="31" r="6" fill="#ffe9bd"/></svg>';

export function hall(scene: LitScene, signal: AbortSignal, juice: Juice) {
  const hud = document.createElement('div');
  hud.className = 'heist-hud'; hud.hidden = true;
  hud.innerHTML = `<span>${CART}<b>0</b></span><time></time>`;
  document.body.append(hud);
  const bank = hud.querySelector('b')!, time = hud.querySelector('time')!;
  signal.addEventListener('abort', () => { hud.remove(); now = tap = undefined; cues.length = 0; }, { once: true });

  museum(scene);
  // The only sign in the house.
  const { map: words } = paper(1024, 150, (c) => {
    c.fillStyle = '#f2e5c8'; c.fillRect(0, 0, 1024, 150); c.strokeStyle = '#a72c3b'; c.lineWidth = 9; c.strokeRect(10, 10, 1004, 130);
    c.fillStyle = '#a72c3b'; c.font = '900 74px Nunito, sans-serif'; c.fillText('Exit through the gift shop', 512, 80, 940);
  });
  const sign = new Mesh(new PlaneGeometry(4.8, 0.7), new MeshBasicMaterial({ map: words, color: '#d8d4cc' }));
  sign.position.set(0, 6.05, 6.75); sign.rotation.y = PI; scene.add(sign);
  // What must never fade before the camera hangs in here: it is as wide as the hall.
  const room = new Group();
  room.add(new Mesh(box(26, 0.01, 26).translate(0, -20, 0), new MeshBasicMaterial()));
  scene.add(room);

  const stands = displays.map((d, i) => {
    const g = new Group(), thing = treasure(i), size = 0.82 + d.value * 0.14, glass = bell(0.5, 0.62 + d.value * 0.1);
    thing.scale.setScalar(size); thing.position.y = 0.99; glass.position.y = 0.94;
    g.position.set(d.x, 0, d.z); g.add(thing, glass);
    scene.add(g);
    const lamp = shaft(0.16, 0.72, 4.4, '#ffc266', 0.2);
    lamp.position.set(d.x, 3.2, d.z); room.add(lamp);
    return { g, thing, glass, lamp, up: 0 };
  });
  scene.lights.forEach((l, i) => { l.color.set('#ffc37d'); l.intensity = 34; l.position.set(i % 2 ? 5.5 : -5.5, 3.5, i < 2 ? -5 : -13); if (i === 4) l.position.set(0.6, 3.6, 8.2); });

  const star = bird(), spare = bird();
  room.add(star.root, spare.root);
  spare.root.position.set(VAN.x + 0.5, VAN.y, VAN.z); spare.root.rotation.y = PI;
  const crownLight = new SpotLight('#fff0cf', 80, 12, 0.36, 0.55, 1.1);
  crownLight.position.set(0, 7.6, goose.z + 4.2); crownLight.target.position.set(0, 1.5, goose.z);
  const halo = shaft(0.3, 1.5, 6.4, '#ffcf74', 0.22);
  halo.position.set(0, 4.1, goose.z);
  room.add(crownLight, crownLight.target, halo);
  const HONKS = cry('HONK!', '#c8501f'), ZAPS = cry('ZAP!', '#c22745'); scene.add(HONKS, ZAPS);

  const shutter = solid([shape(box(4.7, 4.9, 0.1), '#56646e', SMOOTH, { at: [0, 2.45, 0] }), ...Array.from({ length: 13 }, (_, i) => shape(box(4.7, 0.05, 0.07), '#8fa0aa', SMOOTH, { at: [0, 0.2 + i * 0.38, -0.05] })), shape(box(4.7, 0.2, 0.16), '#f2b53a', SMOOTH, { at: [0, 0.1, 0] })], smooth);
  shutter.position.z = 6.95; scene.add(shutter);

  const beams = lasers.map((z) => {
    const line = new Mesh(box(12, 0.045, 0.045), new MeshBasicMaterial({ color: '#ff4a5c', transparent: true, fog: false, toneMapped: false })), haze = new Mesh(box(12, 0.2, 0.14), new MeshBasicMaterial({ color: '#ff2f49', transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false, fog: false })), mark = new Mesh(box(12, 0.006, 0.12), new MeshBasicMaterial({ color: '#ff2f49', transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, fog: false }));
    line.position.set(0, 0.45, z); haze.position.copy(line.position); mark.position.set(0, 0.05, z);
    const eyes = [-1, 1].map((s) => { const e = solid([shape(ball(0.09, 12), '#ff5a64', GLOW)], smooth); e.position.set(s * 5.88, 0.45, z); room.add(e); return e; });
    room.add(line, haze, mark);
    return { line, haze, mark, eyes };
  });

  const guards = [guard(), guard()];
  const calls = guards.map(() => { const mark = cry('!', '#c22745'); scene.add(mark); return mark; });
  const sleep = guards.map((g) => { scene.add(g.root); return [0, 1, 2].map(() => { const z = cry('Z', '#cfe6ff', false); scene.add(z); return z; }); });

  const cases: ReturnType<typeof exhibit>[] = [];
  const packs: { root: Group; key: string; items: Group[]; pop: number }[] = [];
  const sack = solid([shape(ball(1, 18), '#c79a5c', 0.2, { at: [0, 0.02, 0], size: [0.32, 0.31, 0.25] }), shape(tube(0.13, 0.22, 0.18, 14), '#c79a5c', 0.2, { at: [0, 0.33, 0] }), shape(tube(0.17, 0.11, 0.09, 14), '#d8ae70', 0.2, { at: [0, 0.45, 0] }), shape(tube(0.135, 0.135, 0.045, 14), '#a72c3b', SMOOTH, { at: [0, 0.4, 0] }), shape(ball(1, 12), '#f6b42c', SMOOTH, { at: [0, 0.02, -0.235], size: [0.1, 0.13, 0.03] })], smooth);
  const flying: { g: Group; vx: number; vy: number; vz: number; life: number }[] = [];
  const heap = Array.from({ length: 16 }, (_, i) => {
    const g = treasure((i * 5 + 3) % 12);
    g.position.set(VAN.x + ((i % 5) - 2) * 0.52, VAN.y + Math.floor(i / 5) * 0.42, VAN.z + 0.5 + (i % 3) * 0.35 + Math.floor(i / 5) * 0.2);
    g.rotation.set(0, i * 2.3, sin(i * 5) * 0.4); g.scale.setScalar(0.72); room.add(g);
    return g;
  });
  const place = new Vector3(goose.x, 1.06, goose.z), goal = new Vector3();
  let face = 0, cried = -9, idle = 0, last = 0, alarm = -1;

  const play = (name: Parameters<Library['sound']['effect']>[0], how: Parameters<Library['sound']['effect']>[1] = {}) => tap?.effect(name, how);
  function cue(e: Cue, w: Hall, me: number) {
    const p = w.players[e.id], mine = e.id === me, at = { at: e.id };
    if (!p) return;
    if (e.k === 'grab') { play('glass-clink', { ...at, gain: 1 }); play('pickup', { ...at, wait: 0.08 }); }
    if (e.k === 'steal') { play('cloth-flap', { ...at, rate: 1.3 }); play('pickup', { ...at, wait: 0.1, rate: 1.2 }); juice.burst('dust', p.x, 0.4, p.z, 0.8); }
    if (e.k === 'robbed' && mine) { play('toy-squeak'); juice.kick(0.3); }
    if (e.k === 'lift') { play('rubber-squeak', { ...at, rate: 0.8 }); cried = w.clock; play('honk', { ...at, rate: 1.5, gain: 0.7 }); }
    if (e.k === 'drop') { play('cloth-flap', at); play('honk', { ...at, rate: 1.7, gain: 0.7, wait: 0.15 }); cried = w.clock; juice.burst('leaves', place.x, 0.8, place.z, 1); }
    if (e.k === 'honk') { play('honk', { ...at, rate: 1.36, gain: 1.2 }); cried = w.clock; if (mine || w.state.lift.includes(me)) juice.shake(0.06); }
    if (e.k === 'show') { play('ref-whistle', { ...at, gain: 0.9 }); play('fall-whistle', { ...at, gain: 0.35, rate: 2.2 }); play('metal-clang', { ...at, wait: 0.2, gain: 1.1 }); play('glass-clink', { ...at, wait: 0.24 }); play('crowd-clap', { ...at, wait: 0.55, gain: 0.7 }); juice.burst('dust', p.x, 0, p.z, 1.6); if (mine) juice.shake(0.12); }
    if (e.k === 'free') { play('spring-release', { ...at, gain: 0.7 }); juice.burst('dust', p.x, 0, p.z, 0.8); }
    if (e.k === 'zap') { play('static', { ...at, gain: 1.6 }); play('rubber-squeak', { ...at, rate: 1.4 }); juice.burst('sparks', p.x, 0.7, p.z, 2); if (mine) juice.shake(0.14); }
    if (e.k === 'squeak') { play('wood-creak', { ...at, gain: 1.6, rate: 1.4 }); juice.burst('dust', p.x, 0, p.z, 0.7); }
    if (e.k === 'bank') { play('chime', { ...at, gain: mine ? 1 : 0.4 }); if (mine) juice.burst('sparks', p.x, 1.1, p.z, 0.8); }
    if (e.k === 'goose') { play('bell', at); play('crowd-cheer', { ...at, gain: 0.7 }); juice.burst('confetti', p.x, 1.2, p.z, 1.3); }
    // Half of what they had goes everywhere.
    e.things?.slice(0, 6).forEach((i, n) => {
      const g = treasure(i); g.scale.setScalar(0.5); g.position.set(p.x, 1.2, p.z); room.add(g);
      const a = n * 2.4 + e.id; flying.push({ g, vx: sin(a) * 2.8, vy: 5 + n % 3, vz: cos(a) * 2.8, life: 1.5 });
    });
  }

  return (w: Hall, dt: number, seconds: number, me: number, people: Anchors[]) => {
    if (w.clock < last) { packs.forEach((p) => p.root.removeFromParent()); packs.length = 0; cried = -9; alarm = -1; place.set(goose.x, 1.06, goose.z); }
    last = w.clock; now = w;
    const s = w.state, playing = w.clock > 0 && w.clock < closing, still = reducedMotion();
    for (const e of cues.splice(0)) cue(e, w, me);

    hud.hidden = !playing;
    const bag = s.bags[me];
    if (bag && playing) {
      const left = Math.ceil(closing - w.clock);
      hud.setAttribute('aria-label', `${bag.safe} in the van, ${left} seconds left`);
      if (bank.textContent !== String(bag.safe)) { bank.textContent = String(bag.safe); if (bag.safe) bank.animate([{ scale: 1.6 }, { scale: 1 }], { duration: 380, easing: 'ease-out' }); }
      time.textContent = String(left); time.classList.toggle('late', left <= 10);
    }

    stands.forEach((d, i) => {
      const here = w.clock >= s.refill[i];
      d.up += ((here ? 1 : 0) - d.up) * (1 - exp(-dt * 9));
      d.thing.visible = here; d.thing.scale.setScalar((0.82 + displays[i].value * 0.14) * max(0.01, d.up));
      d.thing.rotation.y = seconds * 0.5 + i;
      // An empty stand has its glass tipped off, and no light.
      d.glass.visible = d.up > 0.5; (d.lamp.material as MeshBasicMaterial).opacity = (0.03 + 0.17 * d.up) * clear(d.g.position.x, d.g.position.z);
    });

    // The one everybody wants.
    const [a, b] = s.lift.map((id) => w.players[id]), away = s.returned - w.clock > 2.2;
    star.root.visible = !away;
    let walk = 0;
    if (b) { goal.set((a.x + b.x) / 2, 0.42 + max(a.y, b.y), (a.z + b.z) / 2); place.lerp(goal, 1 - exp(-dt * 16)); }
    else {
      goal.set(goose.x, 1.06, goose.z);
      const far = hypot(goal.x - place.x, goal.z - place.z);
      if (away) place.copy(goal);
      else if (far > 1.1) { const k = min(1, dt * max(6.5, far * 1.1) / far); place.x += (goal.x - place.x) * k; place.z += (goal.z - place.z) * k; place.y += (0 - place.y) * (1 - exp(-dt * 12)); walk = 1; }
      else place.lerp(goal, 1 - exp(-dt * 9));
    }
    const near = w.players.filter((p) => p.here).sort((p, q) => hypot(p.x - place.x, p.z - place.z) - hypot(q.x - place.x, q.z - place.z))[0];
    // In your arms it looks at you.
    const seen = b ? (s.lift.includes(me) ? w.players[me] : a) : near;
    const way = b ? atan2(a.x - b.x, a.z - b.z) + PI / 2 : walk ? atan2(goal.x - place.x, goal.z - place.z) : 0;
    let d = (way - face) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2;
    face += d * (1 - exp(-dt * 8));
    let turn = seen ? atan2(seen.x - place.x, seen.z - place.z) - face : 0;
    turn = atan2(sin(turn), cos(turn));
    const close = seen ? hypot(seen.x - place.x, seen.z - place.z) : 99;
    if (!b && !walk && playing && !away && close < 6 && seconds - idle > 4.5) { idle = seconds; cried = w.clock; play('honk', { rate: 1.5, gain: 0.28 }); }
    const c = w.clock - cried, loud = c >= 0 && c < 0.62 ? 1 : 0;
    star.root.position.copy(place); star.root.rotation.y = face;
    star.root.scale.setScalar((b ? 0.92 : 1.22) * (away ? 0.01 : 1));
    star.pose({ turn: close < 14 ? turn : sin(seconds * 0.5) * 0.9, up: b ? 0.35 : close < 5 ? -0.25 : 0.05, honk: loud, wriggle: still ? 0.25 : b ? 1 : s.lift.length ? 0.55 : 0, walk }, seconds, dt);
    HONKS.visible = playing && c >= 0 && c < 0.8 && (!!b || walk > 0 || s.lift.length > 0);
    if (HONKS.visible) { const k = 0.7 + 0.3 * ease(c / 0.12); HONKS.position.set(place.x, place.y + (b ? 2.35 : 2.75), place.z); HONKS.scale.set(1.3 * k, 0.65 * k, 1); }
    halo.visible = !away; (halo.material as MeshBasicMaterial).opacity = 0.22 * clear(goose.x, goose.z); crownLight.intensity = away || b ? 26 : 80;

    const hit = playing ? w.players.filter((p) => w.clock < s.bags[p.id].zap).sort((p, q) => s.bags[q.id].zap - s.bags[p.id].zap)[0] : undefined;
    ZAPS.visible = !!hit;
    if (hit) { ZAPS.position.set(hit.x, 2.95, hit.z); ZAPS.scale.set(1.35, 0.68, 1); }

    const total = s.bags.reduce((sum, q) => sum + q.safe, 0);
    heap.forEach((g, i) => { g.visible = total > i * 3; });
    spare.root.visible = s.returned > 0 && total >= 20 && s.bags.filter((q) => q.safe >= 10).length > 1;
    if (spare.root.visible) spare.pose({ turn: sin(seconds) * 0.5, up: 0.2, honk: 0, wriggle: 0, walk: 0 }, seconds, dt);

    // The shutter comes down slowly, so everybody sees how long there is.
    shutter.position.y = w.clock >= closing ? 0 : 4.95 - ease((w.clock - closing + 14) / 14) * 3;
    if (playing && w.clock > closing - 10 && Math.floor(w.clock) !== alarm) { alarm = Math.floor(w.clock); play('metal-rattle', { gain: 0.55, rate: 0.8 }); }

    beams.forEach((q, i) => {
      const on = beamOn(w.clock, i), soon = !on && beamOn(w.clock + 0.55, i);
      q.line.visible = q.haze.visible = q.mark.visible = on;
      for (const e of q.eyes) e.scale.setScalar(on ? 1.25 : soon ? 1 : 0.45);
    });
    guards.forEach((g, i) => {
      const to = s.guards[i], alert = to.alert > w.clock;
      g.pose(to, alert, alert && to.target >= 0 && shown(w, to.target) >= 0, seconds, dt);
      // He has seen something, and in a moment he is sure.
      const doubt = playing && !to.asleep ? max(0, ...w.players.map((p) => p.here && hypot(p.x - to.x, p.z - to.z) < TORCH && (p.x - to.x) * sin(to.yaw) + (p.z - to.z) * cos(to.yaw) > 0 ? s.bags[p.id].seen : 0)) / DOUBT : 0, k = 0.5 + min(1, doubt) * 0.6;
      calls[i].visible = doubt > 0; calls[i].position.set(to.x, 2.85, to.z); calls[i].scale.set(1.2 * k, 0.8 * k, 1);
      sleep[i].forEach((z, n) => {
        const t = (seconds * 0.55 + n / 3) % 1;
        z.visible = to.asleep && playing;
        z.position.set(to.x + sin(t * 5 + n) * 0.14 + t * 0.35, 2.35 + t * 0.95, to.z); z.scale.set(0.95 * (0.5 + t * 0.7), 0.475 * (0.5 + t * 0.7), 1);
      });
    });

    for (const p of w.players) {
      const hold = people[p.id];
      if (!hold?.chest) continue;
      const mine = s.bags[p.id], t = playing ? shown(w, p.id) : -1;
      let show = cases[p.id];
      if (t >= 0 && show?.name !== p.name) { show?.root.removeFromParent(); room.add((show = cases[p.id] = exhibit(p.name)).root); }
      if (show) {
        show.root.visible = t >= 0;
        if (t >= 0) {
          show.root.position.set(mine.x, RISE * ease(t / 0.25) * ease((SHOW - t) / 0.2), mine.z);
          const drop = max(0, 1 - t / 0.2), lift = ease((t - SHOW + 0.42) / 0.42);
          show.glass.position.y = drop * drop * 4 + lift * 4 + abs(sin(min(1, max(0, t - 0.2) / 0.3) * PI)) * 0.12;
          show.glass.rotation.z = lift * 0.3;
          show.turn.rotation.y = spin(p.id, t);
        }
      }
      let pack = packs[p.id];
      if (!pack) { const root = new Group(); root.add(sack.clone()); pack = packs[p.id] = { root, key: '', items: [], pop: 0 }; }
      if (pack.root.parent !== hold.chest) hold.chest.add(pack.root);
      const n = playing ? mine.things.length : 0, key = n ? mine.things.join() : '';
      if (key !== pack.key) {
        if (key.length > pack.key.length) pack.pop = 1;
        pack.key = key;
        for (const g of pack.items) g.removeFromParent();
        // The last seven. More nobody could count.
        pack.items = mine.things.slice(-7).map((i) => { const g = treasure(i); g.scale.setScalar(0.42 + displays[i].value * 0.05); g.rotation.y = PI + i * 0.9; pack.root.add(g); return g; });
        if (!n) pack.items = [];
      }
      pack.root.visible = n > 0;
      if (!n) continue;
      pack.pop = max(0, pack.pop - dt * 4);
      const sway = still ? 0.02 : 0.05 + min(1, p.speed / 5) * 0.09, big = 0.85 + min(n, 7) * 0.05;
      pack.root.position.set(0, -0.12, -0.46);
      pack.root.children[0].scale.setScalar(big * (1 + pack.pop * 0.25));
      let y = 0.42 * big, x = 0;
      pack.items.forEach((g, i) => {
        const lean = sin(seconds * 7 + p.id - i * 0.5) * sway * (i + 1) * 0.55;
        x += lean * 0.16; g.position.set(x, y, -i * 0.012); g.rotation.z = -lean * 0.9;
        g.scale.setScalar((0.42 + displays[mine.things[max(0, n - 7) + i]].value * 0.05) * (i === pack.items.length - 1 ? 1 + pack.pop * 0.6 : 1));
        y += 0.3;
      });
      if (stuck(w, p.id) && w.clock < mine.zap) pack.root.rotation.z = sin(seconds * 60) * 0.2; else pack.root.rotation.z = 0;
    }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.life -= dt; f.vy -= 15 * dt;
      f.g.position.x += f.vx * dt; f.g.position.y += f.vy * dt; f.g.position.z += f.vz * dt;
      if (f.g.position.y < 0.05) { f.g.position.y = 0.05; f.vy = abs(f.vy) * 0.45; f.vx *= 0.6; f.vz *= 0.6; }
      f.g.rotation.x += dt * 7 * min(1, abs(f.vy)); f.g.scale.setScalar(0.5 * min(1, max(0.01, f.life * 3)));
      if (f.life <= 0) { f.g.removeFromParent(); flying.splice(i, 1); }
    }
  };
}
