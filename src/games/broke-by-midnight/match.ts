import type { Lobby } from '../../net/lobby';
import { GuestSession, HostSession, type Session, type Snap } from './party/session';
import { openSeats, RULES } from './sim/game';
import { MOST, type Act, type Event, type World } from './sim/world';
import { PLACES } from './sim/room';

export type TableSession = Session<World, Act, Event>;
type Host = HostSession<World, Act, Event>;
type Guest = GuestSession<World, Act, Event>;
type Room = Pick<Lobby, 'playerKey' | 'gate' | 'hosting' | 'who' | 'me'>;

type Message = { round: number } & (
  | { t: 'come'; seat: number }
  | { t: 'here' | 'end' | 'decline' }
  | { t: 'act'; a: Act }
  | { t: 'keys'; keys: unknown }
  | (Snap & { seats?: [string, number][] })
);

export function invited(data: unknown): data is Extract<Message, { t: 'come' }> {
  const m = data as Partial<Message>;
  return m?.t === 'come' && Number.isSafeInteger(m.round) && Number.isInteger(m.seat) && m.seat! > 0 && m.seat! < MOST;
}

/** Check indices before handing a stranger's choices to a table. Its rules check prices, turn and ownership. */
function valid(a: Act): boolean {
  if (!a || typeof a !== 'object') return false;
  switch (a.k) {
    case 'sit': return Number.isInteger(a.s) && !!PLACES[a.s];
    case 'start': return false;
    case 'buy': return typeof a.item === 'string';
    case 'bet': return Number.isSafeInteger(a.pick) && Number.isSafeInteger(a.amt);
    case 'back': return (a.pick === undefined || Number.isSafeInteger(a.pick)) && (a.amt === undefined || Number.isSafeInteger(a.amt));
    case 'move': return Number.isSafeInteger(a.pick);
    case 'hint': return Number.isSafeInteger(a.p) && typeof a.hit === 'boolean';
    case 'pass': return Number.isSafeInteger(a.p);
    case 'raise': return a.amt === undefined || (Number.isSafeInteger(a.amt) && a.amt > 0);
    case 'open': return Number.isSafeInteger(a.tile);
    case 'bets': return Array.isArray(a.bets);
    default: return typeof a.k === 'string';
  }
}

/** Stable seats for this evening, independent of positions on the plaza's changing list. */
export class Match {
  private host?: Host;
  private guest?: Guest;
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

  constructor(readonly room: Room, private play: (s: TableSession) => void, private back: () => void) {}

  start(): void {
    if (!this.room.hosting || this.host || this.room.who.length < 1 || this.room.who.length > MOST) return;
    this.round = crypto.getRandomValues(new Uint32Array(1))[0];
    const host = this.host = new HostSession({ ...RULES, valid }, 0, (peer, s) => {
      const seats = this.changed.delete(peer) || s.w ? [...this.seats] : undefined;
      this.room.gate(peer, { ...s, round: this.round, seats });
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
    this.room.gate('', { t: 'here', round: this.round });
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
    this.room.gate(peer, { t: 'end', round: this.round });
  }

  members(): void {
    const host = this.host;
    if (!host || this.closed) return;
    const present = new Set(this.room.who.map(p => p.peer));
    for (const peer of [...this.seats.keys(), ...this.loading.keys()]) if (!present.has(peer)) this.drop(peer);
    for (const peer of this.declined) if (!present.has(peer)) this.declined.delete(peer);
    if (host.world.phase === 'over') return;
    // An invitation reserves space, without putting anyone in the simulation or changing a purse.
    const vacant = openSeats(host.world);
    const reserved = new Set([...this.loading.values()].map(entry => entry.seat));
    const guests = this.room.who.slice(1).filter(({ peer }) => !this.seats.has(peer) && !this.loading.has(peer) && !this.declined.has(peer));
    const invite = (peer: string, seat: number) => {
      reserved.add(seat);
      this.loading.set(peer, { seat, expires: this.retry + 45 * 60 });
      this.room.gate(peer, { t: 'come', round: this.round, seat });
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
        if (next === undefined) this.room.gate(other, { t: 'end', round: this.round });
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

  private admit(peer: string, host: Host): void {
    const pending = this.loading.get(peer);
    if (!pending) return;
    const friend = this.room.who.find(p => p.peer === peer), key = this.room.playerKey(peer);
    if (!friend || !key || host.world.phase === 'over') return this.expire(peer);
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
    const m = data as Message;
    if (this.closed || !m || m.round !== this.round) return;
    if (this.host) {
      if (m.t === 'here') return this.admit(peer, this.host);
      if (m.t === 'decline' && (this.loading.has(peer) || this.seats.has(peer))) return this.expire(peer);
      if (!this.seats.has(peer)) return;
      if (m.t === 'keys') this.host.receive(peer, m.keys);
      if (m.t === 'act') this.host.actFrom(peer, m.a);
    } else if (!this.room.hosting) {
      if (m.t === 'come' && !this.guest) this.join(m);
      if (m.t === 'end') return this.end(false);
      if (m.t !== 'snap' || !Array.isArray(m.f) || !Number.isFinite(m.c)) return;
      try {
        if (m.seats) this.seats = new Map(m.seats);
        if (this.guest) this.guest.receive(m);
        else if (m.w) {
          // The first snapshot confirms the seat after any out-of-order arrivals.
          this.seat = this.seatOf(this.room.me) ?? this.seat;
          this.guest = new GuestSession(RULES, this.seat, m, (packet) => this.room.gate('', { ...packet, round: this.round }));
          this.play(this.guest);
        }
      } catch { this.end(); }
    }
  }

  /** A slow browser gets a head start. It can still take its place after the others have begun. */
  ready(): boolean {
    if (this.closed) return false;
    const host = this.host;
    if (!host) return !!this.guest;
    if (++this.retry % 60 === 0) {
      for (const [peer, { seat, expires }] of this.loading) {
        if (this.retry >= expires || host.world.phase === 'over') this.expire(peer);
        else this.room.gate(peer, { t: 'come', round: this.round, seat });
      }
      if (this.seats.size < this.room.who.length - 1) this.members();
    }
    if (host.world.phase === 'lobby') {
      if (this.loading.size && ++this.waiting < 60 * 20) return false;
      host.act({ k: 'start' });
    }
    if (host.world.phase === 'over' && ++this.results >= 60 * 12) { this.end(); return false; }
    return true;
  }

  end(notify = true): void {
    if (this.closed) return;
    this.closed = true;
    if (this.host) for (const peer of [...this.seats.keys(), ...this.loading.keys()]) this.room.gate(peer, { t: 'end', round: this.round });
    else if (notify && !this.guest && !this.room.hosting) this.room.gate('', { t: 'decline', round: this.round });
    this.back();
  }
}
