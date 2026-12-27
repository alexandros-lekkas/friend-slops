import { stride, TICK, walker, type Walker } from '../../sim/stride';
import type { Body, Input, Person, Rules } from './types';

export interface Runner extends Person, Walker { name: string; look: number }
export interface Field<S> { players: Runner[]; clock: number; state: S }

interface Play<S, A, E> {
  create(): S;
  spawn?(p: Runner, w: Field<S>): void;
  fence?(p: Walker, w: Field<S>): void;
  step(w: Field<S>, events: E[]): void;
  over(w: Field<S>): boolean;
  /** Return only the state this seat may see. Players, clock and events are always public. */
  visible?(w: Field<S>, seat: number): S;
  valid?(a: A): boolean;
  act?(w: Field<S>, seat: number, a: A, events: E[]): void;
}

/** Fixed seats, the plaza walk and the same collisions in prediction and play. */
export function walking<S, A = never, E = never>(play: Play<S, A, E>): Rules<Field<S>, A, E> {
  const move = (body: Body, input: Input, w: Field<S>) => {
    stride(body as Runner, input, TICK, play.fence && ((p) => play.fence!(p, w)));
    body.pitch = input.pitch;
  };
  return {
    over: play.over, valid: play.valid,
    // Newcomers wait for the next round. Whoever was invited before the start may still arrive.
    open: (w) => w.clock ? [] : undefined,
    visible: (w, key, seat) => key === 'state' ? play.visible?.(w, seat) : undefined,
    predict: (body, _me, input, _clock, w) => move(body, input, w),
    create(world = { players: [] as Runner[], state: play.create(), clock: 0 }) {
      return {
        world, events: [],
        join(name, look, seat) {
          const id = seat ?? world.players.length;
          if ((seat === undefined && world.clock) || id > world.players.length || world.players[id]?.here) return -1;
          const p = { ...walker((id % 2 ? 1 : -1) * Math.ceil(id / 2) * 1.3), id, name, look, here: true, pitch: 0 };
          world.players[id] = p;
          play.spawn?.(p, world);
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
          play.step(world, this.events);
        },
      };
    },
  };
}
