import { BufferGeometry, Group, IcosahedronGeometry, LatheGeometry, PointLight, TorusGeometry, Vector2, Vector3 } from 'three';
import { box, shape, solid, surface, tube } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { look, Particles, Shape } from '../../render/particles';
import { GLOW, IRON, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import type { Anchors } from '../game';
import { land, random } from './land';
import { age, beam, BEAM, leader, BREAKS, deck, dripping, LENGTH, SEA, STRIP, type Voyage } from './rules';
import { RINGS, sea } from './water';

const half = Math.PI / 2, CORE = BEAM - STRIP * BREAKS.length;
/** Logs, planks and lashings from `from` to `to`. The outer end of a side is painted, so the edge is easy to see. */
function section(from: number, to: number, outer = 0) {
  const parts: BufferGeometry[] = [], plank = ['#a87f59', '#bc9269', '#a27a5b', '#c09a70', '#b78a5f'], logs = Math.max(1, Math.round((to - from) / 0.75));
  for (let i = 0; i < logs; i++) {
    const w = (to - from) / logs, x = from + (i + 0.5) * w, long = LENGTH * 2 + 0.34 * random(i + from);
    parts.push(shape(tube(w * 0.52, w * 0.55, long, 11), '#7a5b43', WOOD_Z, { at: [x, -0.56, 0], turn: [half, 0, 0] }));
    for (const z of [-1, 1]) parts.push(shape(tube(w * 0.44, w * 0.44, 0.03, 11), '#b08a62', WORN, { at: [x, -0.56, z * (long / 2 + 0.01)], turn: [half, 0, 0] }));
    for (const z of [-3.1, -2.98, 2.98, 3.1]) parts.push(shape(new TorusGeometry(w * 0.56, 0.036, 5, 14), '#c9b084', WORN, { at: [x, -0.56, z] }));
  }
  for (let i = 0; i < 20; i++) {
    const z = ((i + 0.5) / 20 * 2 - 1) * LENGTH, cut = outer ? to : from + (to - from) * (0.25 + 0.5 * random(i + 8));
    for (const [a, b] of outer ? [[from, to]] : [[from, cut], [cut, to]]) {
      const at = random(i * 3 + b), jut = outer ? 0.09 * random(i + 31) : 0, x = (a + b) / 2 + outer * jut / 2;
      parts.push(shape(box(b - a - 0.03 + jut, 0.2, LENGTH / 10 - 0.03), plank[Math.floor(at * 5)], WOOD_X,
        { at: [x, -0.1 + 0.014 * (at - 0.5), z], turn: [0.012 * (at - 0.5), 0, 0] }));
      for (const x of [a + 0.13, b - 0.13]) for (const s of [-0.1, 0.1]) parts.push(shape(tube(0.024, 0.024, 0.02, 6), '#4b423b', IRON, { at: [x, 0.003, z + s] }));
    }
    if (!outer) continue;
    parts.push(shape(box(0.2, 0.012, LENGTH / 10 - 0.05), '#efe3c8', WOOD_Z, { at: [(outer > 0 ? to : from) - outer * 0.17, 0.005, z] }));
  }
  if (outer) for (const z of [-4.12, 4.12]) {
    const x = outer > 0 ? to - 0.32 : from + 0.32;
    parts.push(shape(tube(0.14, 0.17, 0.66, 9), '#6d5238', WOOD_Z, { at: [x, 0.12, z] }), shape(tube(0.17, 0.15, 0.06, 9), '#8a6a4a', WORN, { at: [x, 0.47, z] }));
    for (let i = 0; i < 4; i++) parts.push(shape(new TorusGeometry(0.166, 0.028, 5, 14), '#d3bb8b', WORN, { at: [x, 0.1 + i * 0.05, z], turn: [half, 0, 0] }));
  }
  // The grain has a seam at x = 0, so the wood is made aside and put back.
  for (const p of parts) p.translate(40, 0, 0);
  const wood = solid(parts, surface); wood.position.x = -40;
  return wood;
}
function cask() {
  const side = [-0.62, -0.5, -0.25, 0, 0.25, 0.5, 0.62].map(y => new Vector2(0.51 - 0.31 * y * y, y)), parts: BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) parts.push(shape(new LatheGeometry(side, 2, i * Math.PI / 8 + 0.012, Math.PI / 8 - 0.024), ['#b07a48', '#c08a55', '#a57044', '#b98350'][i * 7 % 4], WOOD_Z));
  parts.push(shape(tube(0.35, 0.35, 1.13, 16), '#4a3524', WORN), shape(tube(0.42, 0.42, 0.9, 16), '#3e2c1f', WORN));
  for (const y of [-0.57, 0.57]) for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.125;
    parts.push(shape(box(0.117, 0.05, 2 * Math.sqrt(0.38 ** 2 - x * x)), ['#b98350', '#c9945f', '#ad7747'][i % 3], WOOD_Z, { at: [x, y, 0] }));
  }
  for (const y of [-0.52, -0.24, 0.24, 0.52]) parts.push(shape(tube(0.525 - 0.31 * y * y - 0.01 * Math.sign(y), 0.525 - 0.31 * y * y + 0.01 * Math.sign(y), 0.075, 20), '#4b5054', IRON, { at: [0, y, 0] }));
  const mesh = solid([...parts, shape(tube(0.083, 0.08, 0.055), '#604530', WORN, { at: [0.505, 0, 0], turn: [0, 0, half] })], surface);
  mesh.rotation.z = half;
  const group = new Group(); group.add(mesh); return group;
}
function rig() {
  const pole = solid([
    shape(tube(0.09, 0.17, 3.8), '#715039', WOOD_Z, { at: [0, 1.9, 0] }),
    shape(box(1.36, 0.13, 0.16), '#8b6344', WOOD_X, { at: [0.38, 3.52, 0] }),
    shape(box(0.09, 0.8, 0.09), '#73503b', WOOD_Z, { at: [0.3, 3.21, 0], turn: [0, 0, -0.72] }),
    ...[0.24, 0.32, 3.42, 3.5, 3.58].map(y => shape(tube(0.156, 0.156, 0.055), '#c4a579', WORN, { at: [0, y, 0] })),
  ], surface);
  pole.position.set(-4.15, 0, -3.6);
  const lantern = solid([
    shape(tube(0.022, 0.022, 0.64), '#a58761', WORN, { at: [0, -0.32, 0] }),
    shape(tube(0.19, 0.24, 0.31, 6), '#ffca67', GLOW, { at: [0, -0.82, 0] }),
    shape(tube(0.095, 0.265, 0.13, 6), '#454b4a', IRON, { at: [0, -0.62, 0] }),
    shape(tube(0.25, 0.19, 0.1, 6), '#5b5042', IRON, { at: [0, -1.02, 0] }),
    ...Array.from({ length: 6 }, (_, k) => shape(box(0.027, 0.37, 0.027), '#554736', IRON,
      { at: [0.21 * Math.sin(k * Math.PI / 3), -0.82, 0.21 * Math.cos(k * Math.PI / 3)] })),
  ], surface);
  lantern.position.set(0.94, 3.5, 0);
  const light = new PointLight('#ffaa40', 9, 6);
  light.position.y = -0.88; lantern.add(light); pole.add(lantern);
  return { pole, lantern };
}
function visitors() {
  const log = solid([shape(tube(0.4, 0.32, 4, 10), '#715238', WOOD_Z, { turn: [half, 0, 0] }),
    shape(tube(0.1, 0.17, 0.7, 6), '#876446', WOOD_Z, { at: [0.1, 0.3, 0.7], turn: [0.3, 0, -0.4] })], surface);
  const fish = solid([
    shape(new IcosahedronGeometry(1, 1), '#528884', IRON, { size: [0.94, 0.37, 0.29] }),
    shape(new IcosahedronGeometry(1), '#416c70', IRON, { at: [-0.96, 0, 0], size: [0.28, 0.47, 0.12] }),
    shape(tube(0, 0.21, 0.36, 3), '#436f70', WORN, { at: [-0.09, 0.35, 0] }),
    ...[-1, 1].map(k => shape(new IcosahedronGeometry(0.076), '#202d2c', IRON, { at: [0.66, 0.1, k * 0.19] })),
  ], surface);
  const gulls = Array.from({ length: 5 }, () => solid([
    shape(new IcosahedronGeometry(1, 1), '#ece3cf', WORN, { size: [0.17, 0.15, 0.31] }),
    shape(new IcosahedronGeometry(0.13, 1), '#fff1da', WORN, { at: [0, 0.17, 0.17] }),
    shape(tube(0, 0.055, 0.18, 4), '#e8ab57', WORN, { at: [0, 0.16, 0.33], turn: [half, 0, 0] }),
    ...[-1, 1].map(k => shape(new IcosahedronGeometry(1), '#999a95', WORN,
      { at: [k * 0.28, 0.09, 0], size: [0.34, 0.055, 0.13], turn: [0, k * 0.23, k * 0.22] })),
  ], surface));
  return { log, fish, gulls };
}
/** Folded from an old chart. Whoever won the last round wears it. */
function paperBoat() {
  const geo = new BufferGeometry(), p = [[-0.34, 0, 0], [0.34, 0, 0], [0, -0.01, 0.15], [0, -0.01, -0.15], [-0.46, 0.17, 0], [0.46, 0.17, 0], [0, 0.32, 0], [-0.2, 0.1, 0.1], [0.2, 0.1, 0.1], [-0.2, 0.1, -0.1], [0.2, 0.1, -0.1]];
  const faces = [[0, 2, 7], [0, 7, 4], [2, 1, 8], [1, 5, 8], [2, 8, 7], [0, 9, 3], [0, 4, 9], [3, 10, 1], [1, 10, 5], [3, 9, 10], [7, 8, 6], [9, 6, 10]];
  geo.setFromPoints(faces.flatMap(f => {
    const [a, b, c] = f.map(i => new Vector3(...p[i] as [number, number, number]));
    const out = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).add(c).setY(0));
    return out < 0 ? [a, c, b] : [a, b, c];
  }));
  geo.computeVertexNormals();
  const hat = solid([shape(geo, '#ebe2cf', GLOW), shape(box(0.36, 0.022, 0.215), '#c9502f', WORN, { at: [0, 0.105, 0] })], surface);
  hat.position.y = 0.1; hat.scale.setScalar(1.3);
  return hat;
}
const drop = look(Shape.drop, '#d9f2ee', { life: [0.5, 1], size: [0.025, 0.065], gravity: 13, stretch: 0.05, lit: 0.3, bright: 1.7 });
const spume = look(Shape.puff, '#e4f3ee', { life: [0.35, 0.75], size: [0.3, 0.65], grow: 1.7, gravity: 3, drag: 2, alpha: 0.6, bright: 1.5 });
const dust = look(Shape.puff, '#e9d8b4', { life: [0.25, 0.45], size: [0.16, 0.34], grow: 2, drag: 4, alpha: 0.6 });
const chip = look(Shape.chip, '#b98d5e', { life: [0.6, 1.2], size: [0.09, 0.2], gravity: 11, spin: 9 });
const mist = look(Shape.puff, '#eef5f2', { life: [1.4, 2.4], size: [0.8, 1.6], grow: 2, drag: 0.6, alpha: 0.3 });

