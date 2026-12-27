import type { Lobby } from '../../net/lobby';
import { GuestSession, HostSession, type Session, type Snap } from './session';
import type { PartyWorld, Rules, Sim } from './types';

type Room = Pick<Lobby, 'playerKey' | 'gate' | 'hosting' | 'who' | 'me'> & Partial<Pick<Lobby, 'awaited' | 'tend'>>;
type Message<A> = { game: string; round: number } & (
  | { t: 'come'; seat: number }
  | { t: 'here' | 'end' | 'decline'; again?: boolean }
  | { t: 'act'; a: A }
  | { t: 'keys'; keys: unknown }
  | (Snap & { seats?: [string, number][] })
);

/** A round as it goes to the next host. Without `world` it holds no secret of the game: they go on from what they saw. */
export interface Kept {
  game: string;
  round: number;
  /** The seat of whoever ran it. */
  host: number;
  /** Who each seat belongs to, by player key. */
  owners: [seat: number, key: string][];
  /** Those who did not want to come, by key. */
  declined: string[];
  started: boolean;
  countdown?: number;
  world?: unknown;
  more?: unknown;
}
/** The friends of a host who has gone find the next one within a second. The clock waits this long for them, in ticks. */
const GATHER = 60 * 4;
/** Nobody runs this round any more. */
const LOST = 60 * 8;
const MAX_SEATS = 8;

export function invited(data: unknown): data is Extract<Message<unknown>, { t: 'come' }> {
  const m = data as Partial<Message<unknown>>;
  return m?.t === 'come' && Number.isSafeInteger(m.round) && Number.isInteger(m.seat) && m.seat! >= 0 && m.seat! < MAX_SEATS;
}

function readSeats(value: unknown, count: number): Map<string, number> | undefined {
  if (!Array.isArray(value) || value.length > count) return;
  const seats = new Map<string, number>();
  const used = new Set<number>();
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== 2) return;
    const [peer, seat] = row;
    if (typeof peer !== 'string' || seats.has(peer) || !Number.isInteger(seat) || seat < 0 || seat >= count || used.has(seat)) return;
    seats.set(peer, seat);
    used.add(seat);
  }
  if (seats.has('')) return seats;
}

/** Stable seats for this evening, independent of positions on the plaza's changing list. */
export class Match<W extends PartyWorld, A, E> {
  private host?: HostSession<W, A, E>;
  private guest?: GuestSession<W, A, E>;
  private round = 0;
  get number(): number { return this.round; }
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
  /** Seats of friends who were here a moment ago, with another host. They keep them, at their table. */
  private absent = new Set<number>();
  private gathered = 0;
  private refused = new Set<string>();
  /** For how many ticks I have had no host. */
  private lost = 0;
  /** I go on by myself, and the real host may come back. */
  private alone = false;

  constructor(readonly room: Room, private rules: Rules<W, A, E>, /** `goesOn`: the same round, from another browser. */ private play: (s: Session<W, A, E>, goesOn?: boolean) => void,
    private back: (again: boolean) => void, readonly game: string, private players: [min: number, max: number] = [1, MAX_SEATS], private countdown = false, private reading = () => false) {}

  private send(peer: string, packet: object): void {
    this.room.gate(peer, { ...packet, game: this.game, round: this.round });
  }

  start(): void {
    if (this.closed || !this.room.hosting || this.host || this.room.who.length < this.players[0] || this.room.who.length > this.players[1]) return;
    this.round = crypto.getRandomValues(new Uint32Array(1))[0];
    const host = this.run(0);
    const [first] = this.room.who;
    host.game.join(first.name, first.look);
    this.owners.set(0, this.room.playerKey('') ?? '');
    this.members();
    this.show(host);
    this.room.tend?.();
  }

  private shown = false;
  private show(s: Session<W, A, E>): void {
    this.play(s, this.shown);
    this.shown = true;
  }

