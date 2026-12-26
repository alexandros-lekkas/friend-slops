import * as THREE from 'three';
import { Kit } from '../../party/kit';
import { POKER, SEAT_ANGLES } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { DEALER2 } from '../../render/people';
import { BRASS, DARK, TOP, base, cardPrint, dealerSide, lowLamp, rail } from '../../render/furniture';
import { halfMoon, rounded } from '../../render/joinery';
import { cloth } from '../../render/prints';
import type { World } from '../../sim/world';
import { cardTable } from '../cardtable';
import { chipColor, ease, pile, slide, type Spot } from '../chips';
import { watch } from '../pins';
import { lying, me, mine, signs, turned } from './cards';
import { TURN } from './rules';

const rad = Math.PI / 180;
/** Half of the padding in front of one seat, as an angle. */
const HALF = 13.6 * rad;

export function scene(tables: Tables, ids: number[]): Scene {
  const x = POKER.x, z = POKER.z - 1.2;
  const CUPS = SEAT_ANGLES.flatMap((deg) => [-1, -0.94, -0.6, -0.2, 0.2, 0.6, 0.94, 1].map((s) => deg * rad + s * HALF));
  const top = halfMoon(1.72, -0.04, 0.2, 2, CUPS);
  const k = tables.side.from(x, 0, z);
  // Six shallow, round cushions that meet in a seam between the seats. The edge at the cloth stays one clean line.
  rail(k, top, { wide: 0.25, swell: ([a, b]) => {
    const at = Math.atan2(a, b), near = Math.min(...SEAT_ANGLES.map((deg) => Math.abs(at - deg * rad))) / HALF;
    return [near < 1 ? 0.06 * (1 - near ** 2) : 0, 0];
  } });
  SEAT_ANGLES.forEach((deg, i) => {
    const a = (deg + 5) * rad, put = { x: Math.sin(a) * 1.845, z: Math.cos(a) * 1.845, y: 0.957 };
    k.from(x, 0, z).add('metal', BRASS, new THREE.LatheGeometry([[0.088, -0.012], [0.084, 0.016], [0.066, 0.014], [0.062, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 18), put);
    k.add('satin', DARK, new THREE.CircleGeometry(0.066, 12).rotateX(-Math.PI / 2), { ...put, y: 0.965 });
    if (i === 1 || i === 4) tables.tumbler(x + put.x, 0.966, z + put.z);
  });
  k.from(x, 0, z);
  base(k, halfMoon(1.42, -0.02, 0.24, 30), { lean: 0.02 });
  dealerSide(tables, x, z, 0.02);
  tables.loose(x - 0.61, TOP, z + 0.21, [1, 3, 1, 2]);
  const print = cloth(3.5, 1.8, '#262f58', (g) => { g.translate(0, -0.9); cardPrint(g); });
  watch(tables.cloth(top.map(([a, b]) => [a + x, b + z]), TOP, print, 3.5, 1.8, x, z + 0.9));
  tables.rug(rounded(6.6, 4.8, [2.6, 2, 2, 2.6], 20), POKER.x, POKER.z + 0.1, 0x141d48, 0x1b2758);
  tables.stools(ids[0]);
  const button = new Kit().tube('satin', 0xc9b48a, 0.056, 0.062, 0.026, {}, 24).ring('metal', BRASS, 0.04, 0.005, { y: 0.013, rx: Math.PI / 2 }).build(false);
  tables.add(button);

  /** (out, side) before a seat: away from the dealer, and to the right. */
  const before = (seat: number, out: number, side = 0): Spot => { const a = SEAT_ANGLES[seat] * rad; return [x + Math.sin(a) * out + Math.cos(a) * side, z + Math.cos(a) * out - Math.sin(a) * side]; };
  const POT: Spot = [x + 0.02, z + 0.66], MUCK: Spot = [x - 0.42, z + 0.5], DECK: Spot = [x + 0.3, z + 0.3];
  /** The five cards I saw last in each hand, and when each of them came. */
  const seen = new Map<number, { cards: number[]; came: number[]; old: number[] }>();
  /** What lay before each player, and what came on top of it when. */
  const stakes = new Map<number, { amt: number; old: number; at: number }>();
  let round = 0, world: World | undefined;
  const move = (a: Spot, b: Spot, s: number): Spot => { const k = 1 - (1 - Math.min(1, Math.max(0, s))) ** 2.4; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  /** A card on its way through the air. */
  const fly = (c: number, a: Spot, b: Spot, s: number, turn: number, y = 0.9, up = 0) => {
    if (s <= 0) return;
    const [cx, cz] = move(a, b, s), hop = Math.sin(Math.min(1, s) * Math.PI);
    tables.card(c, cx, y + hop * 0.12, cz, turn + (1 - Math.min(1, s)) * 2, up, hop * 0.03);
  };
  const wide = () => { const k = world?.tables[ids[0]].poker; return k?.round === 5 ? 1 : k?.round === 4 ? ease(0, 0.6, world!.clock - k.since) : 0; };

  return {
    staff: [DEALER2, POKER.x, POKER.z - 1.75, 0, 0],
    still(floor) { lowLamp(floor.k, { x: POKER.x, z: POKER.z - 0.4 }); },
    camera: cardTable(x, z, () => 0, (box) => box(x, 0.9, z + 0.62, 0.7, 0, 0.4), wide),
    frame(w) {
      world = w;
      const t = w.tables[ids[0]], k = t.poker, now = w.clock, my = me();
      signs.clear();
      turned.clear();
      lying.length = 0;
      button.visible = t.button !== undefined && Boolean(k?.hands.length);
      if (button.visible) { const [bx, bz] = before(t.button!, 1.08, 0.3); button.position.set(bx, TOP + 0.014, bz); }
      if (!k?.hands.length) { seen.clear(); stakes.clear(); round = 0; return; }
      if (k.round !== round) { round = k.round; stakes.clear(); }
      const since = now - k.since, left = k.hands.filter((h) => !h.out), won = k.hands.filter((h) => h.won);
      signs.set('pot', [POT[0], TOP, POT[1] + 0.24]);
      k.hands.forEach((h, i) => {
        const a = SEAT_ANGLES[h.seat] * rad, color = chipColor(w, h.p), home = before(h.seat, 1.95), mineNow = h.p === my;
        // --- Chips: thrown in front of the seat, swept into the pot when the round is over, and off to the winner.
        const lies = before(h.seat, 1.0), n = (i / k.hands.length) * Math.PI * 2, heap: Spot = [POT[0] + Math.sin(n) * 0.13, POT[1] + Math.cos(n) * 0.1];
        const fresh = h.was && k.round < 5 && since < 0.55 ? h.was : 0, kept = h.all - h.bet - fresh;
        if (k.round === 5 && won.length) {
          const to = won[i % won.length], end = before(to.seat, 1.02, (i - (k.hands.length - 1) / 2) * 0.1);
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
        // --- Cards: mine lie before me, everybody else has theirs in their hands until the end.
        let had = seen.get(h.p);
        if (!had) seen.set(h.p, (had = { cards: [...h.cards], came: h.cards.map((_, c) => (since < 1 && k.round === 1 ? k.since + (c * k.hands.length + i) * 0.05 : now - 1)), old: [] }));
        h.cards.forEach((c, j) => { if (had.cards[j] !== c) { had.old.push(j); had.came[j] = now + had.old.length * 0.08; had.cards[j] = c; } });
        const [px, pz] = before(h.seat, mineNow || k.round > 3 ? 1.75 : 1.45);
        signs.set(h.p, [px, 0.91, pz]);
        if (h.out) {
          const s = (now - h.at) / 0.4;
          h.cards.forEach((_, j) => fly(52, before(h.seat, 1.5, (j - 2) * 0.05), [MUCK[0] + ((i * 5 + j) % 4) * 0.035, MUCK[1] + ((i * 3 + j) % 5) * 0.022], s - j * 0.06, j * 0.6 + i, 0.892 + (i * 5 + j) * 0.0024));
          return;
        }
        const order = left.indexOf(h), shows = k.round === 4 ? (since - 0.4 - order * TURN) / 0.4 : k.round === 5 && left.length > 1 ? 9 : -1;
        const best = k.round === 5 && h.won && left.length > 1 ? ease(0.1, 0.5, since) : 0;
        if (shows >= 1 + 4 * 0.12) turned.add(h.p);
        // Leaving my own room for the neighbours once theirs are on the table.
        const tight = k.round > 3 ? ease(0, 0.4, k.round > 4 ? 9 : since) : 0, step = mineNow ? 0.21 - 0.106 * tight : 0.104;
        h.cards.forEach((c, j) => {
          const swaps = mineNow && mine.picks && (mine.swap >> j) & 1, side = (j - 2) * step;
          const at = before(h.seat, (swaps ? 1.2 : 1.42) - best * 0.05, side), s = (now - had.came[j]) / 0.32;
          if (mineNow) {
            lying.push([at[0], 0.93, at[1]]);
            fly(c, DECK, at, s, a, 0.915 + j * 0.003 + best * 0.07, swaps ? 0 : 0.22 + best * 0.25);
          } else if (k.round < 4) {
            // Dealt or swapped: it flies over and is gone into their hands.
            if (s > 0 && s < 1) fly(52, DECK, before(h.seat, 1.75), s, a, 0.95);
          } else if (left.length > 1) {
            const lay = k.round === 4 ? since / 0.35 - j * 0.05 : 9, turn = Math.min(1, Math.max(0, shows - j * 0.12));
            if (lay < 1) fly(52, home, at, lay, a, 0.9);
            else if (turn < 1) tables.flip(c, at[0], 0.9 + j * 0.003, at[1], a, turn);
            else tables.card(c, at[0], 0.9 + j * 0.003 + best * 0.075, at[1], a, best * 0.45);
          }
        });
      });
    },
  };
}
