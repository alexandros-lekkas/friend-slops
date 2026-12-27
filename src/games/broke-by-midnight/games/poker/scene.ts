import * as THREE from 'three';
import { Kit } from '../../party/kit';
import { POKER, POKER_ANGLES } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { DEALER2 } from '../../render/people';
import { BRASS, DARK, TOP, base, sunburst, dealerSide, lowLamp, rail } from '../../render/furniture';
import { halfMoon, rounded } from '../../render/joinery';
import { cloth } from '../../render/prints';
import { chipColor, ease, pile, slide, type Spot } from '../chips';
import { watch } from '../pins';
import { LARGE, lying, me, signs, turned } from './cards';
import { REVEAL, TURN } from './rules';

const rad = Math.PI / 180;
/** Half of the padding in front of one seat, as an angle. */
const HALF = 10.9 * rad;

export function scene(tables: Tables, ids: number[]): Scene {
  const x = POKER.x, z = POKER.z - 1.2;
  const CUPS = POKER_ANGLES.flatMap((deg) => [-1, -0.94, -0.6, -0.2, 0.2, 0.6, 0.94, 1].map((s) => deg * rad + s * HALF));
  const top = halfMoon(1.72, -0.04, 0.2, 2, CUPS);
  const k = tables.side.from(x, 0, z);
  // Eight shallow, round cushions that meet in a seam between the seats. The edge at the cloth stays one clean line.
  rail(k, top, { wide: 0.25, swell: ([a, b]) => {
    const at = Math.atan2(a, b), near = Math.min(...POKER_ANGLES.map((deg) => Math.abs(at - deg * rad))) / HALF;
    return [near < 1 ? 0.06 * (1 - near ** 2) : 0, 0];
  } });
  POKER_ANGLES.forEach((deg, i) => {
    const a = (deg + 5) * rad, put = { x: Math.sin(a) * 1.845, z: Math.cos(a) * 1.845, y: 0.957 };
    k.from(x, 0, z).add('metal', BRASS, new THREE.LatheGeometry([[0.088, -0.012], [0.084, 0.016], [0.066, 0.014], [0.062, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 18), put);
    k.add('satin', DARK, new THREE.CircleGeometry(0.066, 12).rotateX(-Math.PI / 2), { ...put, y: 0.965 });
    if (i === 1 || i === 4) tables.tumbler(x + put.x, 0.966, z + put.z);
  });
  k.from(x, 0, z);
  base(k, halfMoon(1.42, -0.02, 0.24, 30), { lean: 0.02 });
  dealerSide(tables, x, z, 0.02);
  tables.loose(x - 0.61, TOP, z + 0.21, [1, 3, 1, 2]);
  // One clear stretch of baize for the five shared cards.
  const print = cloth(3.5, 1.8, '#262f58', (g) => {
    g.translate(0, -0.9);
    sunburst(g, 0, 0, 0.3, 1.62, 24);
    for (const r of [1.62, 1.59]) {
      g.lineWidth = 0.009; g.beginPath(); g.arc(0, 0, r, 0.08, Math.PI - 0.08); g.stroke();
    }
    g.lineWidth = 0.006;
    g.beginPath(); g.roundRect(-0.685, 0.59, 1.37, 0.4, 0.04); g.stroke();
  });
  watch(tables.cloth(top.map(([a, b]) => [a + x, b + z]), TOP, print, 3.5, 1.8, x, z + 0.9));
  tables.rug(rounded(6.6, 4.8, [2.6, 2, 2, 2.6], 20), POKER.x, POKER.z + 0.1, 0x141d48, 0x1b2758);
  tables.stools(ids[0]);
  const button = new Kit().tube('satin', 0xc9b48a, 0.056, 0.062, 0.026, {}, 24).ring('metal', BRASS, 0.04, 0.005, { y: 0.013, rx: Math.PI / 2 }).build(false);
  tables.add(button);

  /** (out, side) before a seat: away from the dealer, and to the right. */
  const before = (seat: number, out: number, side = 0): Spot => { const a = POKER_ANGLES[seat] * rad; return [x + Math.sin(a) * out + Math.cos(a) * side, z + Math.cos(a) * out - Math.sin(a) * side]; };
  const POT: Spot = [x, z + 0.39], MUCK: Spot = [x - 0.42, z + 0.5], DECK: Spot = [x + 0.3, z + 0.3];
  /** What lay before each player, and what came on top of it when. */
  const stakes = new Map<number, { amt: number; old: number; at: number }>();
  let round = 0;
  const move = (a: Spot, b: Spot, s: number): Spot => { const k = 1 - (1 - Math.min(1, Math.max(0, s))) ** 2.4; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  /** A card on its way through the air. */
  const fly = (c: number, a: Spot, b: Spot, s: number, turn: number, y = 0.9, scale = 1) => {
    if (s <= 0) return;
    const [cx, cz] = move(a, b, s), hop = Math.sin(Math.min(1, s) * Math.PI);
    tables.card(c, cx, y + hop * 0.12, cz, turn + (1 - Math.min(1, s)) * 2, 0, hop * 0.03, scale);
  };
  // Seven cards in front of me, and at most two per opponent around the rail.
  const light = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.225, 0.31).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffce44 }), 22);
  light.frustumCulled = false;
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3();
  tables.add(light);
  const gold = (cx: number, y: number, cz: number, turn: number, scale: number) => {
    light.setMatrixAt(light.count++, matrix.makeRotationY(turn).scale(size.setScalar(scale)).setPosition(cx, y, cz));
  };

  return {
    staff: [DEALER2, POKER.x, POKER.z - 1.75, 0, 0],
    still(floor) { lowLamp(floor.k, { x: POKER.x, z: POKER.z - 0.4 }); },
    camera({ eye, target, box, portrait }) {
      eye.set(x, 3.25, z + 2.26);
      target.set(x, TOP, z + 0.96);
      box(x, TOP, z + 0.98, portrait ? 1.53 : 2.85, 0.1, 1.69);
      return 0;
    },
    hide(pose) { return pose.z > z + 0.5 && Math.abs(pose.x - x) < 1.8; },
    frame(w) {
      light.count = 0;
      const t = w.tables[ids[0]], k = t.poker, now = w.clock, my = me();
      signs.clear();
      turned.clear();
      lying.length = 0;
      button.visible = t.button !== undefined && Boolean(k?.hands.length);
      if (button.visible) { const [bx, bz] = before(t.button!, 1.76, 0.12); button.position.set(bx, TOP + 0.014, bz); }
      if (!k?.hands.length) { stakes.clear(); round = 0; return; }
      if (k.round !== round) { round = k.round; stakes.clear(); }
      const since = now - k.since, left = k.hands.filter((h) => !h.out), won = k.hands.filter((h) => h.won);
      signs.set('pot', [POT[0], TOP, POT[1] - 0.115]);
      const lit = new Set(won.flatMap((h) => h.best ?? []));
      k.board.forEach((card, j) => {
        const cx = x + (j - 2) * 0.265, cz = z + 0.79;
        const age = k.showing || k.round === 5 || (k.round > 2 && j < k.board.length - 1) ? 1 : since - (k.round === 2 ? j * REVEAL : 0);
        const y = 0.91 + (lit.has(card) ? 0.036 * ease(0, 0.32, since) : 0);
        if (lit.has(card)) gold(cx, y - 0.002, cz, 0, LARGE);
        lying.push([cx, y, cz, LARGE]);
        tables.flip(card, cx, y, cz, 0, Math.min(1, Math.max(0, age / 0.38)), LARGE);
      });
      k.hands.forEach((h, i) => {
        const a = POKER_ANGLES[h.seat] * rad, color = chipColor(w, h.p), home = before(h.seat, 1.95), mineNow = h.p === my;
        // --- Chips: thrown in front of the seat, swept into the pot when the round is over, and off to the winner.
        const lies = before(h.seat, 1.11), n = (i / k.hands.length) * Math.PI * 2, heap: Spot = [POT[0] + Math.sin(n) * 0.13, POT[1] + Math.cos(n) * 0.1];
        const fresh = h.was && k.round < 5 && since < 0.55 ? h.was : 0, kept = h.all - h.bet - fresh;
        if (k.round === 5 && won.length) {
          const to = won[i % won.length], end = before(to.seat, 1.12, (i - (k.hands.length - 1) / 2) * 0.1);
          slide(tables, heap, end, TOP, h.all, color, since - 0.7, 0.8);
        } else if (kept > 0) pile(tables, heap, TOP, kept, color);
        if (fresh) slide(tables, k.round === 1 ? before(h.seat, 1.5) : lies, heap, TOP, fresh, color, since, 0.55);
        if (h.bet) {
          let s = stakes.get(h.p);
          if (!s) stakes.set(h.p, (s = { amt: h.bet, old: 0, at: now }));
          if (s.amt !== h.bet) stakes.set(h.p, (s = { amt: h.bet, old: s.amt, at: now }));
          if (now - s.at < 0.45) {
            if (s.old) pile(tables, lies, TOP, s.old, color);
            slide(tables, before(h.seat, 1.6), lies, TOP, h.bet - s.old, color, now - s.at, 0.45);
          } else pile(tables, lies, TOP, h.bet, color);
        }
        // Hole cards stay large and facing me. Only live opponents turn theirs at showdown.
        const around = Math.sign(a) * (19 + 19 * Math.floor(Math.abs(h.seat - 3.5))) * rad;
        const [px, pz] = mineNow ? [x, z + 1.69] : [x + 1.73 * Math.sin(around), z + 1.73 * Math.cos(around)];
        signs.set(h.p, [px, 0.91, pz]);
        const show = k.round === 5 ? 2 : (since - left.indexOf(h) * TURN - 0.2) / 0.36;
        if (k.showing && show > 1.15) turned.add(h.p);
        h.cards.forEach((c, j) => {
          const side = j ? 1 : -1, scale = mineNow ? LARGE : 0.9;
          // Leave a full pair's width clear in front of the viewer, even at an eight-way showdown.
          const turn = mineNow ? side * -0.07 : around;
          const at: Spot = mineNow ? [x + side * 0.138, z + 1.34] :
            [x + 1.44 * Math.sin(turn) + side * 0.094 * Math.cos(turn), z + 1.44 * Math.cos(turn) - side * 0.094 * Math.sin(turn)];
          const age = k.round === 1 ? since - (j * k.hands.length + i) * 0.045 : 2;
          const up = h.won && lit.has(c) ? ease(0, 0.32, since) : 0, y = 0.91 + j * 0.004 + up * 0.04;
          if (h.out) {
            fly(52, at, MUCK, (now - h.at) / 0.4 - j * 0.08, a, 0.89 + (i * 2 + j) * 0.002);
          } else if (mineNow) {
            lying.push([at[0], y, at[1], scale]);
            if (up) gold(at[0], y - 0.002, at[1], turn, scale);
            fly(c, DECK, at, age / 0.31, turn, y, scale);
          } else if (k.showing) {
            // On portrait, these pairs turn in the tray. Don't crop a second pair at either edge.
            if (my !== undefined && innerWidth < innerHeight) return;
            lying.push([at[0], y, at[1], scale]);
            if (up) gold(at[0], y - 0.002, at[1], turn, scale);
            tables.flip(c, at[0], y, at[1], turn, Math.min(1, Math.max(0, show - j * 0.15)), scale);
          } else if (age < 0.33) fly(52, DECK, home, age / 0.33, a);
        });
      });
      if (light.count) light.instanceMatrix.needsUpdate = true;
    },
  };
}
