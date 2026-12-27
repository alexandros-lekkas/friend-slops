import { tableHands } from '../reach';
import * as THREE from 'three';
import { Kit, Screen } from '../../party/kit';
import { CRAPS, PLACES } from '../../sim/room';
import type { World } from '../../sim/world';
import { CHIP, type Scene, type Tables } from '../../render/tables';
import { BODY, BRASS, LEATHER_RED, TOP, betRing, panels, sunburst } from '../../render/furniture';
import { moved, pad, rounded, stripes, sweep, type Outline } from '../../render/joinery';
import { INK, cloth, words } from '../../render/prints';
import { DISPLAY } from '../../render/art';
import { Stakes, chipColor, ease, nearest, payday, type Spot } from '../chips';
import { SIZE, Throw, faces, type Pose } from './dice';
import { watch } from '../pins';
import { PASS, boxes } from './boxes';
import { CRAPS_ROLL, shooter } from './rules';

const Z = CRAPS.z - 0.4, LINE = 0x8a5c26;
/** Where the chips of a seat lie along a box. */
const along = (seat: number, pick: number) => (seat < 3 ? seat - 3.35 : seat - 1.65) * (pick ? 0.26 : 0.33);

const DOTS = [
  [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]],
  [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]],
  [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
];

function die(): THREE.Group {
  const kit = new Kit().box('gloss', 0xf3e6c8, SIZE, SIZE, SIZE, {}, 0.042);
  for (const [i, [x, z]] of faces.entries()) {
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, 0, z));
    for (const [u, v] of DOTS[i]) {
      const pip = new THREE.CircleGeometry(SIZE * 0.1, 16).rotateX(-Math.PI / 2).translate(u * SIZE * 0.27, SIZE / 2 + 0.0012, v * SIZE * 0.27).applyMatrix4(turn);
      kit.add('gloss', 0x1c1218, pip);
    }
  }
  return kit.build();
}