  private run(me: number, game?: Sim<W, A, E>): HostSession<W, A, E> {
    return this.host = new HostSession(this.rules, me, (peer, s) => {
      const seats = this.changed.delete(peer) || s.w ? [['', me], ...this.seats] : undefined;
      this.send(peer, { ...s, seats });
    }, game);
  }

  /** For the next host. `whole`: with everything the rules know. */
  save(whole: boolean): Kept | undefined {
    const { host } = this;
    if (!host || this.closed) return undefined;
    const declined = [...this.declined].flatMap((peer) => this.room.playerKey(peer) ?? []);
    return {
      game: this.game, round: this.round, host: host.me, owners: [...this.owners], declined: [...declined, ...this.refused], started: this.started, countdown: host.countdown,
      ...(whole && { world: host.world, more: this.rules.save?.(host.game) ?? null }),
    };
  }

  /** The host is gone, or my own page was opened anew, and the round goes on here. `alone`: nobody else can find me yet. */
  takeOver(kept: Partial<Kept>, alone = false): void {
    // Alone already, and lost the host once more.
    if (this.closed || (alone && this.host)) return;
    const { guest } = this;
    const own = this.room.playerKey('');
    const load = (world: W, more: unknown) => this.rules.load?.(world, more) ?? this.rules.create(world);
    let game: Sim<W, A, E> | undefined;
    if (kept.world) try {
      game = load(structuredClone(kept.world) as W, kept.more ?? null);
    } catch (error) {
      console.warn('The round could not be opened.', error);
    }
    if (!game && guest) game = load(guest.last, undefined);
    const me = kept.owners?.find(([, key]) => key && key === own)?.[0] ?? guest?.me;
    if (!game || me === undefined || !game.world.players[me]) throw new Error('nothing to go on with');
    const others = kept.owners?.map(([seat]) => seat) ?? [...this.seats.values()];
    this.round = kept.round ?? this.round;
    this.owners = new Map(kept.owners);
    this.refused = new Set(kept.declined);
    this.started = kept.started ?? true;
    this.alone = alone;
    this.guest = undefined;
    this.gathered = this.waiting = this.results = this.lost = 0;
    for (const list of [this.seats, this.changed, this.loading, this.declined, this.absent]) list.clear();
    for (const seat of new Set(others)) {
      if (seat === me || !game.world.players[seat]?.here) continue;
      if (alone || seat === kept.host) game.leave(seat);
      else this.absent.add(seat);
    }
    if (!game.world.players[me].here) game.back(me);
    const host = this.run(me, game);
    host.countdown = kept.countdown ?? guest?.countdown ?? 0;
    this.show(host);
    this.room.tend?.();
  }

