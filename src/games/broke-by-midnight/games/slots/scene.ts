import { tableHands } from '../reach';
import * as THREE from 'three';
import { Kit, paint } from '../../party/kit';
import { PLACES, slotSide } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS } from '../../render/furniture';
import { fine } from '../../render/fittings';
import { board, frame, fuse, lean, loft, mix, outline, pane, pipe, LACQUER, NIGHT } from '../../render/deco';
import { reelStrip } from './art';
import { SWING, lever, place } from './lever';
import { faces, paying, STOPS } from './rules';

const WIDE = 0.31, TALL = 0.57, PITCH = 0.32, SHOWN = 1.54 / 6, BEND = 8;
const PIVOT = 1.4, MOST = 60;
const noise = (i: number) => { const n = Math.sin(i * 91.7 + 4.1) * 43758.5; return n - Math.floor(n); };

/** How far a reel still has to go: it jerks back, runs, stops dead and trembles. */
function left(since: number, stop: number, way: number): number {
  const KICK = 0.13;
  if (since < KICK) return way + Math.sin((since / KICK) * Math.PI / 2) * 0.045;
  if (since < stop) { const u = (since - KICK) / (stop - KICK); return (way + 0.045) * (1 - u) ** 1.25; }
  const after = since - stop;
  return -Math.exp(-13 * after) * Math.sin(after * 34) * 0.045;
}
/** Rays from a middle, brightest there. */
const rays = () => paint(512, 512, (g) => {
  g.scale(2, 2); g.translate(128, 128);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, fade = g.createRadialGradient(0, 0, 20, 0, 0, i % 2 ? 126 : 100);
    fade.addColorStop(0, '#ffcf70'); fade.addColorStop(1, '#ff9a2000');
    g.fillStyle = fade; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 128, a - 0.1, a + 0.1); g.fill();
  }
});