function table(tables: Tables) {
  const k = tables.side.from(CRAPS.x, 0, Z);
  const w = 3.62, d = 2.14;
  const rim = (r: number, by = 0): Outline => rounded(w - by * 2, d - by * 2, [r, r, r, r], 7);
  // Padded rail with a brass cap on every corner and a brass line under it.
  const side = 0.16, high = 0.23, y = 0.925;
  const mid = rim(0.16, side / 2);
  k.add('leather', LEATHER_RED, sweep(mid, pad(0, y, side, high, 10, 0.5)));
  const cap = pad(0, y, side + 0.02, high + 0.02, 10, 0.5);
  const cx = w / 2 - side / 2, cz = d / 2 - side / 2;
  for (let c = 0; c < 4; c++) {
    const a = c * Math.PI / 2, sx = c < 2 ? 1 : -1, sz = c === 0 || c === 3 ? 1 : -1, q = 0.16;
    const bow: Outline = Array.from({ length: 9 }, (_, i) => { const b = a + (i / 8) * Math.PI / 2; return [sx * (cx - q) + Math.sin(b) * q, sz * (cz - q) + Math.cos(b) * q]; });
    bow.unshift([bow[0][0] - Math.cos(a) * 0.05, bow[0][1] + Math.sin(a) * 0.05]);
    const end = a + Math.PI / 2;
    bow.push([bow[9][0] + Math.cos(end) * 0.05, bow[9][1] - Math.sin(end) * 0.05]);
    k.add('metal', BRASS, sweep(bow, cap, false));
  }
  // Darker brass: a lamp mirrored in a long bright line would burst.
  k.add('metal', LINE, sweep(rim(0.2), [[-0.03, 0.79], [0.006, 0.794], [0.012, 0.806], [0.006, 0.818], [-0.03, 0.822]]));
  // Ribbed rubber on the inside, and a brass bead over the seam where the padding meets it.
  const inside = rim(0.1, side + 0.012);
  k.add('satin', 0x2b1c22, sweep(inside, [[0, 0.985], [0, TOP - 0.01]]));
  k.add('satin', 0x46323a, stripes(rim(0.1, side + 0.014), 0.04, 0.985, TOP - 0.01));
  k.add('metal', LINE, sweep(inside, [[0.018, 0.996], [-0.004, 0.999], [-0.014, 0.988], [-0.004, 0.977]]));
  // Two steps of walnut on a brass foot.
  k.add('wood', BODY, sweep(rim(0.16, 0.2), [[-0.2, 0.5], [-0.14, 0.5], [-0.02, 0.76], [0.06, 0.8]]));
  k.add('wood', BODY, sweep(rim(0.14, 0.4), [[-0.02, 0.1], [0, 0.51]]));
  panels(k, rim(0.14, 0.4), 0.16, 0.455, (y) => -0.02 * (0.51 - y) / 0.41);
  k.add('metal', BRASS, sweep(rim(0.12, 0.36), [[0, 0], [0, 0.075], [-0.02, 0.1], [-0.09, 0.105]]));
  // A ledge at the far end with the bank's chips and the stick.
  const back = -d / 2 + side + 0.1;
  k.box('satin', 0x2a1c22, w - side * 2 - 0.06, 0.09, 0.2, { y: TOP + 0.03, z: back }, 0.02);
  k.box('metal', LINE, w - side * 2 - 0.06, 0.012, 0.012, { y: TOP + 0.074, z: back + 0.096 }, 0.004);
  [0, 0, 3, 3, 1, 1].forEach((color, i) => { for (let n = 0; n < 3; n++) tables.rack.push([CRAPS.x - 1.25 + i * 0.125, TOP + 0.085 + n * 0.019, Z + back, CHIP[color]]); });
  const hook = new THREE.CatmullRomCurve3([[0.12, 0], [1.02, 0], [1.14, -0.01], [1.17, 0.04], [1.12, 0.085], [1.04, 0.08]].map(([a, b]) => new THREE.Vector3(a, TOP + 0.108, back + 0.0 + b - 0.02)), false, 'catmullrom', 0.3);
  k.add('wood', 0x4a2413, new THREE.TubeGeometry(hook, 22, 0.019, 7));
  for (const [x, by] of [[0.13, -0.02], [1.05, 0.06]]) k.tube('metal', BRASS, 0.0225, 0.0225, 0.075, { x, y: TOP + 0.108, z: back + by, rz: Math.PI / 2 }, 8);
  for (const x of [0.3, 0.85]) k.box('metal', BRASS, 0.03, 0.05, 0.05, { x, y: TOP + 0.09, z: back - 0.02 }, 0.01);

  tables.tumbler(CRAPS.x - 0.32, TOP + 0.075, Z + back);
  tables.loose(CRAPS.x - 0.1, TOP + 0.075, Z + back - 0.02, [3, 0, 3]);

  const print = (reverse: boolean) => cloth(3.4, 1.9, '#1c4a38', (g) => {
    const box = (x: number, z: number, w: number, d: number, thick: number, r: number) => { g.lineWidth = thick; g.beginPath(); g.roundRect(x - w / 2, z - d / 2, w, d, r); g.stroke(); };
    // The dice land in a fan that opens towards the players. Its rays go on, faintly, over the whole cloth.
    g.save(); g.beginPath(); g.rect(-1.55, -0.83, 3.1, 1.66); g.clip();
    sunburst(g, 0, -0.66, 0.68, 2.2, 25, -0.1, Math.PI + 0.1);
    sunburst(g, 0, -0.66, 0.14, 0.56, 11, 0, Math.PI);
    for (const [r, thick] of [[0.62, 0.013], [0.585, 0.005], [0.12, 0.01]]) { g.lineWidth = thick; g.beginPath(); g.arc(0, -0.66, r, 0, Math.PI); g.stroke(); }
    g.restore();
    box(0, 0, 3.12, 1.68, 0.012, 0.08); box(0, 0, 3.05, 1.61, 0.005, 0.06);
    for (const [i, text] of ['PASS 2×', "DON'T 2×"].entries()) {
      const { z, w: long, d: deep } = PASS[i];
      g.fillStyle = i ? '#1a4434' : '#17402f'; g.beginPath(); g.roundRect(-long / 2, z - deep / 2, long, deep, 0.05); g.fill();
      g.fillStyle = INK;
      box(0, z, long, deep, 0.013, 0.05); box(0, z, long - 0.05, deep - 0.05, 0.005, 0.035);
      g.save(); g.translate(0, z); if (reverse) g.rotate(Math.PI);
      words(g, text, 0, 0, i ? 0.085 : 0.13); g.restore();
      for (let seat = 0; seat < 6; seat++) betRing(g, along(seat, i), z, i ? 0.075 : 0.1);
    }
    for (const s of [-1, 1]) for (const [r, thick] of [[0.15, 0.011], [0.115, 0.005]]) {
      const x = s * 1.18, z = -0.42;
      g.lineWidth = thick; g.beginPath(); g.moveTo(x, z - r * 1.3); g.lineTo(x + r, z); g.lineTo(x, z + r * 1.3); g.lineTo(x - r, z); g.closePath(); g.stroke();
    }
  });
  const front = print(false), felt = tables.cloth(moved(rim(0.1, side - 0.01), CRAPS.x, Z), TOP, front, 3.4, 1.9, CRAPS.x, Z);
  let backPrint: THREE.Texture | undefined;
  watch(felt);
  tables.rug(rounded(6, 4.6, [2.2, 1.6, 1.6, 2.2], 16), CRAPS.x, CRAPS.z + 0.35, 0x48102a, 0x073c3a);
  return (reverse: boolean) => { felt.material.map = reverse ? backPrint ??= print(true) : front; };
}