  /** Has this friend a seat in it? '' is me. */
  seated(peer: string): boolean {
    return peer ? this.seats.has(peer) : !!(this.host ?? this.guest);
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
    if (row === 0) return this.host?.me ?? this.seats.get('') ?? 0;
    return this.seats.get(this.room.who[row]?.peer);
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
    if (!host || this.closed || host.finished || !this.room.hosting) return;
    const present = new Set(this.room.who.map(p => p.peer));
    for (const peer of [...this.seats.keys(), ...this.loading.keys()]) if (!present.has(peer)) this.drop(peer);
    for (const peer of this.declined) if (!present.has(peer)) this.declined.delete(peer);
    for (const { peer } of this.room.who.slice(1)) if (this.refused.delete(this.room.playerKey(peer) ?? '')) this.declined.add(peer);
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
      if (old === undefined || (host.world.players[old]?.here && !this.absent.has(old))) continue;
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
    // Their line was cut, and I never saw it.
    if (!pending) return this.seats.has(peer) ? host.refresh(peer) : undefined;
    const friend = this.room.who.find(p => p.peer === peer), key = this.room.playerKey(peer);
    if (!friend || !key || this.rules.over(host.world)) return this.expire(peer);
    this.loading.delete(peer);
    // Players are a dense array. If a later invitation arrives first, swap only unoccupied slots.
    const seat = Math.min(pending.seat, host.world.players.length);
    if (seat !== pending.seat) for (const other of this.loading.values()) if (other.seat === seat) other.seat = pending.seat;
    if (this.owners.get(seat) === key) {
      if (!this.absent.delete(seat) && !host.game.back(seat)) return this.expire(peer);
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
    if (this.host && (this.room.hosting || !invited(m))) {
      if (m.t === 'here') return this.admit(peer, this.host);
      if (m.t === 'decline' && (this.loading.has(peer) || this.seats.has(peer))) return this.expire(peer);
      if (!this.seats.has(peer)) return;
      if (m.t === 'keys') this.host.receive(peer, m.keys);
      if (m.t === 'act') this.host.actFrom(peer, m.a);
    } else if (!this.room.hosting) {
      if (invited(m)) {
        // What I ran myself, alone or before I slept, is not what the others play.
        this.host = undefined;
        this.alone = false;
        this.join(m);
      }
      if (m.t === 'end') return this.close(m.again === true);
      if (m.t !== 'snap' || !Array.isArray(m.f) || m.f.length > MAX_SEATS) return;
      if (!this.guest && m.w === undefined) return;
      // Bots can fill the roster past the game's limit for friends.
      const seats = m.seats === undefined ? this.seats : readSeats(m.seats, Math.min(this.players[1], m.f.length));
      if (!seats) return;
      const seat = seats.get(this.room.who[this.room.me]?.peer) ?? this.guest?.me ?? this.seat;
      try {
        if (this.guest) {
          if (!this.guest.receive(m, m.w === undefined ? this.guest.me : seat)) return;
        } else {
          const guest = new GuestSession(this.rules, seat, m, (packet) => this.send('', packet));
          if (!guest.world) return;
          this.seat = seat;
          this.guest = guest;
          this.seats = seats;
          this.lost = 0;
          this.show(this.guest);
          return;
        }
        this.seats = seats;
        if (m.w !== undefined) this.lost = 0;
      } catch { this.end(); }
    }
  }

  get waitingForFriends(): boolean { return this.host ? !this.started : !this.guest; }

  /** A slow browser gets a head start. It can still take its place after the others have begun. */
  ready(): boolean {
    if (this.closed || this.adrift()) return false;
    const host = this.host;
    if (!host) return !!this.guest && !this.guest.finished;
    if (++this.retry % 60 === 0) {
      for (const [peer, { seat, expires }] of this.loading) {
        if (this.retry >= expires || this.rules.over(host.world)) this.expire(peer);
        else this.send(peer, { t: 'come', seat });
      }
      if (this.seats.size < this.room.who.length - 1) this.members();
    }
    if (this.absent.size) {
      if (++this.gathered < GATHER) return false;
      for (const seat of this.absent) host.game.leave(seat);
      this.absent.clear();
    }
    if (!this.started) {
      const few = host.world.players.length < this.players[0];
      if (this.loading.size && (++this.waiting < 60 * 20 || few)) return false;
      if (few) { this.end(); return false; }
      this.started = true;
      this.rules.start?.(host.game);
      if (this.countdown) host.countdown = 180;
    }
    if (this.rules.over(host.world)) {
      host.finish();
      if (this.rules.returnAfter && !this.reading() && ++this.results >= 60 * this.rules.returnAfter) this.end();
      return false;
    }
    return true;
  }

  /** While nobody runs it, it stands still. */
  private adrift(): boolean {
    if (this.room.awaited) this.lost ||= 1;
    else if (this.host ? this.room.hosting || this.alone : !this.lost) return false;
    else if (++this.lost > LOST) this.close(false);
    else if (!this.host && this.lost % 60 === 0) this.send('', { t: 'here' });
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
