/** Presentation only. A speculative action never gets into a snapshot or a replacement host. */
import { actThing, fly, grip, type Move, type Thing, type ThingAction, type Things } from './things';
import type { Body } from './types';
import type { Field } from './walking';

type Point = Pick<Body, 'x' | 'y' | 'z'>;
export interface DrawnRound {
  world: Field<Things>; poses: Body[]; me: number;
  readonly snapshotClock?: number;
}
interface Guess {
  move: Move; previous?: Move; index: number; item?: Thing;
  pushed: number; vx: number; vz: number;
}
const same = (a?: Move, b?: Move) => a?.at === b?.at && a?.k === b?.k;
export class ThingPicture {
  private guess?: Guess;
  private confirmed?: { local: Move; host: Move };
  private round?: DrawnRound;
  points: Point[] = [];
  moves: Things['moves'] = {};
  items: Thing[] = [];
  poses: Body[] = [];

  press(s: DrawnRound, a: ThingAction) {
    if (s.snapshotClock === undefined) return;
    this.frame(s, 0);
    const { world, me } = s;
    const players = world.players.map((p, id) => ({ ...p, ...this.poses[id] }));
    const state = { moves: { ...this.moves }, things: this.items.map((t, i) => ({ ...t, ...this.points[i], by: [...t.by] })) };
    const before = state.moves[me];
    actThing({ clock: world.clock, players, state }, me, a);
    const move = state.moves[me];
    if (move === before) return;
    const index = state.things.findIndex((t, i) => {
      const old = this.items[i];
      return t.by.length !== old.by.length || t.vx !== old.vx || t.vz !== old.vz;
    });
    const pushed = players.findIndex((p, i) => p.down !== world.players[i].down);
    this.guess = { move, previous: world.state.moves[me], index, item: state.things[index], pushed,
      vx: players[pushed]?.vx ?? 0, vz: players[pushed]?.vz ?? 0 };
  }

  frame(s: DrawnRound, dt: number) {
    if (this.round !== s) { this.guess = this.confirmed = undefined; this.points = []; this.round = s; }
    const { clock, state } = s.world;
    const guess = this.guess;
    const host = state.moves[s.me];
    if (guess && host && !same(host, guess.previous) && host.k === guess.move.k) {
      this.confirmed = { local: guess.move, host };
      this.guess = undefined;
    } else if (guess && (clock - guess.move.at >= 0.42 || clock < guess.move.at - 0.05)) this.guess = undefined;
    if (this.confirmed && !same(host, this.confirmed.host)) this.confirmed = undefined;
    const active = this.guess;
    this.items = state.things;
    this.moves = this.confirmed ? { ...state.moves, [s.me]: this.confirmed.local } : state.moves;
    this.poses = s.poses;
    if (active) {
      this.moves = { ...state.moves, [s.me]: active.move };
      if (active.item) { this.items = [...state.things]; this.items[active.index] = active.item; }
      if (active.pushed >= 0 && this.poses[active.pushed]) {
        const n = active.pushed, p = this.poses[n], t = Math.min(0.2, Math.max(0, clock - active.move.at));
        this.poses = [...this.poses];
        this.poses[n] = { ...p, x: p.x + active.vx * t * (1 - 2.5 * t), z: p.z + active.vz * t * (1 - 2.5 * t) };
      }
    }
    this.points.length = this.items.length;
    this.items.forEach((t, i) => {
      if (t.by.length === t.need && t.by.every(id => this.poses[id])) {
        this.points[i] = grip(t, this.poses);
        return;
      }
      const next = { ...t };
      const age = clock - (t === active?.item ? active.move.at : s.snapshotClock ?? clock);
      if (!t.by.length && age > 0) fly(next, Math.min(0.42, age));
      const point = this.points[i];
      if (!point) { this.points[i] = { x: next.x, y: next.y, z: next.z }; return; }
      const f = 1 - Math.exp(-32 * dt);
      for (const axis of ['x','y','z'] as const) point[axis] += (next[axis] - point[axis]) * f;
    });
  }
}