export function scene(tables: Tables, ids: number[]): Scene {
  const root = tables.root;
  const dice = [die(), die()];
  const face = table(tables);
  // The point, on a white puck.
  const puck = new Kit().tube('gloss', 0xf3e6c8, 0.1, 0.105, 0.03, {}, 28).ring('metal', BRASS, 0.1, 0.007, { y: 0.012, rx: Math.PI / 2 }).build();
  const said = new Screen(0.12, 0.12, 128, 128, 0.9);
  said.mesh.rotation.x = -Math.PI / 2;
  said.mesh.position.y = 0.0165;
  puck.add(said.mesh);
  puck.scale.set(1.24, 1, 1.24);
  puck.position.set(CRAPS.x - 0.75, TOP + 0.016, Z - 0.51);
  root.add(puck, ...dice);
  tables.stools(ids[0]);
  boxes.build(tables);
  const stakes = new Stakes(), house: Spot = [CRAPS.x - 0.95, Z - 0.6];
  /** Where the dice lay last, and the throw they are in or came from. */
  let lay: Pose[] = [], flight: Throw[] = [], thrown = '';
  let world: World | undefined;
  /** 1 is close to the dice: from the throw until everybody has read them. */
  const close = () => {
    const t = world?.tables[ids[0]], since = (world?.clock ?? 0) - (t?.since ?? 0);
    if (t?.phase === 'run') return ease(0.2, 0.9, since);
    return t && t.result.length && t.phase !== 'open' ? 1 - ease(0.45, 1.2, since) : 0;
  };
  return {
    held: tableHands,
    camera({ eye, target, portrait }) {
      const near = close();
      eye.x = CRAPS.x;
      eye.y = 1.65 + near * 0.29;
      target.set(CRAPS.x, TOP + 0.14, Z - near * 0.15);
      return { lens: (portrait ? 83 : 53) - near * (portrait ? 5 : 17), glance: near ? 0.025 : 0.1 };
    },
    frame(w, viewer) {
      world = w;
      const me = viewer === undefined ? undefined : w.players[viewer];
      const reverse = me?.at === ids[0] && PLACES[ids[0]].seats[me.seat].z < Z;
      face(reverse);
      said.mesh.rotation.z = reverse ? Math.PI : 0;
      boxes.frame(w.clock);
      const craps = w.tables[ids[0]], now = w.clock, since = now - craps.since;
      puck.visible = !!craps.point;
      if (craps.point) said.show(String(craps.point), (g) => {
        g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#1c1218'; g.font = `84px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(craps.point), 64, 70);
      });
      // The puck drops onto the cloth when there is a new point.
      if (craps.phase === 'count') puck.position.y = TOP + 0.016 + (since < 0.3 ? (1 - (since / 0.3) ** 2) * 0.35 : 0);
      // A place for every seat in both boxes, and a light round the chips of whoever rolls.
      const roller = shooter(w, craps, ids[0]), seats = PLACES[ids[0]].seats;
      if (craps.phase === 'open') stakes.clear();
      craps.bets.forEach((b) => {
        const seat = tables.seat(w, ids[0], b.p), at: Spot = [CRAPS.x + along(seat, b.pick), Z + PASS[b.pick].z], home = nearest(seats[seat], CRAPS.x, Z, 3, 1.62), color = chipColor(w, b.p);
        if (craps.phase === 'done') {
          payday(tables, since - 0.3, TOP, color, b.amt, b.pay ?? 0, at, house, home);
          if ((b.pay ?? 0) > b.amt && since < 2) tables.mark(at[0], TOP + 0.006, at[1]);
          return;
        }
        stakes.lay(tables, `${b.p}`, now, home, at, TOP, b.amt, color);
        if (b.p === roller) tables.mark(at[0], TOP + 0.006, at[1]);
      });
      // Between rounds they stay as they fell.
      const roll = craps.result.length > 1 ? craps.result : flight.length ? undefined : [2, 3], running = craps.phase === 'run';
      const key = roll ? roll.join() + (running ? craps.since : '') : thrown;
      if (roll && key !== thrown && (running || !thrown.startsWith(roll.join()))) {
        // A right-handed throw from the middle of the shooter's rail, seen from either side.
        const side = Math.sign(seats[tables.seat(w, ids[0], craps.shooter ?? -1)].z - Z);
        flight = dice.map((_, i) => new Throw(i, roll, new THREE.Vector2(side * 0.29, side * 0.53)));
        if (!lay.length) lay = flight.map((f) => f.rest);
        thrown = key;
      }
      dice.forEach((die, i) => {
        const { at, q } = running ? flight[i].at(Math.min(since, CRAPS_ROLL), lay[i]) : (lay[i] = flight[i].rest);
        die.position.set(CRAPS.x + at.x, TOP + at.y, Z + at.z);
        die.quaternion.copy(q);
      });
    },
  };
}
