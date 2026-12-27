import * as THREE from 'three';
import { Kit } from '../../party/kit';
import { ROULETTE } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS, LEATHER_RED, TOP, WALNUT, base, lowLamp } from '../../render/furniture';
import { circle, moved, rounded, slab, sweep, type Profile } from '../../render/joinery';
import { cloth } from '../../render/prints';
import { LAYOUT, ROTOR, felt, wheelFace } from './art';
import { aim, cloth as felt3d, spotOf } from './board';
import { CELLS, LONG, WIDE } from './layout';
import { watch } from '../pins';
import { ballAt, wheelAt } from './ball';
import { COLUMN, DOZEN, HIGH, LOW, RED, ROLL, SPIN } from './rules';
import { PLACES } from '../../sim/room';
import type { World } from '../../sim/world';
import { chipColor, ease, payday, pile } from '../chips';

/** How far the wheel stands above the cloth's own height. */
const LIFT = 0.05;
/** Middle of the wheel and of the printed bets. */
const HUB = ROULETTE.x - 1.2, BETS = ROULETTE.x + 0.83, Z = ROULETTE.z;

const TOPWOOD = 0x3b2115;

/** Height of the bowl's surface at a distance from the middle, where the ball rolls. */
function surface(r: number): number {
  const mix = (a: number, b: number, from: number, to: number) => from + (to - from) * Math.min(1, Math.max(0, (r - a) / (b - a)));
  return LIFT + (r > ROTOR.edge ? mix(ROTOR.edge, 0.82, 0.965, 1.035) : r > 0.59 ? mix(0.59, ROTOR.edge, 0.945, 0.965) : mix(0.56, 0.59, 0.915, 0.945));
}

/** The part that turns, as a group whose own z points up. */
function rotor(): THREE.Group {
  const spin = new THREE.Group(), up = new THREE.Group();
  spin.rotation.x = -Math.PI / 2;
  up.rotation.x = Math.PI / 2;
  spin.add(up);
  const ring: [number, number][] = Array.from({ length: 111 }, (_, i) => { const a = (i + 0.5) / 111 * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; });
  const { edge, pocket, cone } = ROTOR;
  const face: Profile = [[edge, 0.95], [edge - 0.004, 0.965], [pocket, 0.945], [pocket - 0.004, 0.915], [cone + 0.004, 0.915], [cone, 0.95], [cone - 0.02, 0.958], [0.12, 0.99]];
  const g = sweep(ring.map(([x, z]) => [x * 0.001, z * 0.001]), face.map(([r, y]) => [r - 0.001, y]));
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = 0.5 + p.getX(i) / edge / 2; uv[i * 2 + 1] = 0.5 - p.getZ(i) / edge / 2; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const top = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wheelFace(), roughness: 0.55 }));
  top.receiveShadow = true;
  const k = new Kit();
  for (let i = 0; i < 37; i++) {
    const a = ((i + 0.5) / 37) * Math.PI * 2, r = (pocket + cone) / 2;
    k.add('metal', BRASS, new THREE.BoxGeometry(pocket - cone, 0.02, 0.006), { x: Math.cos(a) * r, y: 0.924, z: Math.sin(a) * r, ry: -a });
  }
  for (const [r, y] of [[pocket, 0.946], [cone, 0.951]]) k.add('metal', BRASS, new THREE.TorusGeometry(r, 0.0065, 4, 74), { y, rx: Math.PI / 2 });
  k.turned('metal', BRASS, [[0.15, 0.975], [0.155, 0.992], [0.14, 1.012], [0.085, 1.045], [0.052, 1.09], [0.048, 1.13], [0.062, 1.165], [0.094, 1.185], [0.092, 1.2], [0.05, 1.235], [0, 1.262]], {}, 28);
  up.add(top, k.build());
  return spin;
}

