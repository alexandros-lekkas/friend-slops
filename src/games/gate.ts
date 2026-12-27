import type { Lobby } from '../net/lobby';

import type { Drawing } from '../render/drawing';
import type { Sound } from '../audio';
import type { Controls } from '../input';
import { Match, invited } from './party/match';
import type { Session } from './party/session';
import type { PartyWorld, Rules } from './party/types';

/** The island has its own match. It shares the clock and the room with gate games. */
export interface GateGame<S> {
  lobby(dt: number, seconds: number): void;
  start(room: Lobby): void;
  session(next: S): void;
  tick(): void;
  frame(dt: number, now: number): void;
  sound(effects: number, music: number): void;
  end(): void;
}

export interface Library {
  id: string;
  drawing: Drawing;
  controls: Controls;
  sound: Sound;
  room(): Lobby | undefined;
  outside(): void;
  finish(): void;
  leave(): void;
  invite(): void;
  settings(): void;
  tuning(): boolean;
  mic(): void;
  speaking(): boolean;
  talking(): Set<number>;
  test: boolean;
}

/** The page only needs to know which visit owns the screen, voices and packets. */
export interface Visit {
  readonly visible: boolean;
  readonly ownSound?: boolean;
  gamepad?(pad: Gamepad | undefined, now: number, dt: number): void;
  emote?(row: number, emote: number): void;
  readonly match?: Pick<Match<PartyWorld, never, never>, 'members' | 'seatOf'>;
  readonly current?: unknown;
  receive(room: Lobby, peer: string, message: unknown): void;
  end(): void;
  tick(): void;
  frame(dt: number, seconds: number): void;
  sound?(effects: number, music: number): void;
  dispose(): void;
}

/** One visit can play several rounds. The lobby survives them all, with the same room and microphone. */
export abstract class Round<W extends PartyWorld, A, E> {
  match?: Match<W, A, E>;
  current?: Session<W, A, E>;

  constructor(protected app: Library, private rules: Rules<W, A, E>) {}

  abstract session(next: Session<W, A, E>): void;
  protected abstract stopped(): void;

  private make(room: Lobby): Match<W, A, E> {
    return this.match = new Match(room, this.rules, (s) => {
      this.current = s;
      this.session(s);
    }, (again) => {
      this.current = this.match = undefined;
      this.stopped();
      if (!again) this.app.finish();
    }, this.app.id);
  }

  start(room: Lobby): void {
    if (!this.match && room.hosting && room.who.length) this.make(room).start();
  }

  receive(room: Lobby, peer: string, message: unknown): void {
    if (invited(message) && !room.hosting && !this.match) this.make(room).join(message);
    else this.match?.receive(peer, message);
  }

  protected again(): void {
    const room = this.app.room();
    if (!room?.hosting || !this.current?.finished) return;
    this.match?.end(true);
    this.start(room);
  }

  end(): void { this.match?.end(); }
}
