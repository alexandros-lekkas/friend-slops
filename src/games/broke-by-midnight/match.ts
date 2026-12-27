import type { Lobby } from '../../net/lobby';
import { GuestSession, HostSession, type Session, type Snap } from './party/session';
import { RULES } from './sim/game';
import { MOST, type Act, type Event, type World } from './sim/world';
import { PLACES } from './sim/room';

export type TableSession = Session<World, Act, Event>;
type Host = HostSession<World, Act, Event>;
type Guest = GuestSession<World, Act, Event>;
type Room = Pick<Lobby, 'playerKey' | 'gate' | 'keepGate' | 'hosting' | 'who' | 'me'>;

type Message = { round: number } & (
  | { t: 'come'; seat: number }
  | { t: 'here' | 'end' }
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
  private loading = new Set<string>();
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

  members(): void {
    const host = this.host;
    if (!host || this.closed) return;
    this.room.keepGate();
    for (const [peer, seat] of this.seats) {
      if (this.room.who.some((p) => p.peer === peer)) continue;
      if (this.loading.delete(peer)) host.game.leave(seat);
      else host.drop(peer);
      this.seats.delete(peer);
      this.changed.delete(peer);
    }
    if (host.world.phase === 'over') return;
    for (const { peer, name, look } of this.room.who.slice(1)) {
      if (this.seats.has(peer)) continue;
      const key = this.room.playerKey(peer);
      if (!key) continue;
      const old = [...this.owners].find(([, owner]) => owner === key)?.[0];
      const seat = old !== undefined && host.game.back(old) ? old : host.game.join(name, look);
      if (seat < 0) continue;
      this.owners.set(seat, key);
      this.seats.set(peer, seat);
      for (const friend of this.seats.keys()) this.changed.add(friend);
      this.loading.add(peer);
      this.room.gate(peer, { t: 'come', round: this.round, seat });
    }
  }

  receive(peer: string, data: unknown): void {
    const m = data as Message;
    if (this.closed || !m || m.round !== this.round) return;
    if (this.host) {
      const seat = this.seats.get(peer);
      if (seat === undefined) return;
      if (m.t === 'here' && this.loading.delete(peer)) this.host.add(peer, seat);
      if (m.t === 'keys') this.host.receive(peer, m.keys);
      if (m.t === 'act') this.host.actFrom(peer, m.a);
    } else if (!this.room.hosting) {
      if (m.t === 'come' && !this.guest) this.join(m);
      if (m.t === 'end') return this.end();
      if (m.t !== 'snap' || !Array.isArray(m.f) || !Number.isFinite(m.c)) return;
      try {
        if (m.seats) this.seats = new Map(m.seats);
        if (this.guest) this.guest.receive(m);
        else if (m.w) {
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
      for (const peer of this.loading) this.room.gate(peer, { t: 'come', round: this.round, seat: this.seats.get(peer)! });
      if (this.seats.size < this.room.who.length - 1) this.members();
    }
    if (host.world.phase === 'lobby') {
      if (this.loading.size && ++this.waiting < 60 * 20) return false;
      host.act({ k: 'start' });
    }
    if (host.world.phase === 'over' && ++this.results >= 60 * 12) { this.end(); return false; }
    return true;
  }

  end(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.host) for (const peer of this.seats.keys()) this.room.gate(peer, { t: 'end', round: this.round });
    this.back();
  }
}
