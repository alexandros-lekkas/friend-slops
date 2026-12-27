import type { Lobby } from '../../net/lobby';
import { GuestSession, HostSession, type Session, type Snap } from './session';
import type { PartyWorld, Rules } from './types';

type Room = Pick<Lobby, 'playerKey' | 'gate' | 'hosting' | 'who' | 'me'>;
type Message<A> = { game: string; round: number } & (
  | { t: 'come'; seat: number }
  | { t: 'here' | 'end'; again?: boolean }
  | { t: 'act'; a: A }
  | { t: 'keys'; keys: unknown }
  | (Snap & { seats?: [string, number][] })
);

export function invited(data: unknown): data is Extract<Message<unknown>, { t: 'come' }> {
  const m = data as Partial<Message<unknown>>;
  return m?.t === 'come' && Number.isSafeInteger(m.round) && Number.isInteger(m.seat) && m.seat! > 0 && m.seat! < 8;
}

/** Stable seats for this evening, independent of positions on the plaza's changing list. */
export class Match<W extends PartyWorld, A, E> {
  private host?: HostSession<W, A, E>;
  private guest?: GuestSession<W, A, E>;
  private round = 0;
  private seat = 0;
  private seats = new Map<string, number>();
  private changed = new Set<string>();
  private owners = new Map<number, string>();
  private retry = 0;
  private loading = new Set<string>();
  private waiting = 0;
  private results = 0;
  private closed = false;
  private started = false;

  constructor(readonly room: Room, private rules: Rules<W, A, E>, private play: (s: Session<W, A, E>) => void,
    private back: (again: boolean) => void, readonly game: string, private max = 8) {}

  private send(peer: string, packet: object): void {
    this.room.gate(peer, { ...packet, game: this.game, round: this.round });
  }

  start(): void {
    if (this.closed || !this.room.hosting || this.host || this.room.who.length < 1 || this.room.who.length > this.max) return;
    this.round = crypto.getRandomValues(new Uint32Array(1))[0];
    const host = this.host = new HostSession(this.rules, 0, (peer, s) => {
      const seats = this.changed.delete(peer) || s.w ? [...this.seats] : undefined;
      this.send(peer, { ...s, seats });
    });
    const [first] = this.room.who;
    host.game.join(first.name, first.look);
    this.members();
    this.play(host);
  }

  /** No stream of deltas until the other end has the code to read the first, full snapshot. */
  join(m: { round: number; seat: number }): void {
    if (this.room.hosting || this.closed) return;
    this.round = m.round;
    this.seat = m.seat;
    this.send('', { t: 'here' });
  }

  /** Lobby rows move when somebody leaves. Voices follow peers to their seats. */
  seatOf(row: number): number | undefined {
    return row === 0 ? 0 : this.seats.get(this.room.who[row]?.peer);
  }

  members(): void {
    const host = this.host;
    if (!host || this.closed || host.finished) return;
    for (const [peer, seat] of this.seats) {
      if (this.room.who.some((p) => p.peer === peer)) continue;
      if (this.loading.delete(peer)) host.game.leave(seat);
      else host.drop(peer);
      this.seats.delete(peer);
      this.changed.delete(peer);
      for (const other of this.seats.keys()) this.changed.add(other);
    }
    if (this.rules.over(host.world)) return;
    for (const { peer, name, look } of this.room.who.slice(1)) {
      if (this.seats.has(peer) || this.seats.size >= this.max - 1) continue;
      const key = this.room.playerKey(peer);
      if (!key) continue;
      const old = [...this.owners].find(([, owner]) => owner === key)?.[0];
      const seat = old !== undefined && host.game.back(old) ? old : host.game.join(name, look);
      if (seat < 0) continue;
      this.owners.set(seat, key);
      this.seats.set(peer, seat);
      for (const friend of this.seats.keys()) this.changed.add(friend);
      this.loading.add(peer);
      this.send(peer, { t: 'come', seat });
    }
  }

  receive(peer: string, data: unknown): void {
    const m = data as Message<A>;
    if (this.closed || !m || m.game !== this.game || m.round !== this.round) return;
    if (this.host) {
      const seat = this.seats.get(peer);
      if (seat === undefined) return;
      if (m.t === 'here' && this.loading.delete(peer)) this.host.add(peer, seat);
      if (m.t === 'keys') this.host.receive(peer, m.keys);
      if (m.t === 'act') this.host.actFrom(peer, m.a);
    } else if (!this.room.hosting) {
      if (invited(m) && !this.guest) this.join(m);
      if (m.t === 'end') return this.end(m.again === true);
      if (m.t !== 'snap' || !Array.isArray(m.f) || !Number.isFinite(m.c)) return;
      try {
        if (m.seats) this.seats = new Map(m.seats);
        if (this.guest) this.guest.receive(m);
        else if (m.w) {
          this.guest = new GuestSession(this.rules, this.seat, m, (packet) => this.send('', packet));
          this.play(this.guest);
        }
      } catch { this.end(); }
    }
  }

  get waitingForFriends(): boolean { return this.host ? !this.started : !this.guest; }

  /** A slow browser gets a head start. It can still take its place after the others have begun. */
  ready(): boolean {
    if (this.closed) return false;
    const host = this.host;
    if (!host) return !!this.guest && !this.guest.finished;
    if (++this.retry % 60 === 0) {
      for (const peer of this.loading) this.send(peer, { t: 'come', seat: this.seats.get(peer)! });
      if (this.seats.size < this.room.who.length - 1) this.members();
    }
    if (!this.started) {
      if (this.loading.size && ++this.waiting < 60 * 20) return false;
      this.started = true;
      this.rules.start?.(host.game);
    }
    if (this.rules.over(host.world)) {
      host.finish();
      if (this.rules.returnAfter && ++this.results >= 60 * this.rules.returnAfter) this.end();
      return false;
    }
    return true;
  }

  end(again = false): void {
    if (this.closed) return;
    this.closed = true;
    if (this.host) for (const peer of this.seats.keys()) this.send(peer, { t: 'end', again });
    this.back(again);
  }
}
