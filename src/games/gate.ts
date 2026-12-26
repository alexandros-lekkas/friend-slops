import type { Lobby } from '../net/lobby';

/** What a game behind a gate supplies. Each keeps its own session, rules and pictures. */
export interface GateGame<S> {
  lobby(dt: number, seconds: number): void;
  start(room: Lobby): void;
  session(next: S): void;
  tick(): void;
  frame(dt: number, now: number): void;
  sound(effects: number, music: number): void;
  end(): void;
}
