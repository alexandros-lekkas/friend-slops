import { tableHands } from '../reach';
import { JACK, SEAT_ANGLES } from '../../sim/room';
import type { World } from '../../sim/world';
import { chipColor, ease, payday, pile } from '../chips';
import { cardTable } from '../cardtable';
import { watch } from '../pins';
import { places } from './places';
import { BUST, SECOND, count } from './rules';
import type { Scene, Tables } from '../../render/tables';
import { DEALER } from '../../render/people';
import { cardPrint, dealerSide, lowLamp, rail, base, TOP } from '../../render/furniture';
import { halfMoon, rounded } from '../../render/joinery';
import { cloth } from '../../render/prints';

export function scene(tables: Tables, ids: number[]): Scene {
  const x = JACK.x, z = JACK.z - 1.2, top = halfMoon(1.74, -0.04, 0.2, 48);
  const k = tables.side.from(x, 0, z);
  rail(k, top, { color: 0x441323 });
  base(k, halfMoon(1.52, -0.02, 0.3, 36));
  dealerSide(tables, x, z);
  const print = cloth(3.5, 1.8, '#143529', (g) => {
    g.translate(0, -0.9);
    cardPrint(g);
  });
  watch(tables.cloth(top.map(([a, b]) => [a + x, b + z]), TOP, print, 3.5, 1.8, x, z + 0.9));
  tables.rug(rounded(6.6, 4.8, [2.6, 2, 2, 2.6], 20), JACK.x, JACK.z + 0.1, 0x48102a, 0x073c3a);
  tables.stools(ids[0]);

  /** When each card left the shoe: the first round one after the other, later ones as they come. */
  const born = new Map<string, number>();
  const shoeAt = [x + 0.66, TOP + 0.06, z + 0.36];
  function fly(key: string, planned: number | undefined, now: number, c: number, to: [number, number, number], turn: number, scale = 1, slope = 0): void {
    if (!born.has(key)) born.set(key, planned ?? now);
    const s = Math.min(1, Math.max(0, (now - born.get(key)!) / 0.3));
    if (s <= 0) return;
    const k = 1 - (1 - s) ** 2.4, mix = (i: number) => shoeAt[i] + (to[i] - shoeAt[i]) * k;
    tables.card(c, mix(0), mix(1) + Math.sin(k * Math.PI) * 0.1, mix(2), turn + (1 - k) * 2.4, slope * k, 0, scale);
  }
  /** How many of these cards lie on the table, so that no total is told before its card. */
  const landed = (keys: string[], now: number) => keys.filter((key) => now - (born.get(key) ?? now) >= (key === 'hole' ? 0.46 : 0.24)).length;
  let world: World | undefined;
  /** Closer to the dealer while he turns his cards. */
  const close = () => {
    const t = world?.tables[ids[0]], now = world?.clock ?? 0;
    if (t?.phase === 'deal') return t.result.length > 1 ? 1 : ease(0, 0.6, now - t.since);
    return t?.phase === 'done' && t.result.length > 1 ? 1 - ease(0.7, 1.5, now - t.since) : 0;
  };
  return {
    held: tableHands,
    staff: [DEALER, JACK.x, JACK.z - 1.75, 0, 0],
    still(floor) { lowLamp(floor.k, { x: JACK.x, z: JACK.z - 1.2 }, 1.93); },
    camera: cardTable(x, z, close),
    frame(w, viewer) {
      world = w;
      places.clear();
      const me = viewer !== undefined && w.players[viewer]?.at === ids[0] ? w.players[viewer] : undefined;
      const angle = me ? SEAT_ANGLES[me.seat] * Math.PI / 180 : 0;
      const t = w.tables[ids[0]], now = w.clock, hands = t.bets.filter((b) => b.cards), people = [...new Set(hands.map((b) => b.p))];
      if (t.phase === 'open' || t.phase === 'count') born.clear();
      const start = t.phase === 'run' && now - t.since < 1 ? t.since : undefined;
      const after = now - t.since - 0.9;
      const lay = (b: (typeof t.bets)[number], at: [number, number], house: [number, number], home: [number, number]) => {
        const color = chipColor(w, b.p);
        if (t.phase === 'done') payday(tables, after, TOP, color, b.amt, b.pay ?? 0, at, house, home);
        else pile(tables, at, TOP, b.amt, color);
      };
      t.bets.forEach((b) => {
        const a = (SEAT_ANGLES[tables.seat(w, ids[0], b.p)] * Math.PI) / 180, sx = Math.sin(a), sz = Math.cos(a);
        /** A point before this seat: out from the dealer, and to the side. */
        const on = (out: number, side = 0): [number, number] => [x + sx * out + sz * side, z + sz * out - sx * side];
        const home = on(1.52, 0.26);
        if (me?.id === b.p && !b.pick && me.cash) {
          for (const [j, tint] of [0xe8c27d, 0xa42032, 0x126849].entries()) {
            if (me.cash > 20 * j) pile(tables, on(1.52 - j * 0.02, 0.39 + 0.106 * j), TOP, me.cash / (j + 1), tint);
          }
        }
        if (b.pick === BUST) {
          const px = x - 0.52 - (people.indexOf(b.p) % 3) * 0.1;
          places.set(`${b.p}:${BUST}`, { at: [px - 0.5, TOP, z + 0.5], seen: 0 });
          return lay(b, [px, z + 0.5], [x - 0.1, z + 0.2], home);
        }
        const half = b.pick ? (b.pick === SECOND ? 0.17 : -0.17) : 0, many = b.cards?.length ?? 0;
        lay(b, on(1.02, half * 0.7 - 0.19), [x - 0.34 + (b.p % 6) * 0.138, z + 0.2], home);
        if (many) { const [px, pz] = on(b.pick ? 1.68 : 1.62, half * 1.4); places.set(`${b.p}:${b.pick}`, { at: [px, 0.91, pz], seen: landed(b.cards!.map((_, i) => `${b.p}:${b.pick === SECOND}:${i}`), now) }); }
        b.cards?.forEach((c, i) => {
          // A hand lies side by side as long as it fits. The two hands of a pair go down in columns, every number in sight.
          const [cx, cz] = b.pick ? on(1.27 + i * Math.min(0.105, 0.3 / many), half + i * 0.03 - 0.02) : on(1.36, (i - (many - 1) / 2) * Math.min(0.252, 0.46 / Math.max(1, many - 1)));
          const order = i < 2 && start !== undefined && !b.pick ? start + (i * (people.length + 1) + people.indexOf(b.p)) * 0.07 : b.pick === SECOND && !i ? -1 : undefined;
          fly(`${b.p}:${b.pick === SECOND}:${i}`, order, now, c, [cx, 0.9 + i * 0.005, cz], a, b.pick ? 1 : 1.18);
        });
      });
      const wide = Math.min(0.265, 0.91 / Math.max(1, t.result.length));
      const at = (i: number): [number, number, number] => {
        const d = (i - (Math.max(2, t.result.length) - 1) / 2) * wide;
        return [x + Math.cos(angle) * d, 0.953 + i * 0.005, z + 0.52 - Math.sin(angle) * d];
      };
      t.result.forEach((c, i) => {
        if (i !== 1) return fly(`dealer${i}`, i || start === undefined ? undefined : start + people.length * 0.07, now, c, at(i), angle, 1.24, 0.31);
        // The card that lay face down turns over where it is.
        if (!born.has('hole')) born.set('hole', now);
        tables.flip(c, ...at(1), angle, Math.min(1, (now - born.get('hole')!) / 0.55), 1.24, 0.31);
      });
      if (t.result.length) places.set('dealer', { at: [x, 1.14, z + 0.44], seen: landed(t.result.map((_, i) => (i === 1 ? 'hole' : `dealer${i}`)), now) });
      if (t.result.length === 1 && t.phase !== 'done') fly('back', start === undefined ? undefined : start + (people.length * 2 + 1) * 0.07, now, 52, at(1), angle, 1.24, 0.31);
      if (t.phase === 'done' && count(t.result) > 21) tables.mark(x - 0.03, TOP + 0.03, z + 0.45);
    },
  };
}
