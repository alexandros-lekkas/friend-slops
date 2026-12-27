import type { Lobby } from '../net/lobby';
import type { Drawing } from '../render/drawing';
import type { Sound } from '../audio';
import type { Controls } from '../input';
import { Match, invited, type Kept } from './party/match';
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
  finish(winnerRow?: number): void;
  leave(): void;
  /** Says in a word what became of it: a link to send, or the code to tell. */
  invite(): void | Promise<string>;
  settings(): void;
  tuning(): boolean;
  mic(): void;
  speaking(): boolean;
  talking(): Set<number>;
  test: boolean;
  nextGame?: { open(): void; holding(): boolean; reading(): boolean; departing(): boolean; started(): void };
}

/** The page only needs to know which visit owns the screen, voices and packets. */
export interface Visit {
  readonly visible: boolean;
  readonly ownSound?: boolean;
  /** Gets ready for the first picture while the plaza is still on the screen, a little at a time. More at a time once somebody waits for it (`waited`). */
  prepare?(waited: () => boolean): Promise<void>;
  /** Prepares the first picture from a live snapshot when the lobby was never shown. */
  prepareRound?(): Promise<void>;
  /** Escape and Android Back leave the frontmost screen. */
  back(): void;
  /** In a round, on your feet and with no board open. */
  readonly walks?: boolean;
  gamepad?(pad: Gamepad | undefined, now: number, dt: number): void;
  emote?(row: number, emote: number): void;
  readonly match?: Pick<Match<PartyWorld, never, never>, 'members' | 'seatOf' | 'save' | 'seated' | 'game' | 'number'>;
  readonly current?: { readonly finished: boolean };
  receive(room: Lobby, peer: string, message: unknown): void;
  /** Something small and often from a friend, straight from their browser (Lobby.cast). */
  heard?(peer: string, bytes: Uint8Array): void;
  /** The round goes on in this browser. See Match.takeOver. */
  goOn?(room: Lobby, kept: Partial<Kept>, alone?: boolean): void;
  end(): void;
  tick(): void;
  frame(dt: number, seconds: number): void;
  sound?(effects: number, music: number): void;
  /** A friend speaks: how far a game with its own sound steps back, 1 is not at all. */
  dip?(to: number): void;
  dispose(): void;
}

interface Choice { label: string; press?: () => void; main?: boolean; disabled?: boolean; back?: boolean; leave?: boolean }

/** One visit can play several rounds. The lobby survives them all, with the same room and microphone. */
export abstract class Round<W extends PartyWorld, A, E> {
  match?: Match<W, A, E>;
  current?: Session<W, A, E>;

  constructor(protected app: Library, private rules: Rules<W, A, E>, private players: [number, number] = [1, 8], private countdown = false) {}

  abstract session(next: Session<W, A, E>): void;
  protected abstract stopped(): void;
  /** The host has changed in the middle of a round. Nothing on the screen has to begin anew. */
  protected moved?(): void;
  /** A finished round may identify a winning seat for the plaza. */
  protected winnerSeat?(): number | undefined;

  private make(room: Lobby): Match<W, A, E> {
    return this.match = new Match(room, this.rules, (s, goesOn) => {
      this.current = s;
      if (goesOn) this.moved?.();
      else {
        this.app.nextGame?.started();
        this.session(s);
      }
    }, (again) => {
      const seat = !again && this.current?.finished ? this.winnerSeat?.() : undefined;
      const winner = seat === undefined ? undefined : room.who.findIndex((_, row) => this.match?.seatOf(row) === seat);
      this.current = this.match = undefined;
      this.stopped();
      if (!again) this.app.finish(winner !== undefined && winner >= 0 ? winner : undefined);
    }, this.app.id, this.players, this.countdown, () => !!this.app.nextGame?.reading());
  }

  private enough(room: Lobby): boolean {
    const n = room.who.length;
    return n >= this.players[0] && n <= this.players[1];
  }

  protected lobbyChoices(room: Lobby, result = false): Choice[] {
    const list: Choice[] = [];
    if (!result) list.push({ label: 'Invite · ' + room.code, press: this.app.invite });
    if (result && this.app.nextGame) list.push({ label: 'Next game', press: this.app.nextGame.open });
    if (!room.hosting && !result) list.push({ label: 'Waiting for ' + (room.who[0]?.name ?? 'host') });
    else if (room.hosting && !this.enough(room)) list.push({ label: this.players.join('–') + ' players' });
    else if (room.hosting) list.push({ disabled: this.app.nextGame?.holding(), label: result ? 'Again' : 'Start', main: true, press: () => result ? this.again() : this.start(room) });
    return list;
  }

  protected pauseChoices(resume: () => void): Choice[] {
    const room = this.app.room(), hosting = !!room?.hosting, friends = (room?.who.length ?? 1) > 1;
    return [
      { label: 'Resume', main: true, back: true, press: resume },
      { label: 'Settings', press: this.app.settings },
      ...(hosting ? [{ label: friends ? 'End for all' : 'End game', leave: true, press: () => this.end() }] : []),
      // A friend goes on hosting.
      ...(!hosting || friends ? [{ label: 'Leave room', leave: true, press: this.app.leave }] : []),
    ];
  }

  start(room: Lobby): void {
    if (!this.app.nextGame?.holding() && !this.match && room.hosting && this.enough(room)) this.make(room).start();
  }

  receive(room: Lobby, peer: string, message: unknown): void {
    if (invited(message) && message.game === this.app.id && !room.hosting && !this.match) this.make(room).join(message);
    else this.match?.receive(peer, message);
  }

  goOn(room: Lobby, kept: Partial<Kept>, alone = false): void {
    try {
      (this.match ?? this.make(room)).takeOver(kept, alone);
    } catch (error) {
      console.warn('The round could not go on.', error);
      this.end();
    }
  }

  protected again(): void {
    const room = this.app.room();
    if (this.app.nextGame?.holding() || !room?.hosting || !this.current?.finished || !this.enough(room)) return;
    this.match?.end(true);
    this.start(room);
  }

  end(): void { this.match?.end(); }
}
