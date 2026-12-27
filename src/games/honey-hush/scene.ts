import { BufferGeometry, Color, DataTexture, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Object3D, Points, PointsMaterial, Quaternion, Vector3 } from 'three';
import type { Anchors } from '../game';
import { ball, shape, smooth, solid, tube } from '../../render/kit';
import { GLOW, SMOOTH } from '../../render/patterns';
import { day, type LitScene, type Mood } from '../../render/light';
import { bear } from './bear';
import { cave, ground, jar, lantern } from './cave';
import './honey.css';
import { BIG, BIG_WORTH, carried, caught, ROUND, type HoneyWorld } from './rules';

export const winter: Mood = {
  ...day, sun: ['#a9c4f5', 1.15], sky: ['#8fa9dc', '#8a5230', 0.62],
  direction: [-0.55, 0.75, 0.75], fog: ['#7f95c2', 0.018], zenith: '#46629c', air: 0.004,
  exposure: 1.42, lamps: [15, 1.7, 4], bloom: 0.35, glow: 1, saturation: 1.1,
};
const { sin, cos, PI, max, min, exp } = Math;
const BEAR = -7.6;
/** The world the pictures are drawn from, for `pose`. */
let now: HoneyWorld | undefined;

/** Head first in the snow, their legs go on running. */
export function legs(id: number, runner: object): void {
  if (now?.clock && caught(now, id)) Object.assign(runner, { speed: 5.4, grounded: true });
}

/** Where somebody stands now, for sparks and dust. */
export const spot = (seat = 0) => now?.players[seat] ?? { x: 0, y: 0, z: 0 };

/** Both arms round whatever they took. A shove is both hands out. */
export function hands(w: HoneyWorld, id: number, time: number, { arms }: { arms: (side: number, lift: number, spread: number, bend: number) => void }): void {
  const bag = w.state.pockets[id], shoved = w.clock - bag.shoved, held = w.clock - bag.flight;
  for (const side of [0, 1]) {
    const sign = side ? 1 : -1;
    if (caught(w, id)) arms(side, -2.2 + sin(time * 19 + side * 2) * 0.7, sign * (0.7 + sin(time * 13) * 0.3), held < 0.3 ? -0.2 : -0.5);
    else if (shoved < 0.32) arms(side, -1.55 + max(0, shoved - 0.14) * 4, sign * 0.06, -0.08);
    else if (w.clock < bag.bump + 0.12) arms(side, -2 + sin(time * 26 + side * 3) * 0.6, sign * 1, -0.3);
    else if (bag.honey || bag.big) arms(side, bag.big ? -0.95 : -0.8, sign * (bag.big ? 0.42 : 0.12), bag.big ? -0.5 : -0.95);
  }
}

const UP = new Vector3(0, 1, 0), SPOT = new Vector3(), SIZE = new Vector3(), TURN = new Quaternion(), M = new Matrix4();