/** The world of a match under way. While it counts down, the clock stands at 0 as it does in the lobby. */
export const played: { world?: Voyage } = {};
export function fjord(scene: LitScene) {
  const water = sea(scene.direction), place = land(SEA), cargo = [cask(), cask(), cask()];
  const deckwork = new Group(), core = section(-CORE, CORE), { pole, lantern } = rig(), { log, fish, gulls } = visitors();
  const sides = BREAKS.flatMap((_, i) => [-1, 1].map(side => {
    const out = BEAM - i * STRIP, holder = new Group(), wood = section(side < 0 ? -out : out - STRIP, side < 0 ? STRIP - out : out, side);
    // Turns about its own middle once it is adrift.
    wood.position.x -= side * (out - STRIP / 2); holder.add(wood);
    return { holder, side, home: side * (out - STRIP / 2), i };
  }));
  pole.position.x = -CORE + 0.35;
  deckwork.add(core, pole, ...sides.map(s => s.holder));
  // Water and deck form the playing surface. Only loose cargo should fade in front of the camera.
  const playing = new Group(), high = Array.from({ length: 5 }, () => gulls[0].clone()), bits = new Particles(), hat = paperBoat();
  playing.add(water, deckwork, log, fish, ...gulls, ...high);
  for (const visitor of [log, fish, ...gulls]) visitor.visible = false;
  const arrow = solid([shape(tube(0.16, 0.01, 0.26, 4), '#ffc044', GLOW)], surface);
  arrow.castShadow = false;
  scene.add(playing, place.root, bits.mesh, arrow, ...cargo);
  bits.ambient.set(1.05, 1.08, 1.06);
  water.position.y = SEA;
  deckwork.matrixAutoUpdate = false;
  const rings = water.material.uniforms.rings.value as { set(x: number, z: number, age: number, power: number): void }[];
  // Splashes take the second half of the rings by turns. Swimmers have the first.
  const waves = Array.from({ length: RINGS - 8 }, () => ({ x: 0, z: 0, at: -9, power: 0 }));
  let hx = 0, hz = 0, round = 0, wave = 0, broken = 0, dripped = 0, near = 0;
  const wet = Array<boolean>(11).fill(false), struck = Array<number>(8).fill(-1);
  const splash = (x: number, z: number, size: number, now: number) => {
    waves[wave++ % waves.length] = { x, z, at: now, power: size };
    for (let i = 0; i < 70 * size; i++) {
      const a = random(i + wave) * 6.283, out = 0.8 + 2.6 * random(i * 3 + wave);
      bits.spawn(drop, x + 0.25 * Math.sin(a), SEA + 0.05, z + 0.25 * Math.cos(a), out * Math.sin(a), (3 + 5 * random(i + 9)) * size ** 0.5, out * Math.cos(a), size, SEA);
    }
    for (let i = 0; i < 9 * size; i++) { const a = i * 2.4; bits.spawn(spume, x + 0.3 * Math.sin(a), SEA + 0.15, z + 0.3 * Math.cos(a), 1.1 * Math.sin(a), 1.6 + 2 * random(i), 1.1 * Math.cos(a), size); }
  };
  return (w: Voyage, dt: number, seconds: number, me: number, people: Anchors[]) => {
    const s = w.state, blend = 1 - Math.exp(-dt * 20), now = age(w), over = s.done || !w.clock;
    bits.begin(dt);
    const turn = s.round !== round;
    if (turn) { hx = s.heelX; hz = s.heelZ; broken = s.broken; round = s.round; }
    // At rest the friends stand on a level raft.
    hx += ((over ? 0 : s.heelX) - hx) * blend; hz += ((over ? 0 : s.heelZ) - hz) * blend;
    for (const p of w.players) {
      const { id } = p, wasWet = wet[id];
      wet[id] = p.here && s.wet[id];
      if (wet[id] && !wasWet && !turn) splash(p.x, p.z, 1, seconds);
      if (wet[id] && !over) {
        rings[id].set(p.x, p.z, 0.1 + 0.12 * Math.sin(seconds * 3 + id), 0.42);
        if (s.wind[id] > struck[id] && w.clock - s.wind[id] < 0.3) { struck[id] = s.wind[id]; splash(p.x, p.z, 0.55, seconds); }
      } else rings[id].set(0, 0, 9, 0);
      if (!wet[id] && s.strike[id] > struck[id]) {
        struck[id] = s.strike[id];
        const x = p.x + 0.9 * Math.sin(p.yaw), z = p.z + 0.9 * Math.cos(p.yaw);
        if (w.clock - s.strike[id] < 0.3) for (let i = 0; i < 7; i++) bits.spawn(dust, x, p.y + 0.9, z, 3 * Math.sin(p.yaw + (random(i) - 0.5) * 2), 0.5 + random(i + 4), 3 * Math.cos(p.yaw + (random(i) - 0.5) * 2));
      }
      if (p.here && dripping(w, id) && seconds - dripped > 0.05) for (let i = 0; i < 2; i++) bits.spawn(drop, p.x + (random(seconds + i) - 0.5) * 0.6, p.y + 0.5 + random(seconds * 3 + i), p.z + (random(seconds * 7 + i) - 0.5) * 0.6, 0, 0, 0, 0.6, p.y);
    }
    if (seconds - dripped > 0.05) {
      dripped = seconds;
      const [x, , z] = place.foot;
      if (random(seconds) < 0.4) bits.spawn(mist, x + 0.8, SEA + 0.4, z + random(seconds * 3) - 0.5, 0.5, 0.7, 0);
    }
    waves.forEach((v, i) => { const t = seconds - v.at; rings[8 + i].set(v.x, v.z, t, t < 3 ? v.power : 0); });
    if (s.broken > broken) for (const side of [-1, 1]) for (let i = 0; i < 34; i++) {
      const z = (random(i + 5) * 2 - 1) * LENGTH, x = side * beam(w);
      bits.spawn(chip, x, deck(w, x, z), z, side * (1 + 3 * random(i)), 2 + 4 * random(i + 60), random(i + 2) * 2 - 1, 1, SEA);
      if (i % 4 === 0) bits.spawn(spume, x, SEA + 0.1, z, side, 2.5, 0, 1.2);
    }
    broken = s.broken;
    // Loose sides rattle before they go, then drift off and sink.
    for (const { holder, side, home, i } of sides) {
      const t = now - BREAKS[i], gone = !over && s.broken > i;
      holder.visible = !gone || t < 16;
      if (!gone) {
        const shake = !over && t > -2.5 ? 0.02 * (2.5 + t) : 0;
        holder.matrixAutoUpdate = true;
        holder.position.set(home + side * shake, shake * Math.sin(seconds * 31 + i), 0); holder.rotation.set(0, 0, shake * 0.4 * Math.sin(seconds * 37));
        continue;
      }
      holder.position.set(home + side * (0.25 + t * 0.62), SEA + 0.5 - Math.max(0, t - 6) * 0.12 + 0.05 * Math.sin(seconds * 1.4 + side), t * 0.12 * side);
      holder.rotation.set(0.05 * Math.sin(seconds + side), side * t * 0.035, side * -0.09 + 0.05 * Math.sin(seconds * 1.2));
    }
    // The plane people walk on, with the logs square below it. Going over, it keeps its length.
    const n = Math.hypot(hx, 1, hz), k = 1 + (1 / Math.hypot(1, hx) - 1) * Math.min(1, Math.max(0, Math.abs(hx) - 0.4) * 3);
    deckwork.matrix.set(k, hx / n, 0, 0, -hx * k, 1 / n, -hz, 0, 0, hz / n, 1, 0, 0, 0, 0, 1);
    deckwork.matrixWorldNeedsUpdate = true;
    lantern.rotation.set(-hz + s.rateZ * 0.45, 0, hx - s.rateX * 0.45);

    const at = w.clock - s.surpriseAt;
    log.visible = !over && s.surprise === 0 && at < 6;
    log.position.set(-beam(w) - 0.35 - at * 0.6, SEA + 0.07, -0.4 + at * 0.5);
    log.rotation.set(0, 0.13 + at * 0.19, at * 0.5);
    fish.visible = !over && s.surprise === 1 && at < 1;
    fish.position.set(-8 + at * 16, SEA + 3.2 * Math.sin(at * Math.PI), s.lane);
    fish.rotation.z = Math.atan(0.69 * Math.cos(at * Math.PI));
    // They sit down on one side until somebody chases them off.
    gulls.forEach((bird, i) => {
      const off = s.surprise === 4 ? at : 0, flight = off * 1.4 + Math.max(0, 1 - at) * +(s.surprise === 2);
      bird.visible = !over && (s.surprise === 2 || (off > 0 && off < 2.5));
      const x = -CORE + 0.3 + i % 2 * 0.57 - flight * (5 + i), z = -1 + i * 0.95;
      bird.position.set(x, -hx * x - hz * z + 0.21 + flight * (3.2 + i * 0.6), z);
      bird.rotation.set(0, i * 1.7 + (off ? 3 : 0), Math.min(1, flight) * 0.35 * Math.sin(seconds * 13 + i));
    });
    high.forEach((bird, i) => {
      const a = seconds * 0.13 + i * 1.7, r = 8 + i * 2.2;
      bird.position.set(r * Math.sin(a) + 3, 8 + i * 0.7 + Math.sin(seconds * 0.4 + i), -22 + r * Math.cos(a));
      bird.rotation.set(0, a + half, -0.3 + 0.12 * Math.sin(seconds * 5 + i)); bird.scale.setScalar(1.7);
    });
    place.move(seconds);
    water.material.uniforms.time.value = seconds;
    water.material.uniforms.heel.value.set(hx, hz);
    water.material.uniforms.raft.value.x = over ? BEAM : beam(w);
    s.barrels.forEach((b, i) => {
      const item = cargo[i];
      if (b.away && !wet[8 + i] && !turn) splash(b.x, b.z, 0.8, seconds);
      wet[8 + i] = b.away;
      item.visible = !b.away && !s.done;
      item.position.set(b.x, -hx * b.x - hz * b.z + 0.505, b.z);
      item.rotation.set(b.roll, i * 1.1, -hx);
    });
    const winner = s.done ? leader(w) : s.rest ? s.victor : s.last;
    if (winner >= 0 && people[winner]) people[winner].head.add(hat); else hat.removeFromParent();
    const self = w.players[me];
    arrow.visible = !s.done && w === played.world && !!self && !s.rest;
    if (arrow.visible) {
      const y = self.y + (s.wet[me] ? 2.05 : 2.2) + 0.08 * Math.sin(seconds * 5);
      arrow.position.set(self.x, y, self.z); arrow.rotation.y = seconds * 2;
      near = now < 4 ? 1.35 : near + (1 - near) * (1 - Math.exp(-dt * 3));
      arrow.scale.setScalar(near);
    }
    bits.end();
  };
}
