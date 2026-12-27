import { PEOPLE } from '../../people';
import { atan2, cos, sin } from '../../sim/exact';
import { stride, TICK, walker, type Walker } from '../../sim/stride';
import { idleInput, type Body, type Input, type Person, type Rules } from './types';

export interface Runner extends Person, Walker { name: string; look: number; bot?: boolean; swings?: number }
export interface Field<S> { players: Runner[]; clock: number; state: S }

interface Play<S, A, E> {
  create(): S;
  spawn?(p: Runner, w: Field<S>): void;
  /** How high the ground is there for that seat. Up to half a metre is a step, more is a wall or a drop. Host and guest both ask,
   *  so no luck in here, and what moves goes by `w.clock`. Without it the ground is level at 0. */
  floor?(w: Field<S>, x: number, z: number, seat: number): number;
  fence?(p: Runner, w: Field<S>): void;
  step(w: Field<S>, events: E[]): void;
  /** With fewer people than this, bots take the seats that are left. */
  bots?: number;
  /** The keys a bot presses now, with mx and mz a direction at most one long. */
  bot?(p: Runner, w: Field<S>): Partial<Input>;
  over(w: Field<S>): boolean;
  /** Return only the state this seat may see. Players, clock and events are always public. */
  visible?(w: Field<S>, seat: number): S;
  valid?(a: A): boolean;
  act?(w: Field<S>, seat: number, a: A, events: E[]): void;
  /** The host vanished, and the next one knows only what `visible` showed their seat. Settle or draw anew what was hidden. */
  mend?(w: Field<S>): void;
}

/** A whole number below `n`, new in every round. Draw it in `create` and keep it in the state, so the next host has it too. */
export const chance = (n: number): number => crypto.getRandomValues(new Uint32Array(1))[0] % n;

const NAMES = ['Gary', 'Linda', 'Kevin', 'Brenda', 'Todd', 'Susan', 'Craig'];
/** Runs from place to place near the middle, each in its own time. */
function stroll({ id, x, z }: Runner, { clock }: { clock: number }): Partial<Input> {
  const turn = Math.floor(clock * 0.6 + id * 0.37) * 2.4 + id * 1.7, way = atan2(sin(turn) * 5 - x, cos(turn) * 5 - z);
  return { mx: sin(way), mz: cos(way) };
}

/** Fixed seats, the plaza walk and the same collisions in prediction and play. */
export function walking<S, A = never, E = never>(play: Play<S, A, E>): Rules<Field<S>, A, E> {
  const move = (body: Body, input: Input, w: Field<S>) => {
    stride(body as Runner, input, TICK, play.fence && (() => play.fence!(body as Runner, w)),
      play.floor && ((x, z) => play.floor!(w, x, z, (body as Runner).id)));
    body.pitch = input.pitch;
  };
  const rules: Rules<Field<S>, A, E> = {
    // The friends have their seats by now. One who comes later takes over a bot.
    start: play.bots ? ({ world: { players }, join }) => {
      while (players.length < play.bots!) {
        const id = players.length, taken = new Set(players.map((p) => p.look));
        let look = (players[0].look + 3 + id * 5) % PEOPLE.length;
        while (taken.has(look)) look = (look + 1) % PEOPLE.length;
        players[join(NAMES[id - 1], look)].bot = true;
      }
    } : undefined,
    over: play.over, valid: play.valid, floor: play.floor,
    // Newcomers wait for the next round. Whoever was invited before the start may still arrive.
    open: (w) => w.clock ? [] : undefined,
    visible: play.visible ? (w, key, seat) => key === 'state' ? play.visible!(w, seat) : undefined : undefined,
    load(world, more) {
      if (more === undefined) play.mend?.(world);
      return rules.create(world);
    },
    predict: (body, _me, input, _clock, w) => move(body, input, w),
    create(world = { players: [] as Runner[], state: play.create(), clock: 0 }) {
      return {
        world, events: [],
        join(name, look, seat) {
          const id = seat ?? world.players.length;
          if ((seat === undefined && world.clock) || id > world.players.length || (world.players[id]?.here && !world.players[id].bot)) return -1;
          const p = { ...walker((id % 2 ? 1 : -1) * Math.ceil(id / 2) * 1.3), id, name, look, here: true, pitch: 0 };
          world.players[id] = p;
          play.spawn?.(p, world);
          if (play.floor) p.y = play.floor(world, p.x, p.z, id);
          return id;
        },
        back(id) {
          const p = world.players[id];
          if (!p || p.here) return false;
          return p.here = true;
        },
        leave(id) { world.players[id].here = false; },
        drive(id, input) { move(world.players[id], input, world); },
        act(id, a) { if (play.valid?.(a)) play.act?.(world, id, a, this.events); },
        step() {
          world.clock += TICK;
          for (const p of world.players) if (p.bot) move(p, { ...idleInput(p.yaw), ...(play.bot ?? stroll)(p, world) }, world);
          play.step(world, this.events);
        },
      };
    },
  };
  return rules;
}
