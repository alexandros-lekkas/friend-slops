import type { Lobby } from '../../net/lobby';
import { GuestSession, HostSession, type Session, type Snap } from './session';
import type { PartyWorld, Rules } from './types';

type Room = Pick<Lobby, 'playerKey' | 'gate' | 'hosting' | 'who' | 'me'>;
type Message<A> = { game: string; round: number } & (
  | { t: 'come'; seat: number }
  | { t: 'here' | 'end' | 'decline'; again?: boolean }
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
  private loading = new Map<string, { seat: number; expires: number }>();
  private declined = new Set<string>();
  private waiting = 0;
  private results = 0;
  private closed = false;
  private started = false;

  constructor(readonly room: Room, private rules: Rules<W, A, E>, private play: (s: Session<W, A, E>) => void,
    private back: (again: boolean) => void, readonly game: string, private players: [min: number, max: number] = [1, 8]) {}

  private send(peer: string, packet: object): void {
    this.room.gate(peer, { ...packet, game: this.game, round: this.round });
  }

  start(): void {
    if (this.closed || !this.room.hosting || this.host || this.room.who.length < this.players[0] || this.room.who.length > this.players[1]) return;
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

  private drop(peer: string): void {
    this.loading.delete(peer);
    if (this.seats.delete(peer)) {
      this.host!.drop(peer);
      for (const friend of this.seats.keys()) this.changed.add(friend);
    }
    this.changed.delete(peer);
  }

  private expire(peer: string): void {
    this.drop(peer);
    this.declined.add(peer);
    this.send(peer, { t: 'end' });
  }

  /** An invitation reserves space, without putting anyone in the game. */
  private vacant(world: W): number[] {
    const { players } = world, seats = Array.from({ length: this.players[1] }, (_, i) => i);
    // Empty seats first. Somebody who left might still come back for theirs.
    return (this.rules.open?.(world) ?? [...seats.slice(players.length), ...seats.filter((i) => players[i] && !players[i].here)])
      .filter((i) => i < this.players[1]);
  }

  members(): void {
    const host = this.host;
    if (!host || this.closed || host.finished) return;
    const present = new Set(this.room.who.map(p => p.peer));
    for (const peer of [...this.seats.keys(), ...this.loading.keys()]) if (!present.has(peer)) this.drop(peer);
    for (const peer of this.declined) if (!present.has(peer)) this.declined.delete(peer);
    if (this.rules.over(host.world)) return;
    const vacant = this.vacant(host.world);
    const reserved = new Set([...this.loading.values()].map(entry => entry.seat));
    const guests = this.room.who.slice(1).filter(({ peer }) => !this.seats.has(peer) && !this.loading.has(peer) && !this.declined.has(peer));
    const invite = (peer: string, seat: number) => {
      reserved.add(seat);
      this.loading.set(peer, { seat, expires: this.retry + 45 * 60 });
      this.send(peer, { t: 'come', seat });
    };
    // A reservation is not a seat. The owner who comes back takes it, and the loader waits or moves.
    for (const { peer } of guests) {
      const key = this.room.playerKey(peer);
      if (!key) continue;
      const old = [...this.owners].find(([, owner]) => owner === key)?.[0];
      if (old === undefined || host.world.players[old]?.here) continue;
      const holder = [...this.loading].find(([, entry]) => entry.seat === old);
      if (holder) {
        const [other] = holder;
        this.loading.delete(other);
        reserved.delete(old);
        const next = vacant.find(id => !reserved.has(id) && id !== old);
        if (next === undefined) this.send(other, { t: 'end' });
        else invite(other, next);
      }
      invite(peer, old);
    }
    for (const { peer } of guests) {
      if (this.loading.has(peer) || this.declined.has(peer)) continue;
      const key = this.room.playerKey(peer);
      if (!key) continue;
      const seat = vacant.find(id => !reserved.has(id));
      if (seat === undefined) continue;
      invite(peer, seat);
    }
  }

  private admit(peer: string, host: HostSession<W, A, E>): void {
    const pending = this.loading.get(peer);
    if (!pending) return;
    const friend = this.room.who.find(p => p.peer === peer), key = this.room.playerKey(peer);
    if (!friend || !key || this.rules.over(host.world)) return this.expire(peer);
    this.loading.delete(peer);
    // Players are a dense array. If a later invitation arrives first, swap only unoccupied slots.
    const seat = Math.min(pending.seat, host.world.players.length);
    if (seat !== pending.seat) for (const other of this.loading.values()) if (other.seat === seat) other.seat = pending.seat;
    if (this.owners.get(seat) === key) {
      if (!host.game.back(seat)) return this.expire(peer);
    } else {
      const owner = this.owners.get(seat);
      if (owner && [...this.loading].some(([other, entry]) => entry.seat === seat && this.room.playerKey(other) === owner)) return this.expire(peer);
      if (host.game.join(friend.name, friend.look, seat) < 0) return this.expire(peer);
    }
    this.owners.set(seat, key);
    this.seats.set(peer, seat);
    for (const other of this.seats.keys()) this.changed.add(other);
    host.add(peer, seat);
  }

  receive(peer: string, data: unknown): void {
    const m = data as Message<A>;
    if (this.closed || !m || m.game !== this.game || m.round !== this.round) return;
    if (this.host) {
      if (m.t === 'here') return this.admit(peer, this.host);
      if (m.t === 'decline' && (this.loading.has(peer) || this.seats.has(peer))) return this.expire(peer);
      if (!this.seats.has(peer)) return;
      if (m.t === 'keys') this.host.receive(peer, m.keys);
      if (m.t === 'act') this.host.actFrom(peer, m.a);
    } else if (!this.room.hosting) {
      if (invited(m) && !this.guest) this.join(m);
      if (m.t === 'end') return this.close(m.again === true);
      if (m.t !== 'snap' || !Array.isArray(m.f) || !Number.isFinite(m.c)) return;
      try {
        if (m.seats) this.seats = new Map(m.seats);
        if (this.guest) this.guest.receive(m);
        else if (m.w) {
          // The first snapshot confirms the seat after any out-of-order arrivals.
          this.seat = this.seatOf(this.room.me) ?? this.seat;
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
      for (const [peer, { seat, expires }] of this.loading) {
        if (this.retry >= expires || this.rules.over(host.world)) this.expire(peer);
        else this.send(peer, { t: 'come', seat });
      }
      if (this.seats.size < this.room.who.length - 1) this.members();
    }
    if (!this.started) {
      const few = host.world.players.length < this.players[0];
      if (this.loading.size && (++this.waiting < 60 * 20 || few)) return false;
      if (few) { this.end(); return false; }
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
    if (this.host) for (const peer of [...this.seats.keys(), ...this.loading.keys()]) this.send(peer, { t: 'end', again });
    else if (!this.guest && !this.room.hosting) this.send('', { t: 'decline' });
    this.close(again);
  }

  private close(again: boolean): void {
    this.closed = true;
    this.back(again);
  }
}