export function scene(tables: Tables, ids: number[]): Scene {
  const wheel = rotor();
  tables.add(wheel, HUB, LIFT, Z);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.039, 18, 12), new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.2, emissive: 0x99917c }));
  ball.castShadow = true;
  tables.add(ball);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16),
    new THREE.MeshBasicMaterial({ color: 0x170508, transparent: true, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  tables.add(shade);
  const pocket = new THREE.Mesh(new THREE.RingGeometry(0.584, 0.698, 8, 1, -Math.PI / 37, Math.PI * 2 / 37),
    new THREE.MeshBasicMaterial({ color: 0xffc054, transparent: true, opacity: 0.27, blending: THREE.AdditiveBlending, depthWrite: false }));
  pocket.rotation.order = 'YXZ';
  pocket.rotation.x = -Math.PI / 2;
  tables.add(pocket, HUB, LIFT + 0.974, Z);
  Object.assign(tables, { wheel, ball }); // tools/look.mjs

  // A long, soft-edged slab of walnut with a brass band, the cloth let into its right half.
  const k = tables.side.from(ROULETTE.x, 0, Z);
  const slabTop = (r: number, by = 0) => rounded(4.24 - by * 2, 2.12 - by * 2, [r, r, r, r], 7);
  k.add('wood', TOPWOOD, sweep(slabTop(0.3), [[-0.12, 0.665], [-0.03, 0.68], [0, 0.71], [0, 0.835], [-0.022, 0.868], [-0.07, 0.884], [-0.09, TOP - 0.004]]));
  k.add('metal', BRASS, sweep(slabTop(0.3), [[-0.01, 0.728], [0.016, 0.732], [0.022, 0.745], [0.016, 0.758], [-0.01, 0.762]]));
  k.add('wood', TOPWOOD, slab(slabTop(0.21, 0.09), TOP - 0.004));
  base(k, rounded(3.3, 1.3, [0.12, 0.12, 0.12, 0.12], 4), { lean: 0.03 });
  // Two prints: one to read from the long side, one from the far end for a phone held upright.
  const prints: THREE.Texture[] = [], print = (tall: boolean) => prints[Number(tall)] ??= cloth(2.6, 1.8, '#1c4a38', (g) => { g.translate(0.09, 0); felt(g, tall); });
  const green = moved(rounded(2.5, 1.8, [0.14, 0.14, 0.02, 0.02], 6), ROULETTE.x + 0.72, Z);
  const table = tables.cloth(green, TOP, print(innerWidth < innerHeight), 2.6, 1.8, BETS - 0.09, Z);
  watch(table);
  Object.assign(felt3d, { x: BETS, y: TOP, z: Z, ...LAYOUT, tall: innerWidth < innerHeight });
  // The numbers under the finger light up.
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(LAYOUT.w / LONG, LAYOUT.d / WIDE).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.38, depthWrite: false }), 18);
  glow.count = 0;
  glow.frustumCulled = false;
  tables.add(glow);
  const place = new THREE.Matrix4();
  k.from().add('metal', BRASS, sweep(green, [[0.014, TOP - 0.006], [0.012, TOP + 0.005], [-0.006, TOP + 0.005], [-0.008, TOP - 0.006]]));
  // The bowl stands on a burgundy cushion.
  k.from(HUB, 0, Z);
  const round = circle(1, 96);
  const turned = (finish: 'wood' | 'leather' | 'metal', color: number, profile: Profile) => k.add(finish, color, sweep(round, profile.map(([r, y]) => [r - 1, y + LIFT])));
  turned('leather', LEATHER_RED, [[0.735, 0.83], [0.765, 0.845], [0.765, 0.88], [0.73, 0.895]]);
  turned('wood', 0x5c3220, [[0.72, 0.885], [0.79, 0.905], [0.838, 0.945], [0.862, 0.995], [0.868, 1.045]]);
  turned('metal', BRASS, [[0.862, 1.035], [0.874, 1.045], [0.876, 1.06], [0.864, 1.073], [0.846, 1.076], [0.83, 1.066], [0.825, 1.046]]);
  turned('wood', WALNUT, [[0.832, 1.052], [0.8, 1.02], [0.76, 0.992], [ROTOR.edge + 0.004, 0.968], [ROTOR.edge + 0.003, 0.94]]);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, r = 0.762;
    k.add('metal', BRASS, new THREE.OctahedronGeometry(1), { x: Math.cos(a) * r, y: 0.998 + LIFT, z: Math.sin(a) * r, ry: -a, rz: 0.5, sx: i % 2 ? 0.02 : 0.036, sy: 0.016, sz: i % 2 ? 0.036 : 0.02 });
  }
  tables.rug(rounded(6.8, 5.3, [2.6, 2.6, 2.6, 2.6], 20), ROULETTE.x, Z, 0x0a4642, 0x48102a);
  tables.stools(ids[0]);

  let world: World | undefined;
  /** 0 is the whole table, 1 the wheel from close by: while the ball falls and until everybody has seen the number. */
  const close = () => {
    const t = world?.tables[ids[0]], now = world?.clock ?? 0;
    if (t?.phase === 'run') return ease(ROLL - 1.4, ROLL + 0.2, now - t.since);
    return t?.phase === 'done' ? 1 - ease(0.55, 1.25, now - t.since) : 0;
  };
  const betting = () => { const phase = world?.tables[ids[0]].phase; return phase === 'open' || phase === 'count'; };
  /** When a pile last grew, so that new chips drop onto it. */
  const grown = new Map<string, { amt: number; at: number }>();
  return {
    still({ k }) { lowLamp(k, ROULETTE); },
    // Hide the next stool's occupant if they block the overhead view.
    hide(pose, eye) {
      return Math.hypot(pose.x - eye.x, pose.y + 1.4 - eye.y, pose.z - eye.z) < (innerWidth < innerHeight ? 2.7 : 1.75);
    },
    camera({ x, z, eye, target, portrait, box }) {
      // Everybody reads the cloth the right way up: from the long side, or from its end on a phone held upright.
      const near = close(), mix = (a: number, b: number) => a + (b - a) * near, bets = betting(), flat = innerHeight < 521 && !portrait;
      const small = portrait || flat;
      if (portrait) {
        eye.set(mix(bets ? BETS + 0.44 : x + 2.6, HUB + 1.2), mix(3.4, 2.7), z);
        target.set(mix(bets ? BETS - 0.02 : x - 0.1, HUB), 0.94, z);
      } else {
        eye.set(mix(bets ? (small ? BETS : x) : x - 0.2, HUB + 0.25), mix(bets ? 3.3 : 2.9, 2.5), z + mix(bets ? 1.25 : 2.1, 1.5));
        target.set(mix(small && bets ? BETS : x, HUB), 0.94, z);
      }
      if (!small || !bets) box(HUB, 1, z, mix(1.7, 1.46), 0.1, mix(1.7, 1.46));
      box(mix(BETS, HUB), 0.9, z, mix(small && bets ? 2.36 : 2.34, 1), 0.02, 1.24);
      // The bank and the roster share the top of a tall screen.
      if (portrait && bets) box(BETS - 1.44, 0.9, z, 0, 0, 0);
    },
    frame(w) {
      world = w;
      const tall = innerWidth < innerHeight;
      if (tall !== felt3d.tall) {
        felt3d.tall = tall;
        table.material.map?.dispose();
        table.material.map = print(tall);
      }
      const lit = aim.pick < 0 ? [] : aim.covers;
      glow.count = lit.length;
      lit.forEach((n, i) => {
        const { u, v, w, h } = CELLS[n];
        glow.setMatrixAt(i, place.makeScale(w, 1, h).setPosition(BETS + ((u + w / 2) / LONG - 0.5) * LAYOUT.w, TOP + 0.006, Z + ((v + h / 2) / WIDE - 0.5) * LAYOUT.d));
      });
      glow.instanceMatrix.needsUpdate = true;
      if (aim.pick >= 0) { const [x, z] = spotOf(aim.pick); tables.mark(x, TOP + 0.012, z); }
      const now = w.clock, t = w.tables[ids[0]], n: number | undefined = t.result[0];
      wheel.rotation.z = wheelAt(now);
      ball.visible = t.phase === 'run' || t.phase === 'done';
      shade.visible = ball.visible;
      pocket.visible = false;
      if (ball.visible) {
        const { a, r, up, fall } = ballAt(t.phase === 'run' ? t.since : t.since - SPIN, n, now);
        pocket.visible = fall >= 1;
        pocket.rotation.y = a;
        ball.position.set(HUB + Math.cos(a) * r, surface(r) + 0.038 + up, Z - Math.sin(a) * r);
        shade.position.set(ball.position.x + 0.01, surface(r) + 0.006, ball.position.z + 0.008);
        shade.material.opacity = 0.62 * Math.max(0, 1 - 8 * up);
      }
      // The house rakes in what lost, pays what won, and then everybody pulls their winnings home.
      const after = now - t.since - 0.8;
      for (const key of grown.keys()) if (!t.bets.some((b) => key === `${b.p}:${b.pick}`)) grown.delete(key);
      t.bets.forEach((b, i) => {
        const same = t.bets.filter((o) => o.pick === b.pick), k = same.indexOf(b), turn = (k / same.length) * Math.PI * 2 + 0.6, off = same.length > 1 ? 0.042 : 0;
        const [x, z] = spotOf(b.pick), color = chipColor(w, b.p);
        // Keep the text of the outside bets readable. Inside chips must stay exactly on their line or corner.
        const outside = (b.pick >= RED && b.pick < DOZEN) || b.pick === LOW || b.pick === HIGH;
        const side = outside ? 0.104 : b.pick >= DOZEN && b.pick < COLUMN ? 0.22 : 0;
        const at: [number, number] = [x + side + Math.cos(turn) * off, z + Math.sin(turn) * off];
        if (t.phase !== 'done') {
          const key = `${b.p}:${b.pick}`, old = grown.get(key);
          if (old?.amt !== b.amt) grown.set(key, { amt: b.amt, at: !old || b.amt > old.amt ? now : -1 });
          const fall = 1 - Math.min(1, Math.max(0, (now - grown.get(key)!.at) / 0.16));
          return pile(tables, at, TOP + fall * fall * 0.16, b.amt, color);
        }
        const seat = PLACES[ids[0]].seats[tables.seat(w, ids[0], b.p)];
        payday(tables, after, TOP, color, b.amt, b.pay ?? 0, at, [BETS - 1.27, Z + 0.5 - (i % 6) * 0.2], [seat.x + ((i % 5) - 2) * 0.1, Z + Math.sign(seat.z - Z) * 0.86]);
      });
      if (t.phase === 'done') { const [x, z] = spotOf(n!); tables.mark(x, TOP + 0.008, z); }
    },
  };
}