/** Clods of snow and drops of honey, all in one draw. */
function clods(scene: LitScene) {
  const many = 90, mesh = new InstancedMesh(ball(1, 7), new MeshStandardMaterial({ roughness: 0.7 }), many);
  const bits = Array.from({ length: many }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, r: 0, life: 0 }));
  mesh.frustumCulled = false; mesh.castShadow = true;
  const white = new Color('#e8f1f8');
  for (let i = 0; i < many; i++) mesh.setColorAt(i, white);
  scene.add(mesh);
  let next = 0;
  return {
    burst(x: number, y: number, z: number, count: number, color: string, force: number, r = 0.09) {
      const paint = new Color(color);
      for (let i = 0; i < count; i++) {
        const a = i * 2.4, k = 0.4 + (i * 0.618) % 1 * 0.8, id = next = (next + 1) % many;
        Object.assign(bits[id], { x, y, z, vx: sin(a) * force * k * 0.55, vy: force * (0.5 + (i * 0.37) % 1 * 0.7), vz: cos(a) * force * k * 0.55, r: r * (0.5 + k), life: 1 });
        mesh.setColorAt(id, paint);
      }
      mesh.instanceColor!.needsUpdate = true;
    },
    frame(dt: number) {
      bits.forEach((b, i) => {
        if (b.life > 0) {
          b.vy -= 13 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
          if (b.y < 0.03) { b.y = 0.03; b.vx = b.vz = b.vy = 0; b.life -= dt * 0.9; }
        }
        mesh.setMatrixAt(i, M.compose(SPOT.set(b.x, b.y, b.z), TURN.identity(), SIZE.setScalar(b.life > 0 ? b.r * min(1, b.life * 2) : 0)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function bee() {
  const g = new Group(), wings = new Group();
  g.add(solid([
    shape(ball(1, 12), '#f0ae2e', SMOOTH, { size: [0.075, 0.07, 0.1] }), shape(tube(0.074, 0.074, 0.03, 12), '#2c1c17', SMOOTH, { at: [0, 0, 0.012], turn: [PI / 2, 0, 0] }),
    shape(tube(0.055, 0.055, 0.025, 12), '#2c1c17', SMOOTH, { at: [0, 0, -0.06], turn: [PI / 2, 0, 0] }), shape(ball(1, 10), '#2c1c17', SMOOTH, { at: [0, 0.01, 0.1], size: [0.05, 0.05, 0.045] }),
  ], smooth), wings);
  wings.add(solid([-1, 1].map((s) => shape(ball(1, 8), '#f5efe0', SMOOTH, { at: [s * 0.09, 0.07, 0], size: [0.085, 0.008, 0.045] })), smooth));
  return Object.assign(g, { wings });
}

const JAR = '<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M6 3h12v4H6z" fill="#f5d9a0"/><path d="M5 8h14l2 5v11q0 3-3 3H6q-3 0-3-3V13z" fill="currentColor"/><path d="M8 13h8v8H8z" fill="#ffe6a8"/></svg>';

export function scene(scene: LitScene, signal: AbortSignal) {
  const hud = document.createElement('div'), shade = document.createElement('div');
  hud.className = 'honey-hud'; shade.className = 'honey-shade';
  hud.innerHTML = `<div class="honey-bag">${JAR.repeat(3)}</div><div class="honey-bank"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 12h3v9h5v-6h4v6h5v-9h3z" fill="#f6e8cf"/></svg><b>0</b></div><time></time>`;
  hud.hidden = shade.hidden = true;
  document.body.append(shade, hud);
  signal.addEventListener('abort', () => { hud.remove(); shade.remove(); now = undefined; }, { once: true });
  const held = [...hud.querySelectorAll('.honey-bag svg')], bank = hud.querySelector('b')!, time = hud.querySelector('time')!;

  scene.add(ground());
  // The bear belongs to the cave, or it would fade like any loose thing before the camera.
  const den = cave(); scene.add(den);
  const post = lantern(); post.position.set(-5.6, 0, 5); scene.add(post);
  const sleeper = bear(); sleeper.root.position.z = BEAR; den.add(sleeper.root);
  const prize = jar(true); scene.add(prize);
  const stores = Array.from({ length: 24 }, (_, i) => {
    const p = jar(), layer = i < 12 ? 0 : i < 20 ? 1 : 2, at = i - [0, 12, 20][layer], wide = [4, 4, 2][layer];
    p.position.set(-5.05 + (at % wide) * 0.37 + layer * 0.06 + (layer > 1 ? 0.3 : 0), 0.31 + layer * 0.4, 5.75 + Math.floor(at / wide) * 0.42 + layer * 0.12);
    p.scale.setScalar(0.66); scene.add(p);
    return p;
  });
  const spare = Array.from({ length: 12 }, () => { const p = [jar(), jar(true)]; scene.add(...p); return p; });
  const bees = Array.from({ length: 5 }, () => { const b = bee(); scene.add(b); return b; });
  const bits = clods(scene);
  const flakes = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) flakes.set([sin(i * 9.7) * 14, (i * 1.37) % 8, 3.6 + (i * 1.93) % 18], i * 3);
  const fall = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(flakes, 3));
  // Round flakes. A bare point is a square.
  const round = new DataTexture(new Uint8Array(Array.from({ length: 256 }, (_, i) => [255, 255, 255, 255 * max(0, min(1, 1.6 - Math.hypot(i % 16 - 7.5, Math.floor(i / 16) - 7.5) / 5))]).flat()), 16, 16);
  round.needsUpdate = true;
  const snowfall = [0, 8].map(() => { const p = new Points(fall, new PointsMaterial({ map: round, size: 0.05, color: '#eef5fb', transparent: true, opacity: 0.75, depthWrite: false })); scene.add(p); return p; });
  const LAMPS: [number, number, number, string, number][] = [[-3.6, 2.5, -4.6, '#ff9d3a', 26], [3.6, 2.5, -4.6, '#ff9d3a', 26], [0.4, 4.2, -2.6, '#ffc583', 34], [0, 2.6, -11.4, '#ff9a2e', 46]];
  scene.lights.forEach((light, i) => { const [x, y, z, color] = LAMPS[i]; light.position.set(x, y, z); light.color.set(color); });

  /** Three in the arms, one on top of the other, and the big one alone. */
  const loads: { small: Group[]; big: Group; root: Group; count: number }[] = [];
  const crown = new Group();
  crown.add(solid([shape(tube(0.27, 0.25, 0.13, 20), '#f2a52c', SMOOTH), ...Array.from({ length: 7 }, (_, i) => {
    const a = i / 7 * PI * 2, up = i % 2 ? 0.12 : 0.19;
    return [shape(tube(0.09, 0.09, 0.05, 6), '#e8a02a', GLOW, { at: [sin(a) * 0.265, up, cos(a) * 0.265], turn: [PI / 2, 0, -a] }), shape(ball(1, 8), '#e08a1c', SMOOTH, { at: [sin(a + 0.4) * 0.262, -0.1, cos(a + 0.4) * 0.262], size: [0.035, 0.07 + i % 3 * 0.03, 0.03] })];
  }).flat()], smooth));
  crown.position.y = 0.14; crown.rotation.z = -0.12;
  const were: { stage: string; big: boolean }[] = [];
  let alert = 0;
  return (w: HoneyWorld, dt: number, seconds: number, me: number, people: Anchors[]) => {
    now = w;
    const s = w.state, playing = w.clock > 0 && w.clock < ROUND;
    alert += ((s.phase === 'watch' ? 1 : s.phase === 'stir' ? 0.45 : 0) - alert) * (1 - exp(-dt * 6));
    sleeper.pose(w, dt, seconds, BEAR);
    scene.lights.forEach((light, i) => { light.intensity = LAMPS[i][4] * (1 + sin(seconds * (3 + i * 0.7) + i * 2) * 0.05 + sin(seconds * 11 + i) * 0.02) * (i < 2 ? 1 - alert * 0.35 : 1); });
    hud.hidden = shade.hidden = !playing;
    shade.style.opacity = String(alert * 0.75);
    const pocket = s.pockets[me];
    if (pocket && playing) {
      const have = pocket.big ? 3 : pocket.honey, left = Math.ceil(ROUND - w.clock);
      held.forEach((icon, i) => icon.classList.toggle('full', i < have));
      hud.classList.toggle('big', pocket.big);
      hud.setAttribute('aria-label', `${pocket.big ? BIG_WORTH : pocket.honey} carried, ${pocket.bank} home, ${left} seconds left`);
      if (bank.textContent !== String(pocket.bank)) {
        bank.textContent = String(pocket.bank);
        if (pocket.bank) bank.parentElement!.animate([{ scale: 1.5 }, { scale: 1 }], { duration: 380, easing: 'ease-out' });
      }
      time.textContent = String(left); time.classList.toggle('late', left <= 10);
    }
    prize.visible = w.clock >= s.bigAt;
    prize.position.set(BIG.x, 0.02 + max(0, 1 - (w.clock - s.bigAt) * 3) * 0.5, BIG.z - 0.5);
    prize.rotation.y = sin(seconds * 0.7) * 0.2;
    spare.forEach(([small, big], i) => {
      const d = s.drops[i];
      small.visible = !!d && !d.big; big.visible = !!d?.big;
      if (!d) return;
      const t = min(1, (w.clock - d.at) / 0.45), roll = min(1, (w.clock - d.at) / 0.9), y = 1.1 * (1 - t) + sin(t * PI) * 0.7 + (t === 1 ? Math.abs(sin((roll - 0.5) * 2 * PI)) * 0.12 * (1 - roll) : 0);
      const pot = d.big ? big : small;
      pot.position.set(d.x, y + 0.02, d.z); pot.rotation.set((1 - roll) * 5, d.x * 9, (1 - roll) * 3);
    });
    const best = max(...s.pockets.map((p) => p.bank), 0), first = best ? s.pockets.findIndex((p) => p.bank === best) : -1;
    crown.visible = first >= 0 && w.clock > 0;
    if (first >= 0 && people[first] && crown.parent !== people[first].head) people[first].head.add(crown);
    for (const p of w.players) {
      const hold = people[p.id], bag = s.pockets[p.id];
      if (!hold?.chest.parent || !bag) continue;
      let load = loads[p.id];
      if (!load) {
        const root = new Group(), small = [0, 1, 2].map((i) => { const pot = jar(); pot.position.set(sin(i * 4) * 0.04, i * 0.31, 0); pot.scale.setScalar(0.55); root.add(pot); return pot; }), big = jar(true);
        big.scale.setScalar(0.85); root.add(big);
        load = loads[p.id] = { root, small, big, count: 0 };
      }
      if (load.root.parent !== hold.chest) hold.chest.add(load.root);
      load.root.visible = playing;
      const count = bag.big ? 5 : bag.honey, sway = min(1, Math.hypot(p.vx, p.vz) / 4);
      load.root.position.set(0, (bag.big ? -0.3 : -0.2), 0.36);
      load.root.scale.setScalar(1 + (load.count < count ? 0.35 : 0));
      load.count += (count - load.count) * (1 - exp(-dt * 12));
      load.root.rotation.z = sin(seconds * 8 + p.id) * 0.07 * sway;
      load.small.forEach((pot, i) => { pot.visible = i < bag.honey; pot.rotation.z = sin(seconds * 8 + p.id + i * 0.7) * 0.06 * i * sway; });
      load.big.visible = bag.big;
      // Whoever was caught leaves their feet out of it.
      const was = were[p.id] ??= { stage: '', big: false };
      if (!w.clock || !caught(w, p.id)) { was.stage = ''; continue; }
      const go = carried(bag, p.id, w.clock, w.state.luck);
      let root: Object3D = hold.chest;
      while (root.parent && root.parent !== scene) root = root.parent;
      if (go.stage !== was.stage) {
        if (go.stage === 'snow') bits.burst(go.x, 0.15, go.z + 0.2, 24, '#e8f1f8', 5, 0.055);
        if (go.stage === 'air') bits.burst(go.x, go.y + 1.2, go.z, 12, '#f2a52c', 3.4, 0.045);
        was.stage = go.stage;
      }
      const { x, y, z } = root.position;
      if (go.stage === 'held') {
        const k = min(1, go.t / 0.4);
        if (bag.paw >= 0) TURN.setFromAxisAngle(UP, (bag.paw ? -0.35 : 0.35) + PI + sin(go.t * 9) * 0.12 * k);
        else TURN.setFromAxisAngle(UP, 0);
        root.quaternion.slerp(TURN, k);
        root.rotateZ(sin(go.t * 17) * 0.13 * k);
      } else {
        // Over and over, and in head first.
        const end = go.stage === 'snow', lean = end ? sin(go.t * 21) * 0.09 * exp(-go.t * 2) : 0, out = end ? min(1, max(0, (go.t - 0.68) / 0.22)) : 0;
        const spin = end ? PI * (1 - out) : -PI + (1 + go.t / 0.85) * PI * 4;
        TURN.setFromAxisAngle(SPOT.set(1, 0, 0), spin + lean);
        root.quaternion.copy(TURN);
        root.rotateZ(end ? sin(go.t * 13) * 0.1 * (1 - out) : 0);
        const middle = 0.8, drop = end ? 0.42 * (1 - out) : 0;
        SPOT.set(0, -middle, 0).applyQuaternion(root.quaternion);
        root.position.set(x + SPOT.x, max(y, 0) + middle + SPOT.y - drop, z + SPOT.z);
      }
      root.updateMatrixWorld(true);
    }
    const total = s.pockets.reduce((sum, p) => sum + p.bank, 0);
    stores.forEach((p, i) => { p.visible = i < total; });
    bees.forEach((b, i) => {
      const t = seconds * (0.5 + i * 0.07) + i * 2.1, side = i % 2 ? 1 : -1, wide = 1.1 + i * 0.18;
      const at = (q: number) => SPOT.set(side * 3.7 + sin(q) * wide, 1.7 + sin(q * 2.3) * 0.35, -5 + cos(q * 1.3) * 0.9);
      const to = at(t + 0.05).clone(); b.position.copy(at(t)); b.lookAt(to.x, b.position.y, to.z);
      b.wings.scale.y = 1; b.wings.rotation.z = sin(seconds * 90 + i) * 0.4;
    });
    bits.frame(dt);
    snowfall.forEach((p, i) => { p.position.set(sin(seconds * 0.3) * 0.4, ((-seconds * 0.7) % 8) + i * 8, 0); });
  };
}
