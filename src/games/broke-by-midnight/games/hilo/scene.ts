import * as THREE from 'three';
import { Kit, Screen } from '../../party/kit';
import { HILO, PLACES } from '../../sim/room';
import type { World } from '../../sim/world';
import type { Scene, Tables } from '../../render/tables';
import { feltCamera } from '../../render/framing';
import { BODY, BRASS, TOP, panels, rail, shoe, sunburst } from '../../render/furniture';
import { moved, rounded, sweep, type Outline } from '../../render/joinery';
import { INK, cloth } from '../../render/prints';
import { DISPLAY, FACES } from '../../render/art';
import { Stakes, chipColor, closer, ease, nearest, payday, type Spot } from '../chips';
import { watch } from '../pins';
import { HALF, boxes, times } from './boxes';
import { HILO_FLIP, hiLoPay } from './rules';

const Z = HILO.z - 0.4;
const NIGHT = '#241a33', WINE = '#741d31';

/** An open fan of folded brass, standing on its flat side. Every leaf ends in a round tip. */
function fan(r: number, leaves = 9): THREE.BufferGeometry {
  const pos: number[] = [], step = Math.PI / leaves;
  const at = (a: number, far: number, z: number) => [-Math.cos(a) * far, Math.sin(a) * far, z];
  for (let i = 0; i < leaves; i++) {
    const a = i * step, b = a + step, m = a + step / 2, hub = r * 0.16;
    const low = at(a, hub, 0), mid = at(m, hub, 0.012), high = at(b, hub, 0), left = at(a, r * 0.9, 0), tip = at(m, r, 0.03), right = at(b, r * 0.9, 0), l = at(a + step * 0.2, r * 0.97, 0.012), q = at(b - step * 0.2, r * 0.97, 0.012);
    const front = [low, mid, tip, low, tip, l, low, l, left, mid, high, tip, high, q, tip, high, right, q, [0, 0, 0.012], high, low];
    // The back has the same folds.
    for (const t of front) pos.push(...t);
    for (const t of front.reverse()) pos.push(t[0], t[1], t[2] - 0.008);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A thick brass-edged card that shows whatever it is told to, with the other colour underneath. */
class Slab {
  readonly root: THREE.Group;
  private face = new Screen(0.56, 0.72, 256, 330, 0.95);
  private under = new Screen(0.56, 0.72, 256, 330, 0.8);
  constructor() {
    const o = rounded(0.62, 0.78, [0.05, 0.05, 0.05, 0.05], 4);
    this.root = new Kit().add('metal', BRASS, sweep(o, [[-0.036, -0.02], [0, -0.018], [0, 0.012], [-0.008, 0.02], [-0.034, 0.02], [-0.038, 0.014]])).build();
    this.face.mesh.rotation.x = -Math.PI / 2;
    this.face.mesh.position.y = 0.0145;
    this.under.mesh.rotation.x = Math.PI / 2;
    this.under.mesh.position.y = -0.0145;
    this.root.add(this.face.mesh, this.under.mesh);
  }
  /** A rank, or nothing for its back. */
  show(text: string) {
    const draw = (screen: Screen, say: string, back: string) => screen.show(say + back, (g, w, h) => {
      g.fillStyle = say ? '#ffebc5' : back; g.fillRect(0, 0, w, h);
      g.fillStyle = say ? '#361222' : '#f7e7c4'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (say) {
        g.font = `900 ${say.length > 1 ? 148 : 190}px ${DISPLAY}`;
        g.fillText(say, w / 2, h / 2 + 10);
        g.font = `900 42px ${DISPLAY}`;
        g.fillText(say, 35, 38);
        g.save(); g.rotate(Math.PI); g.fillText(say, 35 - w, 38 - h); g.restore();
        return;
      }
      g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(22, 22, w - 44, h - 44);
      if (back === NIGHT) return;
      g.save();
      g.beginPath(); g.rect(31, 31, w - 62, h - 62); g.clip();
      g.strokeStyle = '#ffbd7250'; g.lineWidth = 3;
      for (let x = -h; x < w + h; x += 38) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.moveTo(x, 0); g.lineTo(x - h, h); g.stroke();
      }
      g.restore();
      g.beginPath(); g.moveTo(w / 2, h / 2 - 72); g.lineTo(w / 2 + 62, h / 2); g.lineTo(w / 2, h / 2 + 72); g.lineTo(w / 2 - 62, h / 2); g.fill();
    });
    draw(this.face, text, text ? NIGHT : WINE);
    draw(this.under, '', text ? WINE : NIGHT);
  }
  /** Lies at (x, z), `up` above the cloth, rolled by `roll` round its long side and resting on the lower edge. */
  put(x: number, z: number, up = 0, roll = 0, turn = 0, size = 1) {
    this.root.position.set(x, TOP + 0.021 + up + Math.abs(Math.sin(roll)) * 0.31, z);
    this.root.rotation.set(0, turn, roll);
    this.root.scale.setScalar(size);
  }
}

export function scene(tables: Tables, ids: number[]): Scene {
  const k = tables.side.from(HILO.x, 0, Z);
  const box = (r: number, by = 0): Outline => rounded(3.3 - by * 2, 1.82 - by * 2, [r, r, r, r], 7);
  rail(k, box(0.18), { wide: 0.21, high: 0.22, y: 0.855 });
  k.add('wood', BODY, sweep(box(0.14, 0.12), [[-0.16, 0.5], [-0.09, 0.5], [0, 0.78]]));
  k.add('wood', BODY, sweep(box(0.14, 0.26), [[-0.03, 0.1], [0, 0.51]]));
  panels(k, box(0.14, 0.26), 0.16, 0.455, (y) => -0.03 * (0.51 - y) / 0.41);
  k.add('metal', BRASS, sweep(box(0.14, 0.24), [[0, 0], [0, 0.075], [-0.02, 0.1], [-0.12, 0.105]]));
  // Card stand at the dealer's end.
  k.box('metal', BRASS, 0.56, 0.05, 0.15, { y: TOP + 0.022, z: -0.76 }, 0.02);
  k.add('metal', BRASS, fan(0.38), { y: TOP + 0.045, z: -0.8, rx: -0.2 });
  tables.fixed.push([52, HILO.x, TOP + 0.19, Z - 0.785, 0, Math.PI / 2 - 0.2]);
  tables.tumbler(HILO.x - 1.36, TOP, Z - 0.6);
  tables.loose(HILO.x - 1.12, TOP, Z - 0.66, [2, 5, 2, 0]);
  shoe(tables, HILO.x + 1.3, Z - 0.58, -0.35);
  const print = cloth(3.3, 1.82, '#3f2a45', (g) => {
    for (const [by, thick] of [[0.09, 0.018], [0.135, 0.009]]) {
      g.lineWidth = thick; g.beginPath(); g.roundRect(-1.65 + by, -0.91 + by, 3.3 - by * 2, 1.82 - by * 2, 0.1); g.stroke();
    }
    // Rays from the stand, under the cards.
    g.save(); g.beginPath(); g.rect(-1.49, -0.75, 2.98, 1.5); g.clip(); sunburst(g, 0, -0.8, 0.3, 2.2, 21); g.restore();
    // Higher and lower: where the chips go.
    for (const s of [-1, 1]) {
      const x = s * HALF.x;
      g.fillStyle = s < 0 ? '#332147' : '#65132d'; g.beginPath(); g.roundRect(x - 0.61, 0.34, 1.22, 0.34, 0.06); g.fill();
      g.fillStyle = INK;
      for (const [by, thick] of [[0, 0.014], [0.026, 0.005]]) { g.lineWidth = thick; g.beginPath(); g.roundRect(x - 0.61 + by, 0.34 + by, 1.22 - by * 2, 0.34 - by * 2, 0.06 - by); g.stroke(); }
      g.beginPath(); g.moveTo(x - 0.085, 0.442 + s * 0.036); g.lineTo(x + 0.085, 0.442 + s * 0.036); g.lineTo(x, 0.442 - s * 0.05); g.fill();
    }
  });
  watch(tables.cloth(moved(box(0.18), HILO.x, Z), TOP, print, 3.3, 1.82, HILO.x, Z));
  tables.rug(rounded(6, 4.6, [2.2, 1.6, 1.6, 2.2], 16), HILO.x, HILO.z + 0.35, 0x271540, 0x48102a);
  const up = new Slab(), next = new Slab(), LEFT = HILO.x - 0.4, RIGHT = HILO.x + 0.4, ROW = Z - 0.2;
  tables.root.add(up.root, next.root);
  tables.stools(ids[0]);
  boxes.build(tables);
  // What each half pays now, under its arrow.
  const pays = [1, -1].map((s) => {
    const one = new Screen(0.38, 0.14, 304, 112, 0.8);
    (one.mesh.material as THREE.MeshBasicMaterial).transparent = true;
    one.mesh.rotation.x = -Math.PI / 2;
    tables.add(one.mesh, HILO.x + s * HALF.x, TOP + 0.003, Z + 0.588);
    return one;
  });
  const stakes = new Stakes(), house: Spot = [HILO.x + 1.05, Z - 0.5];
  /** Until when the last round was seen, to deal the next card from there. */
  let over = -9, world: World | undefined;
  /** 1 is close to the cards: while one turns over and until it has been read. */
  const close = () => {
    const t = world?.tables[ids[0]], since = (world?.clock ?? 0) - (t?.since ?? 0);
    if (t?.phase === 'run') return ease(HILO_FLIP - 1.1, HILO_FLIP, since);
    return t?.phase === 'deal' ? 1 : t?.phase === 'done' ? 1 - ease(0.5, 1.2, since) : 0;
  };
  return {
    camera(shot) {
      const near = close() * closer(), { box, eye } = shot;
      feltCamera({ ...shot, box: (_x, y, _z, w, h, d) => box(HILO.x + 0.04 * near, y, Z - 0.02 * near, w * (shot.portrait ? 0.9 - near * 0.18 : 1 - near * 0.28), h, d * (1 - near * 0.2)) });
      if (shot.portrait) {
        eye.x = HILO.x;
        eye.y = 3.45;
        eye.z = Z + 0.63;
        shot.target.set(HILO.x, TOP, Z);
      }
      eye.y -= near * 0.2; eye.z -= near * 0.34;
    },
    frame(w) {
      world = w;
      const hilo = w.tables[ids[0]], now = w.clock, since = Math.max(0, now - hilo.since);
      const shown = hilo.phase === 'deal' ? hilo.result[0] : hilo.phase === 'done' ? hilo.result.at(-1) : undefined;
      const rank = hilo.rank ?? 7;
      boxes.frame(now);
      up.show(FACES[rank - 1]);
      pays.forEach((one, pick) => { const text = times(hiLoPay(pick, rank, rank + 1 - pick * 2)); one.show(text, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = INK; g.font = `100px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); }); });
      up.put(LEFT, ROW);
      next.show(shown ? FACES[shown - 1] : '');
      // It rises on its edge, slower and slower, topples over with its other side up, and slaps down.
      const rising = hilo.phase === 'run' || (hilo.phase === 'deal' && since > 1), rise = rising ? Math.max(0, Math.min(1, (since - HILO_FLIP + 0.75) / 0.75)) : 0;
      if (hilo.phase === 'open' || hilo.phase === 'count') {
        // The next one is dealt out of the shoe.
        const s = 1 - (1 - Math.min(1, (now - over) / 0.42)) ** 2.5;
        next.put(RIGHT + (1 - s) * 0.8, ROW - (1 - s) * 0.3, Math.sin(s * Math.PI) * 0.14, 0, (1 - s) * -1.3, 0.3 + s * 0.7);
      } else if (rise > 0) next.put(RIGHT, ROW, Math.sin(rise * Math.PI / 2) * 0.05, (1 - (1 - rise) ** 1.8) * Math.PI / 2);
      else if (shown && since < 0.24) { const v = 1 - (since / 0.24) ** 2; next.put(RIGHT, ROW, v * 0.05, -v * Math.PI / 2); }
      else if (shown && since < 0.36) next.put(RIGHT, ROW, 0, -Math.sin((since - 0.24) / 0.12 * Math.PI) * 0.05);
      // Then it becomes the card to beat: it slides over the old one.
      else { const s = hilo.phase === 'done' ? ease(hilo.until - 0.55, hilo.until - 0.12, now) : 0; next.put(RIGHT - 0.8 * s, ROW, Math.min(1, s * 8) * 0.045 * (s < 1 ? 1 : 0.98), Math.sin(s * Math.PI) * 0.07); }
      if (hilo.phase === 'done') over = now;

      // By seat, on the half that was chosen: 0 is higher, on the right. An ace or a king pays before it turns over again.
      const paid = hilo.phase === 'deal' ? since : hilo.phase === 'done' ? since + (hilo.result.length > 1 ? HILO_FLIP : 0) : -1;
      if (hilo.phase === 'open') stakes.clear();
      hilo.bets.forEach((b) => {
        const seat = tables.seat(w, ids[0], b.p), color = chipColor(w, b.p), home = nearest(PLACES[ids[0]].seats[seat], HILO.x, Z, 2.8, 1.5);
        const at: Spot = [HILO.x + (b.pick ? -HALF.x : HALF.x) + (seat < 3 ? seat - 3.65 : seat - 1.35) * 0.138, Z + HALF.z];
        if (paid < 0) return stakes.lay(tables, `${b.p}`, now, home, at, TOP, b.amt, color);
        payday(tables, paid - 0.45, TOP, color, b.amt, b.pay ?? 0, at, house, home);
        if ((b.pay ?? 0) > b.amt && paid > 0.24 && paid < 2.1) tables.mark(at[0], TOP + 0.006, at[1]);
      });
    },
  };
}
