import * as THREE from 'three';
import { Kit } from '../../party/kit';
import { POKER_ANGLES } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS, TOP } from '../../render/furniture';
import { roundCamera, roundTable } from '../roundtable';
import { Holding } from './holding';
import { chipColor, ease, pile, slide, type Spot } from '../chips';
import { LARGE, lying, signs, turned, wagers } from './cards';
import { REVEAL, TURN, purse } from './rules';

const rad = Math.PI / 180;

export function scene(tables: Tables, ids: number[]): Scene {
  const before = roundTable(tables, ids[0]);
  const button = new Kit().tube('satin', 0xc9b48a, 0.056, 0.062, 0.026, {}, 24).ring('metal', BRASS, 0.04, 0.005, { y: 0.013, rx: Math.PI / 2 }).build(false);
  tables.add(button);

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
  const tilt = new THREE.Matrix4();
  const gold = (cx: number, y: number, cz: number, turn: number, scale: number, slope = 0) => {
    light.setMatrixAt(light.count++, matrix.makeRotationY(turn).multiply(tilt.makeRotationX(slope)).scale(size.setScalar(scale)).setPosition(cx, y, cz));
  };

  return {
    camera: roundCamera,
    held: (canvas, wardrobe) => new Holding(canvas, wardrobe),
    frame(w, viewer) {
      light.count = 0;
      const t = w.tables[ids[0]], k = t.poker, now = w.clock;
      const my = viewer !== undefined && w.players[viewer]?.at === ids[0] ? viewer : undefined;
      signs.clear();
      wagers.clear();
      turned.clear();
      lying.length = 0;
      button.visible = t.button !== undefined && Boolean(k?.hands.length);
      if (button.visible) { const [bx, bz] = before(t.button!, 1.02, -0.29); button.position.set(bx, TOP + 0.014, bz); }
      if (!k?.hands.length) { stakes.clear(); round = 0; return; }
      if (k.round !== round) { round = k.round; stakes.clear(); }
      const since = now - k.since, left = k.hands.filter((h) => !h.out), won = k.hands.filter((h) => h.won);
      // Turn the common row to read left to right from each seat, even opposite the button.
      const seat = my === undefined ? 0 : w.players[my]?.seat ?? 0, angle = POKER_ANGLES[seat] * rad;
      const POT = before(seat, -0.44), DECK = before(t.button ?? 0, 0.88, -0.3);
      signs.set('pot', [POT[0], TOP + 0.18, POT[1]]);
      const lit = new Set(won.flatMap((h) => h.best ?? []));
      k.board.forEach((card, j) => {
        const [cx, cz] = before(seat, innerWidth < innerHeight ? 0.19 : 0.14, (j - 2) * 0.27);
        const age = k.showing || k.round === 5 || (k.round > 2 && j < k.board.length - 1) ? 1 : since - (k.round === 2 ? j * REVEAL : 0);
        const slope = my === undefined ? 0 : innerWidth < innerHeight ? 0.49 : 0.34;
        const y = 0.90 + Math.sin(slope) * LARGE * 0.14 + (lit.has(card) ? 0.036 * ease(0, 0.32, since) : 0);
        if (lit.has(card)) gold(cx, y - 0.002, cz, angle, LARGE, slope);
        lying.push([cx, y, cz, LARGE, angle]);
        tables.flip(card, cx, y, cz, angle, Math.min(1, Math.max(0, age / 0.38)), LARGE, slope);
      });
      k.hands.forEach((h, i) => {
        const a = POKER_ANGLES[h.seat] * rad, color = chipColor(w, h.p), home = before(h.seat, 1.29);
        // --- Chips: thrown in front of the seat, swept into the pot when the round is over, and off to the winner.
        const lies = before(h.seat, 0.78, 0.17), n = (i / k.hands.length) * Math.PI * 2, heap: Spot = [POT[0] + Math.sin(n) * 0.13, POT[1] + Math.cos(n) * 0.1];
        wagers.set(h.p, [lies[0], TOP + 0.09, lies[1]]);
        const fresh = h.was && k.round < 5 && since < 0.55 ? h.was : 0, kept = h.all - h.bet - fresh;
        const cash = (purse(w, h.p)?.cash ?? 0) - (since < 1.68 ? h.won ?? 0 : 0);
        if (cash > 0) {
          for (const [j, tint] of [0xe8c27d, 0xa42032, 0x126849].entries()) {
            if (cash > 20 * j) pile(tables, before(h.seat, 1.12 - j * 0.028, 0.27 + j * 0.105), TOP, cash / (j + 1), tint);
          }
        }
        if (k.round === 5 && won.length) {
          const to = won[i % won.length], end = before(to.seat, 1.12, (i - (k.hands.length - 1) / 2) * 0.1);
          slide(tables, heap, end, TOP, h.all, color, since - 1.0, 0.68);
        } else if (kept > 0) pile(tables, heap, TOP, kept, color);
        if (fresh) slide(tables, k.round === 1 ? before(h.seat, 1.13, 0.32) : lies, heap, TOP, fresh, color, since, 0.55);
        if (h.bet) {
          let s = stakes.get(h.p);
          if (!s) stakes.set(h.p, (s = { amt: h.bet, old: 0, at: now }));
          if (s.amt !== h.bet) stakes.set(h.p, (s = { amt: h.bet, old: s.amt, at: now }));
          const push = now - s.at - (h.allIn ? 0.36 : 0.24);
          if (push < 0.45) {
            if (s.old) pile(tables, lies, TOP, s.old, color);
            slide(tables, before(h.seat, 1.13, 0.32), lies, TOP, h.bet - s.old, color, push, 0.45);
          } else pile(tables, lies, TOP, h.bet, color);
        }
        const [px, pz] = before(h.seat, 1.91);
        signs.set(h.p, [px, 1.88, pz]);
        const show = k.round === 5 ? 2 : (since - left.indexOf(h) * TURN - 0.4) / 0.23;
        if (k.showing && show > 0.55) turned.add(h.p);
        h.cards.forEach((c, j) => {
          const side = j ? 1 : -1;
          const winner = h.won ? ease(0, 0.28, since) : 0;
          const [hx, hz] = before(h.seat, 0.99);
          const scale = 0.96 + 0.42 * winner, slope = 0.28 + 0.56 * winner;
          const dx = side * scale * 0.105;
          const at: Spot = [hx + dx * Math.cos(angle), hz - dx * Math.sin(angle)];
          const age = k.round === 1 ? since - (j * k.hands.length + i) * 0.045 : 2;
          const up = h.won && lit.has(c) ? ease(0, 0.32, since) : 0, y = 0.91 + j * 0.004 + up * 0.04;
          if (h.out) {
            fly(52, home, before(h.seat, 0.93, side * 0.038), (now - h.at - 0.4) / 0.32 - j * 0.08, a + side * 0.18, 0.898 + j * 0.005, 0.86);
          } else if (k.showing && show >= 0) {
            const height = y + Math.sin(slope) * scale * 0.14;
            if (up) gold(at[0], height - 0.002, at[1], angle, scale, slope);
            tables.flip(c, at[0], height, at[1], angle, Math.min(1, Math.max(0, show - j * 0.12)), scale, slope);
          } else if (age < 0.33) fly(52, DECK, home, age / 0.33, a);
        });
      });
      if (light.count) light.instanceMatrix.needsUpdate = true;
    },
  };
}
