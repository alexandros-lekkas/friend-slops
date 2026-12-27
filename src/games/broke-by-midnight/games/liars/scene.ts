import * as THREE from 'three';
import { reducedMotion } from '../../../../settings';
import { detail } from '../../party/kit';
import { TOP } from '../../render/furniture';
import { GUESTS, Human } from '../../render/people';
import type { Scene, Tables } from '../../render/tables';
import { ground, PLACES } from '../../sim/room';
import { chipColor, ease, pile } from '../chips';
import { roundTable, roundCamera } from '../roundtable';
import { accusation } from './call';
import { Holding } from './holding';
import { die, leather, places } from './props';
import { ANTE, face, guests as fill, LIFT, order, SEATS } from './rules';

export function scene(tables: Tables, [s]: number[]): Scene {
  const before = roundTable(tables, s, '#104337');
  const cup = leather();
  const dice = Array.from({ length: 6 }, (_, i) => {
    const piece = die(i + 1);
    const pool = new THREE.InstancedMesh(piece.geometry, piece.material, 30);
    pool.frustumCulled = false;
    tables.add(pool);
    return pool;
  });
  const cups = Array.from({ length: SEATS }, () => {
    const mesh = cup.clone();
    mesh.rotation.x = Math.PI;
    tables.add(mesh);
    return mesh;
  });
  const guests = new Map<number, Human>(), late: number[] = [];
  const pose = new THREE.Object3D(), gold = new THREE.Color(2.4, 1.25, 0.16), ivory = new THREE.Color(0.86, 0.84, 0.79);
  let last = 0, turn = 0;
  const clear = () => {
    for (const guest of guests.values()) guest.dispose();
    guests.clear();
  };
  cup.geometry.addEventListener('dispose', clear);
  return {
    camera: roundCamera,
    held: (_floor, wardrobe) => new Holding(wardrobe),
    frame(w, viewer) {
      const t = w.tables[s], r = t.liars;
      const dt = Math.max(0, Math.min(0.1, w.clock - last));
      last = w.clock;
      // From across the house cups and dice are smaller than a pixel or two, and a third of the steps is plenty.
      const eye = viewer === undefined ? undefined : w.players[viewer], far = !!eye && Math.hypot(eye.x - PLACES[s].x, eye.z - PLACES[s].z) > 12;
      turn = (turn + 1) % 3;
      for (const mesh of cups) mesh.visible = false;
      for (const pool of dice) pool.count = 0;
      for (const guest of guests.values()) guest.root.visible = false;
      // From these two stools one looks down at the cloth, and the salon is above the picture.
      if (far && !w.dragging && ['hilo', 'roulette'].includes(PLACES[eye!.at]?.kind)) {
        for (const pool of dice) pool.visible = false;
        return;
      }
      const waiting = w.players.filter((p) => p.here && p.at === s);
      const hands = r?.hands ?? fill(w, s, waiting[0]?.seat ?? 0, Math.max(1, waiting.length));
      const age = w.clock - t.since;
      hands.forEach((h, i) => {
        const seat = PLACES[s].seats[h.seat];
        if (h.p < 0) {
          let guest = guests.get(h.p);
          if (!guest) {
            guest = new Human(GUESTS[-1 - h.p], detail.low);
            guests.set(h.p, guest);
            tables.add(guest.root);
          }
          guest.root.visible = true;
          guest.root.position.set(seat.x, ground(seat.x, seat.z), seat.z);
          if (!far) late[i] = 0;
          else if ((late[i] = (late[i] ?? 0) + dt) && i % 3 !== turn) return;
          guest.live(far ? late[i] : dt, { now: w.clock, yaw: seat.yaw, pitch: 0.12, at: 'liars', seat: h.seat, tense: i === r?.turn, ...accusation(t, h.p) });
          late[i] = 0;
        }
        if (far) return;
        const mine = h.p === viewer && w.players[h.p]?.at === s;
        const seen = r && order(r, i) < r.shown;
        const up = !seen ? 0 : t.phase === 'done' || order(r, i) + 1 < r.shown ? 1 : ease(0, 0.28, w.clock - t.until + LIFT);
        const shaking = t.phase === 'run' && !reducedMotion() ? 1 - ease(0.12, 0.83, age) : 0;
        const [x, z] = before(h.seat, 1.2, (mine ? 0.53 : 0.18) * up + 0.052 * shaking * Math.sin(age * 38 + i));
        const mesh = cups[i];
        mesh.visible = !mine || t.phase === 'deal' && age > 0.52 || t.phase === 'done';
        mesh.position.set(x, TOP + 0.21 + up * 0.09 + shaking * 0.04, z);
        mesh.rotation.z = up * 0.56 + shaking * 0.15 * Math.sin(age * 33);
        const [cx, cz] = before(h.seat, 0.2);
        pile(tables, [cx, cz], TOP, ANTE, chipColor(w, h.p));
        if (r && (seen || mine && t.phase === 'run')) h.dice.forEach((pip, j) => {
          const [dx, dz] = places[j], match = seen && pip === face(r.bid);
          if (mine && !seen && age < 0.67) return;
          const [x, z] = mine && !seen
            ? before(h.seat, 0.91 + dz * 0.018, (innerHeight <= 520 && innerWidth > innerHeight ? -0.29 : -0.123) - (j - 2) * 0.108)
            : before(h.seat, 1.2 - up * (0.4 + dz * 0.06), (j - 2) * up * 0.102 + dx * (1 - up) * 0.061);
          const scale = mine && !seen ? 1.36 : match ? 1.26 : 1;
          pose.position.set(x, TOP + 0.035 * scale + (match ? 0.034 * up : 0), z);
          pose.rotation.set(0, seat.yaw + Math.sin(j * 7) * 0.21, 0);
          pose.scale.setScalar(scale);
          pose.updateMatrix();
          const pool = dice[pip - 1];
          pool.setColorAt(pool.count, match ? gold : ivory);
          pool.setMatrixAt(pool.count++, pose.matrix);
        });
      });
      for (const pool of dice) if ((pool.visible = pool.count > 0)) {
        pool.instanceMatrix.needsUpdate = true;
        pool.instanceColor!.needsUpdate = true;
      }
    },
  };
}