export function scene(tables: Tables, ids: number[]): Scene {
  // All reels are one mesh. Each keeps its own place on the strip: offset.y as a texture would have it.
  const reels = ids.map(() => [0, 1, 2].map(() => ({ offset: { y: 0 }, repeat: { y: SHOWN } })));
  Object.assign(tables, { reels }); // tools/look.mjs
  const drum = new THREE.PlaneGeometry(WIDE, TALL, 1, BEND);
  const at: number[] = [], uv: number[] = [], index: number[] = [];
  const p = drum.attributes.position, each = p.count;
  ids.forEach((s) => { for (let i = 0; i < 3; i++) {
    const first = at.length / 3, side = slotSide(PLACES[s].x);
    // A real reel is round: the middle comes forward.
    for (let v = 0; v < each; v++) at.push(PLACES[s].x + side * (0.425 - 0.075 * (p.getY(v) / (TALL / 2)) ** 2), 1.45 + p.getY(v), PLACES[s].z - side * ((i - 1) * PITCH + p.getX(v)));
    index.push(...Array.from(drum.index!.array, (n) => n + first));
    uv.push(...drum.attributes.uv.array);
  } });
  const strips = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    .setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(at.length), 3)).setIndex(index);
  tables.root.add(new THREE.Mesh(strips, new THREE.MeshBasicMaterial({ map: reelStrip(), vertexColors: true })));
  const shown = strips.attributes.uv as THREE.BufferAttribute, light = strips.attributes.color as THREE.BufferAttribute;

  // The arms, which go down when somebody plays.
  const arm = new Kit()
    .turned('metal', BRASS, [[0, 0], [0.07, 0], [0.07, 0.03], [0.045, 0.045], [0, 0.045]], { x: 0.705, rz: -Math.PI / 2 }, 20)
    .add('metal', BRASS, pipe([[0.73, 0, 0], [0.765, 0.004, 0], [0.805, 0.022, 0], [0.832, 0.058, 0], [0.84, 0.105, 0]], 0.028, 9, 9))
    .tube('metal', BRASS, 0.025, 0.028, 0.35, { x: 0.84, y: 0.275 }, 9)
    .tube('metal', BRASS, 0.034, 0.045, 0.05, { x: 0.84, y: 0.44 }, 14)
    .ball('satin', 0xd0182c, 0.095, { x: 0.84, y: 0.54 }, 20);
  const arms = new THREE.InstancedMesh(fuse(arm), mix(), ids.length);
  arms.castShadow = true;
  arms.frustumCulled = false;
  tables.root.add(arms);
  const m = new THREE.Matrix4(), turn = new THREE.Matrix4();

  // Coins that pour out of the tray when somebody wins, and rays of light behind the machine for a big one.
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, fine(14, 8)), new THREE.MeshStandardMaterial({ color: 0xffc64a, metalness: 0.75, roughness: 0.28, emissive: 0x5a3000 }), MOST);
  coins.count = 0;
  coins.frustumCulled = false;
  const glory = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: rays() }));
  glory.rotation.y = Math.PI / 2;
  glory.visible = false;
  tables.root.add(coins, glory);
  const wins = new Map<number, { since: number; big: boolean }>();
  const spot = new THREE.Vector3(), tilt = new THREE.Quaternion(), spinning = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  /** Where coin i is, `t` seconds after it left the tray: it flies, hops once and lies on the floor. */
  const fall = (i: number, t: number, X: number, z: number, big: boolean) => {
    const a = noise(i) * 2 - 1, far = 0.35 + noise(i + 40) * 0.95, up = big ? 4.2 + noise(i + 80) * 2 : 1.1 + noise(i + 80) * 1.1, G = 9.8;
    const land = (up + Math.sqrt(up * up + 2 * G * 0.24)) / G, hop = 0.24, on = Math.min(1, t / (land + hop));
    const y = t < land ? 0.25 + up * t - G / 2 * t * t : t < land + hop ? 0.02 + Math.sin((t - land) / hop * Math.PI) * 0.09 : 0.02;
    spot.set(X + slotSide(X) * (0.72 + far * on), y, z + a * 0.95 * on + (noise(i + 9) - 0.5) * 0.4);
    tilt.setFromEuler(spinning.set((1 - on) * 14 * (a + 0.3), i, (1 - on) * 11));
  };
  // Where the ball of an arm is: at rest, and pulled down.
  const ball = [0, SWING].map((a) => new THREE.Vector3(0.84, 0.54, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), a).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2)));
  const ends = [new THREE.Vector3(), new THREE.Vector3()];
  arms.onBeforeRender = (_r, _s, camera) => {
    if (lever.s < 0 || !(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    const { x, z } = PLACES[lever.s], side = slotSide(x);
    ends.forEach((v, i) => { v.copy(ball[i]); v.x = x + side * (v.x - 0.06); v.y += PIVOT; v.z = z + side * v.z; });
    place(camera, ends[0], ends[1], 0.095);
  };
  let before = 0;

  return {
    held: tableHands,
    still({ k, stools, sign }) {
      const body = loft([
        [0.12, 1.33, -0.55, 0.595], [0.2, 1.32, -0.545, 0.59], [0.34, 1.265, -0.525, 0.555], [0.5, 1.205, -0.5, 0.515], [0.66, 1.165, -0.485, 0.49],
        [0.8, 1.155, -0.475, 0.48], [0.9, 1.175, -0.47, 0.485], [0.98, 1.23, -0.47, 0.5], [1.04, 1.24, -0.47, 0.5],
      ], 0.085, 0.03);
      const head = loft([[0.98, 1.24, -0.47, 0.355], [2.3, 1.24, -0.45, 0.32]], 0.09, 0.085, 5);
      const foot = loft([[0.0, 1.42, -0.6, 0.65], [0.09, 1.42, -0.6, 0.65], [0.125, 1.385, -0.58, 0.63]], 0.09);
      const well = board(pane(0.92, 0.64, 0.06), 0.02);
      const rim = board(frame(0.98, 0.7, 0.035, 0.08), 0.035);
      const thin = board(frame(0.84, 0.56, 0.022, 0.04), 0.03, 0.005);
      const window = board(frame(1.1, 0.7, 0.075, 0.07), 0.13, 0.022);
      const ray = board(outline([[-0.018, 0.09], [0.018, 0.09], [0.056, 0.36], [-0.056, 0.36]]), 0.016, 0.007);
      const pan = board(frame(0.72, 0.17, 0.026, 0.05), 0.09, 0.01);
      const rest = board(pane(0.8, 0.34, 0.07), 0.026, 0.024);
      const gem = board(outline([[0, -0.108], [0.09, 0], [0, 0.108], [-0.09, 0]]), 0.03, 0.012);
      const seat = board(outline([[0, -0.128], [0.108, 0], [0, 0.128], [-0.108, 0]]), 0.014, 0.006);
      const neon = pipe([[0, -0.44, 0], [0, 0, 0], [0, 0.44, 0]], 0.0175, 1, 7);
      const screw = new THREE.SphereGeometry(0.014, fine(6, 5), fine(5, 3));
      const socket = new THREE.LatheGeometry([[0.07, 0], [0.068, 0.018], [0.048, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), fine(12, 8)).rotateX(Math.PI / 2);
      for (const s of ids) {
        const { x: X, z } = PLACES[s];
        stools(s);
        k.from(X, 0, z, slotSide(X) * Math.PI / 2);
        k.add('metal', BRASS, foot).add('satin', LACQUER, body).add('satin', LACQUER, head);

        // The door below: a fan in relief, a lock and a coin tray.
        const door = lean(0.54, 0.512, -0.185);
        k.add('satin', 0x5c0e1a, well, door(0, 0, 0)).add('satin', 0x7c1826, rim, door(0, 0, 0));
        k.add('metal', BRASS, thin, door(0, 0, 0));
        for (let i = -2; i <= 2; i++) k.add('satin', 0x93303b, ray, door(0, -0.17, 0.02, { rz: -i * 0.48 }));
        k.turned('metal', BRASS, [[0, 0], [0.062, 0], [0.062, 0.02], [0.05, 0.032], [0, 0.032]], door(0, 0.2, 0.02, { rx: Math.PI / 2 - 0.185 }), 24);
        k.tube('matte', NIGHT, 0.015, 0.015, 0.006, door(0, 0.206, 0.053, { rx: Math.PI / 2 - 0.185 }), 12).box('matte', NIGHT, 0.013, 0.034, 0.006, door(0, 0.19, 0.053), 0);
        k.add('metal', BRASS, pan, { y: 0.225, z: 0.655, rx: -Math.PI / 2 }).box('matte', 0x2c1a10, 0.69, 0.012, 0.14, { y: 0.24, z: 0.655 }, 0);

        // Deck and button.
        const deck = lean(1.055, 0.525, 0.2);
        k.box('metal', BRASS, 1.33, 0.075, 0.47, deck(0, 0, 0), 0.03);
        // An arm rest of buttoned leather, let into the brass.
        k.add('leather', 0x5a1220, rest, { ...deck(-0.17, 0.034, 0.012), rx: 0.2 - Math.PI / 2 });
        k.turned('metal', 0xa87430, [[0, 0], [0.125, 0], [0.125, 0.014], [0.105, 0.022], [0, 0.022]], deck(0.37, 0.036, 0.03), 28);
        k.turned('satin', 0x7df0a4, [[0, 0], [0.095, 0], [0.095, 0.04], [0.082, 0.052], [0, 0.054]], deck(0.37, 0.052, 0.03, { }), 28);

        // Reel window.
        k.box('matte', 0x0b070a, 1.02, 0.6, 0.03, { y: 1.45, z: 0.35 }, 0);
        k.add('metal', BRASS, window, { y: 1.45, z: 0.34 });
        for (const x of [-PITCH / 2, PITCH / 2]) k.box('metal', 0x7d5626, 0.014, 0.56, 0.05, { x, y: 1.45, z: 0.415 }, 0.006);
        for (const x of [-1, 1]) k.turned('metal', 0xf0c070, [[0.05, 0], [0.05, 0.014], [0.036, 0.026], [0, 0.028]], { x: x * 0.52, y: 1.45, z: 0.464, rx: Math.PI / 2 }, 12)
          .add('gloss', 0xd0182c, new THREE.ConeGeometry(0.03, 0.085, 4), { x: x * 0.488, y: 1.45, z: 0.492, rz: x * Math.PI / 2, sz: 0.5 });

        // Neon in brass channels.
        for (const x of [-0.587, 0.587]) {
          k.box('metal', BRASS, 0.058, 1.0, 0.036, { x, y: 1.6, z: 0.345, rx: -0.026 }, 0.012);
          k.add('glow', 0xff4d86, neon, { x, y: 1.6, z: 0.369, rx: -0.026, bright: 2.1 });
          for (const y of [-0.47, 0.47]) k.tube('metal', BRASS, 0.027, 0.027, 0.06, { x, y: 1.6 + y, z: 0.366 - y * 0.026 }, 8);
        }
        for (const x of [-0.27, 0, 0.27]) k.add('metal', BRASS, seat, { x, y: 1.99, z: 0.325, rx: -0.026 }).add('glow', 0xffd48a, gem, { x, y: 1.99, z: 0.33, rx: -0.026, bright: 1.15 });

        // The crown.
        for (let j = -2; j <= 2; j++) {
          const h = [0.4, 0.27, 0.15][Math.abs(j)], deep = 0.34 - Math.abs(j) * 0.03;
          k.add('metal', BRASS, loft([[2.265, 0.19, -0.02 - deep / 2, -0.02 + deep / 2], [2.27 + h, 0.19, -0.02 - deep / 2, -0.02 + deep / 2], [2.285 + h, 0.16, -0.005 - deep / 2, -0.035 + deep / 2]], 0.02, 0, 1), { x: j * 0.176 });
          k.add('metal', BRASS, socket, { x: j * 0.176, y: 2.285 + h - 0.085, z: -0.025 + deep / 2 });
          k.ball('glow', 0xffe2a0, 0.05, { x: j * 0.176, y: 2.285 + h - 0.085, z: -0.01 + deep / 2, sz: 0.7, bright: 1.7 }, 9);
        }

        // What the arm turns on.
        k.turned('metal', BRASS, [[0, 0], [0.175, 0], [0.175, 0.055], [0.155, 0.075], [0, 0.08]], { x: 0.615, y: PIVOT, z: -0.06, rz: -Math.PI / 2 }, 28);
        for (let i = 0; i < 4; i++) k.add('metal', 0x9a6c30, screw, { x: 0.694, y: PIVOT + Math.sin(i * 1.57 + 0.78) * 0.125, z: -0.06 + Math.cos(i * 1.57 + 0.78) * 0.125, sx: 0.5 });
      }
      sign('SLOTS', 0xff785c, 0.6, (PLACES[ids[0]].x + PLACES[ids[2]].x) / 2, 3.29, PLACES[ids[1]].z + 0.68);
    },
    event(view, e, w, me) {
      if (e.k === 'punch' && e.p === me) view.shake = 0.8;
      if (e.k === 'net' && ids.includes(e.s) && e.pay > 0) {
        const big = e.pay >= e.stake * 6;
        wins.set(e.s, { since: w.clock, big });
        if (big && e.p === me) view.shake = 0.25;
      }
    },
    camera({ x: X, z, target, box }) {
      target.y = 1.46;
      box(X + slotSide(X) * 0.425, target.y, z, 0, 0.9, 1.28);
      box(X - slotSide(X) * 0.06, PIVOT + 0.54, z - slotSide(X) * 0.84, 0.19, 0.19, 0.19);
    },
    frame(w) {
      let v = 0;
      const dt = Math.max(0, Math.min(0.1, w.clock - before));
      before = w.clock;
      ids.forEach((s, n) => {
        const t = w.tables[s];
        const from = faces(t), to = t.result.length ? t.result : from;
        const since = w.clock - t.since;
        const lit = t.phase === 'run' ? (since >= STOPS[2] ? paying(to) : []) : t.last ? paying(from) : [];
        reels[n].forEach((map, i) => {
          const rest = (symbol: number) => 1 - (symbol + 0.5) / 6 - SHOWN / 2;
          // Whole turns of the strip on top, so it leaves from what it showed.
          map.offset.y = rest(to[i]) + (t.phase === 'run' ? left(since, STOPS[i], 4 + i * 3 + rest(from[i]) - rest(to[i])) : 0);
          const hit = t.phase === 'run' && since >= STOPS[i] ? Math.max(0, 1 - (since - STOPS[i]) / 0.18) : 0;
          const last = t.phase === 'run' && since > STOPS[1] && since < STOPS[2];
          const base = last ? (i === 2 ? 1.14 : 0.69) : lit[i] ? 1.1 + Math.sin(w.clock * 7) * 0.2 : lit.some(Boolean) ? 0.36 : 0.84 + 0.4 * hit;
          for (let j = 0; j < each; j++, v++) {
            const up = drum.attributes.uv.getY(j);
            shown.setY(v, map.offset.y + up * SHOWN);
            // Darker where the reel turns away.
            const c = base * (1 - 0.72 * Math.abs(up * 2 - 1) ** 2.6);
            light.setXYZ(v, c, c, c * 0.97);
          }
        });
        const auto = t.phase === 'run' && since < 0.75 ? Math.sin(Math.min(1, since / 0.75) ** 0.6 * Math.PI) : 0;
        // In my own hand it follows the hand, then it springs back up, and does not go down a second time.
        const mine = lever.s === s;
        if (mine && !lever.held) lever.pull *= Math.exp(-9 * dt);
        if (mine && t.phase === 'done') lever.hand = false;
        const pull = mine && (lever.held || lever.hand) ? lever.pull : auto;
        const side = slotSide(PLACES[s].x);
        m.makeRotationY(side * Math.PI / 2).setPosition(PLACES[s].x - side * 0.06, PIVOT, PLACES[s].z).multiply(turn.makeRotationX(pull * SWING));
        if (mine) lever.knob.set(0.84, 0.54, 0).applyMatrix4(m);
        arms.setMatrixAt(n, m);
      });
      let n = 0;
      glory.visible = false;
      for (const [s, { since, big }] of wins) {
        const age = w.clock - since, z = PLACES[s].z, many = big ? 44 : 7;
        if (age < 0 || age > (big ? 4.4 : 2)) { wins.delete(s); continue; }
        for (let i = 0; i < many && n < MOST; i++) {
          const t = age - 0.1 - i * (big ? 0.045 : 0.05);
          if (t < 0) break;
          fall(i, t, PLACES[s].x, z, big);
          // At the end they sink into the carpet.
          spot.y -= Math.max(0, age - (big ? 3.9 : 1.6)) * 0.1;
          coins.setMatrixAt(n++, m.compose(spot, tilt, one));
        }
        if (!big) continue;
        glory.visible = true;
        glory.rotation.y = slotSide(PLACES[s].x) * Math.PI / 2;
        glory.position.set(PLACES[s].x - slotSide(PLACES[s].x) * 0.42, 2.1, z);
        glory.rotation.z = age * 0.5;
        glory.material.opacity = Math.min(1, age * 5) * Math.min(1, Math.max(0, 3.2 - age)) * (0.55 + Math.sin(age * 14) * 0.15);
      }
      coins.count = n;
      coins.instanceMatrix.needsUpdate = true;
      shown.needsUpdate = light.needsUpdate = arms.instanceMatrix.needsUpdate = true;
    },
  };
}
