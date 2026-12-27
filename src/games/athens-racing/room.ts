import type { Lobby } from '../../net/lobby';

/**
 * A race in the plaza's own room. Every browser drives only its own car and tells the others where it is, twenty times a second and
 * straight from each to all. The host keeps the list of drivers, the start and the results. Nothing here is secret, so everybody has
 * the whole list, and whoever hosts next goes on from it.
 * The game itself (race/Tools/rooms.js) sees what its own rooms used to be: `players`, `round`, `startAt`, `finish()`.
 */
type Room = Pick<Lobby, 'playerKey' | 'gate' | 'hosting' | 'who' | 'me' | 'code' | 'tend' | 'cast'>;
export type Pose = [seq: number, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, s: number, vx: number, vy: number, w: number, flags: number, stamp: number];
export interface Own { x: number; y: number; z: number; yaw: number; pitch: number; groundRoll: number; s: number; speed?: number; lateral?: number; yawRate?: number; ahead?: number }
export interface Driver {
  /** Their seat, for as long as this race and the ones after it go on. */
  id: string;
  /** Their line, as the host knows it. '' is the host. */
  peer: string;
  name: string;
  paint: number;
  look?: Record<string, string>;
  ready: boolean;
  grid?: number;
  warm?: boolean;
  time?: number;
  retired?: boolean;
  flag?: string;
  away?: boolean;
  left?: number;
}
/** What the game wants to hear. It hangs itself in when its page has loaded. */
export interface Hooks {
  look?: Record<string, string>;
  change(room: RaceRoom): void;
  start(): void;
  /** The race is on without me: look on. */
  watch(): void;
  /** Back to the board, before the next race. */
  lobby(): void;
  pose(id: string, pose: Pose, now: number): void;
  react(id: string, r: number): void;
  hit(from: string, dvx: number, dvy: number): void;
  checks?: { reset(go: number | null): void; start?(go: number, now: number): void; observe(id: string, s: number, now: number): void; judge(id: string, time: number, now: number): string | null | undefined } | null;
}
interface Result { t: 'finish' | 'retire'; heat: string; time?: number }
interface World { players: Driver[]; heat: string | null; go: number | null; contact: boolean }
export interface Kept { game: string; round: number; host: number; owners: [seat: number, key: string][]; declined: string[]; started: boolean; world?: World }

const GAME = 'athens-racing';
export const SEATS = 8;
/** As many as the game has paints for a room (ROOM_PAINTS in race/Tools/z4-paints.js). */
export const PAINTS = 8;
const REACTIONS = 4;
/** Everybody loads a coast of their own. So long a slow computer is waited for, once mine is ready. */
const WAIT = 60_000;
/** Whoever is ready later than that drives all the same, on their own clock. After this one looks on. */
const LATE = 60_000;
/** Who was invited and says nothing is not coming. */
const PATIENCE = 90_000;
/** A driver who left counts as out after this. */
const AWAY = 30_000;

const LOOK = ['p', 'f', 'w', 'c', 't', 'n', 'd'];
export function cleanLook(look: unknown): Record<string, string> | undefined {
  if (!look || typeof look !== 'object' || Array.isArray(look)) return undefined;
  const all = look as Record<string, unknown>;
  return Object.fromEntries(LOOK.flatMap((k) => (typeof all[k] === 'string' && (all[k] as string).length <= 24 ? [[k, all[k] as string]] : [])));
}

// One car in one packet: a mark, the race it belongs to, then paint, count, place, attitude, road distance, speed over ground, turn, flags and the clock.
const MARK = 0x52, LONG = 30, ANGLE = 32768 / Math.PI;
export const isPose = (m: Uint8Array): boolean => m[0] === MARK && m.length === LONG;
const whole = (n: number, most: number) => Math.max(-most - 1, Math.min(most, Math.round(n)));
export function writePose(tag: number, slot: number, p: Pose): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(LONG), v = new DataView(bytes.buffer);
  v.setUint8(0, MARK);
  v.setUint32(1, tag);
  v.setUint8(5, slot);
  v.setUint16(6, p[0]);
  // Centimetres in 24 bits. The next field takes the fourth byte.
  v.setInt32(8, Math.round(p[1] * 100) << 8);
  v.setInt32(11, Math.round(p[2] * 100) << 8);
  v.setInt16(14, whole(p[3] * 100, 32767));
  v.setInt16(16, Math.round(Math.atan2(Math.sin(p[4]), Math.cos(p[4])) * ANGLE));
  v.setInt8(18, whole(p[5] * 100, 127));
  v.setInt8(19, whole(p[6] * 100, 127));
  v.setUint16(20, Math.max(0, Math.round((p[7] + 50) * 5)));
  v.setInt16(22, whole(p[8] * 100, 32767));
  v.setInt16(24, whole(p[9] * 100, 32767));
  v.setInt8(26, whole(p[10] * 20, 127));
  v.setUint8(27, p[11] & 255);
  v.setUint16(28, p[12] & 65535);
  return bytes;
}
export function readPose(bytes: Uint8Array): { tag: number; slot: number; pose: Pose } {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  return { tag: v.getUint32(1), slot: v.getUint8(5), pose: [v.getUint16(6), (v.getInt32(8) >> 8) / 100, (v.getInt32(11) >> 8) / 100, v.getInt16(14) / 100, v.getInt16(16) / ANGLE,
    v.getInt8(18) / 100, v.getInt8(19) / 100, v.getUint16(20) / 5 - 50, v.getInt16(22) / 100, v.getInt16(24) / 100, v.getInt8(26) / 20, v.getUint8(27), v.getUint16(28)] };
}

const fair = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const seat = (id: unknown): id is string => typeof id === 'string' && /^[0-7]$/.test(id);
const driver = (d: Partial<Driver>): d is Driver => !!d && seat(d.id) && typeof d.peer === 'string' && typeof d.name === 'string' && d.name.length < 80
  && Number.isInteger(d.paint) && d.paint! >= 0 && d.paint! < PAINTS && (d.grid === undefined || (Number.isInteger(d.grid) && d.grid >= 0 && d.grid < SEATS)) && (d.time === undefined || fair(d.time));
const world = (w: Partial<World> | undefined): w is World => !!w && Array.isArray(w.players) && w.players.length > 0 && w.players.length <= SEATS && w.players.every(driver)
  && new Set(w.players.map((p) => p.id)).size === w.players.length && new Set(w.players.map((p) => p.paint)).size === w.players.length
  && (w.heat === null || typeof w.heat === 'string') && (w.go === null || fair(w.go));
const shuffled = <T>(list: T[]): T[] => {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
};

export class RaceRoom {
  id = '';
  /** The meeting: from the first start until everybody walks back. `round` below is one race of it. */
  meeting = 0;
  round: string | null = null;
  contact = false;
  spectator = false;
  flags = 0;
  live = true;
  private drivers: Driver[] = [];
  private hooks?: Hooks;
  private owners = new Map<string, string>();
  private coming = new Map<string, { seat: string; until: number }>();
  private declined = new Set<string>();
  private goAt: number | null = null;
  /** The host's clock less mine. It stays when somebody else hosts. */
  private offset = 0;
  private rtt = Infinity;
  private warm = false;
  private warmAt = 0;
  private result?: Result;
  private sequence = 0;
  private lastSend = -Infinity;
  private lastPose?: Uint8Array;
  private seen = new Map<string, { count: number; at: number }>();
  private heard = new Map<string, number>();
  private struckAt = new Map<string, number>();
  private toldAt = 0;
  private lostAt = 0;

  constructor(private lobby: () => Room | undefined, private over: (winnerRow?: number) => void) {}

  // --- What the game asks ---

  get leader(): boolean { return !!this.lobby()?.hosting; }
  get code(): string { return this.lobby()?.code ?? ''; }
  /** Before a race: the people in the room, wherever they are just now. */
  get players(): Driver[] {
    if (this.meeting) return this.drivers;
    return (this.lobby()?.who ?? []).slice(0, SEATS).map(({ name, peer }, i) => ({ id: `row${i}`, peer, name, paint: i, ready: true }));
  }
  get host(): string { return this.meeting ? this.drivers.find((p) => p.peer === '' && !p.away)?.id ?? '' : 'row0'; }
  get me(): Driver | undefined { return this.meeting ? this.drivers.find((p) => p.id === this.id) : this.players[this.lobby()?.me ?? 0]; }
  get here(): Driver[] { return this.players.filter((p) => !p.away); }
  get friends(): boolean { return (this.lobby()?.who.length ?? 1) > 1; }
  get canStart(): boolean { return this.leader && (!this.round || this.done) && this.friends; }
  now(): number { return Date.now() + this.offset; }
  get startAt(): number | null { return this.goAt === null ? null : this.goAt - this.offset; }
  get recovering(): boolean { return !!this.lostAt; }
  get done(): boolean { return !!this.round && this.goAt !== null && this.drivers.every((p) => p.time || p.retired || (p.away && Date.now() - (p.left ?? 0) > AWAY)); }
  /** Whom the start waits for. */
  get awaited(): string[] {
    if (!this.round || this.goAt !== null) return [];
    const late = this.drivers.filter((p) => !p.away && !p.warm && p.id !== this.id).map((p) => p.name);
    const who = this.lobby()?.who ?? [];
    return [...late, ...who.filter(({ peer }) => this.coming.has(peer)).map((p) => p.name)];
  }

  // --- What the shell of the plaza asks ---

  readonly game = GAME;
  get number(): number { return this.meeting; }
  seatOf(row: number): number | undefined {
    // The host stands first. In a guest's list they have an address, in the race they are ''.
    const peer = row ? this.lobby()?.who[row]?.peer : '';
    const found = row === this.lobby()?.me ? this.id : this.drivers.find((p) => p.peer === peer && !p.away)?.id;
    return found ? Number(found) : undefined;
  }
  /** The person from the plaza who drives as `id`, or I myself. */
  lookOf(id?: string): number {
    const lobby = this.lobby(), row = id === undefined ? lobby?.me ?? 0 : lobby?.who.findIndex((_, i) => String(this.seatOf(i)) === id) ?? -1;
    return lobby?.who[row]?.look ?? 0;
  }
  seated(peer: string): boolean { return peer ? this.drivers.some((p) => p.peer === peer && !p.away) : !!this.meeting && !!this.id; }
  save(_whole?: boolean): Kept | undefined {
    if (!this.meeting || !this.leader) return undefined;
    return { game: GAME, round: this.meeting, host: Number(this.id), owners: [...this.owners].map(([id, key]) => [Number(id), key]), declined: [], started: true, world: this.world };
  }
  private get world(): World { return { players: this.drivers, heat: this.round, go: this.goAt, contact: this.contact }; }

  // --- The page of the game ---

  attach(hooks: Hooks): void {
    this.hooks = hooks;
    this.warm = false;
    // The others may have me on their list in a plain car: the page is there only now.
    const look = cleanLook(hooks.look);
    if (this.meeting && look && this.me) {
      if (this.leader) { this.me.look = look; this.roster(); } else this.send('', { t: 'look', look });
    }
    if (this.meeting && this.round) this.enter();
    this.change();
  }
  detach(): void { this.hooks = undefined; }
  private change(): void { this.hooks?.change(this); }
  private send(peer: string, packet: object): void { this.lobby()?.gate(peer, { ...packet, game: GAME, round: this.meeting }); }
  private all(packet: object): void { for (const p of this.drivers) if (p.peer && !p.away) this.send(p.peer, packet); }
  private roster(): void {
    this.all({ t: 'roster', ...this.world });
    this.change();
  }

  // --- The host: who comes, and the start ---

  /** The next race, for everybody in the room. */
  start(): void {
    const lobby = this.lobby();
    if (!lobby || !this.canStart) return;
    if (!this.meeting) {
      this.meeting = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
      this.id = '0';
      this.offset = 0;
      this.owners = new Map([['0', lobby.playerKey('') ?? '']]);
      this.drivers = [{ id: '0', peer: '', name: lobby.who[0].name, paint: 0, ready: true, look: cleanLook(this.hooks?.look) }];
    }
    this.declined.clear();
    this.drivers = this.drivers.filter((p) => !p.away);
    const grid = shuffled(this.drivers.map((p) => p.id));
    for (const p of this.drivers) {
      delete p.warm; delete p.time; delete p.retired; delete p.flag;
      p.grid = this.contact ? grid.indexOf(p.id) : 0;
    }
    this.begin(crypto.randomUUID(), null);
    this.members();
    this.roster();
    lobby.tend();
  }
  /** Back to the board: this race is off. */
  stop(): void {
    if (!this.leader || !this.round) return;
    this.begin(null, null);
    this.roster();
  }
  setContact(on: boolean): void {
    if (!this.leader || (this.round && !this.done)) return;
    this.contact = on;
    if (this.meeting) this.roster(); else this.change();
  }
  /** Everybody walks back to the plaza. */
  end(): void {
    if (!this.meeting) return;
    if (this.leader) for (const { peer } of this.lobby()!.who.slice(1)) this.send(peer, { t: 'end' });
    else this.send('', { t: 'decline' });
    this.close();
  }
  private close(): void {
    const best = this.done ? this.drivers.filter((p) => p.time && !p.flag).sort((a, b) => a.time! - b.time!)[0] : undefined;
    const row = best && this.lobby()?.who.findIndex((_, i) => String(this.seatOf(i)) === best.id);
    this.meeting = 0;
    this.round = null;
    this.goAt = null;
    this.drivers = [];
    this.over(row !== undefined && row >= 0 ? row : undefined);
  }

  /** The people of the room have changed. */
  members(): void {
    const lobby = this.lobby();
    if (!lobby?.hosting || !this.meeting) return this.change();
    const present = new Set(lobby.who.map((p) => p.peer));
    let changed = false;
    for (const p of this.drivers) if (p.id !== this.id && !p.away && !present.has(p.peer)) changed = this.leave(p) || changed;
    for (const peer of [...this.coming.keys()]) if (!present.has(peer)) this.coming.delete(peer);
    for (const peer of [...this.declined]) if (!present.has(peer)) this.declined.delete(peer);
    for (const { peer } of lobby.who.slice(1)) {
      if (this.declined.has(peer) || this.coming.has(peer) || this.drivers.some((p) => p.peer === peer && !p.away)) continue;
      const key = lobby.playerKey(peer);
      if (!key) continue;
      const taken = new Set([...this.coming.values()].map((c) => c.seat));
      const old = [...this.owners].find(([id, owner]) => owner === key && !taken.has(id))?.[0];
      const ids = Array.from({ length: SEATS }, (_, i) => String(i)).filter((id) => !taken.has(id));
      // Nobody's seat first. One whose driver has gone is given away only when there is no other.
      const id = old ?? ids.find((i) => !this.drivers.some((p) => p.id === i)) ?? ids.find((i) => this.drivers.find((p) => p.id === i)?.away);
      if (id === undefined) continue;
      this.coming.set(peer, { seat: id, until: Date.now() + PATIENCE });
      this.send(peer, { t: 'come', seat: Number(id) });
    }
    if (changed) { this.roster(); this.launch(); } else this.change();
  }
  private leave(p: Driver): boolean {
    p.away = true;
    p.left = Date.now();
    p.peer = `gone${p.id}`;
    this.seen.delete(p.id);
    return true;
  }
  private admit(peer: string, look: unknown): void {
    const lobby = this.lobby()!, asked = this.coming.get(peer), friend = lobby.who.find((p) => p.peer === peer), key = lobby.playerKey(peer);
    if (!asked || !friend || !key) {
      if (this.drivers.some((p) => p.peer === peer)) this.send(peer, { t: 'roster', ...this.world });
      return;
    }
    this.coming.delete(peer);
    let own = this.drivers.find((p) => p.id === asked.seat);
    if (own && this.owners.get(own.id) !== key) { this.drivers.splice(this.drivers.indexOf(own), 1); own = undefined; }
    if (own) {
      own.away = false;
      delete own.left;
      delete own.warm;
    } else {
      const paint = Array.from({ length: PAINTS }, (_, i) => i).find((i) => !this.drivers.some((p) => p.paint === i))!;
      const places = this.drivers.map((p) => p.grid ?? 0);
      own = { id: asked.seat, peer, name: friend.name, paint, ready: true, grid: this.contact ? Array.from({ length: SEATS }, (_, i) => i).find((i) => !places.includes(i)) ?? 0 : 0 };
      this.drivers.push(own);
    }
    own.peer = peer;
    own.name = friend.name;
    own.look = cleanLook(look);
    this.owners.set(own.id, key);
    this.roster();
  }

  // --- One race ---

  private begin(round: string | null, go: number | null): void {
    this.round = round;
    this.goAt = go;
    this.warm = this.spectator = false;
    this.warmAt = 0;
    this.result = this.lastPose = undefined;
    this.lastSend = -Infinity;
    this.seen.clear();
    this.hooks?.checks?.reset(go);
    if (!this.hooks) return;
    if (round) this.enter(); else this.hooks.lobby();
  }
  private enter(): void {
    const mine = this.me;
    if (mine?.time || mine?.retired || (this.startAt !== null && this.startAt < Date.now() - LATE)) {
      this.spectator = true;
      this.retire();
      return this.hooks!.watch();
    }
    this.spectator = false;
    if (this.goAt !== null) this.hooks!.checks?.start?.(this.goAt, this.now());
    this.hooks!.start();
  }
  /** Asked in every picture before the start. The first time means: here everything is ready. */
  countdown(): number {
    if (!this.warm) {
      this.warm = true;
      this.warmAt = Date.now();
      if (this.leader) this.set(this.me); else this.send('', { t: 'warm', heat: this.round });
    }
    return this.startAt === null ? 3 : Math.min(3, (this.startAt - Date.now()) / 1000);
  }
  /** One more is ready, and everybody sees whom the start still waits for. */
  private set(p?: Driver): void {
    if (p) p.warm = true;
    this.all({ t: 'warm', heat: this.round, ids: this.drivers.filter((d) => d.warm).map((d) => d.id) });
    this.launch();
    this.change();
  }
  private launch(): void {
    if (!this.leader || !this.round || this.goAt !== null || !this.warm) return;
    const waited = Date.now() - this.warmAt > WAIT;
    if (!waited && (this.coming.size || !this.here.every((p) => p.warm))) return;
    this.goAt = this.now() + 3400;
    this.hooks?.checks?.reset(this.goAt);
    this.all({ t: 'go', heat: this.round, at: this.goAt });
    this.change();
  }
  finish(time: number): void { this.settle({ t: 'finish', heat: this.round!, time }); }
  retire(): void { if (this.round && !this.me?.time && !this.me?.retired) this.settle({ t: 'retire', heat: this.round }); }
  private settle(result: Result): void {
    if (!this.round) return;
    this.result = result;
    if (this.leader && this.me) this.note(this.me, result); else this.send('', result);
  }
  private note(p: Driver, m: Partial<Result>): void {
    if (p.time) return;
    if (m.t === 'retire') {
      if (p.retired) return;
      p.retired = true;
    } else {
      if (!fair(m.time) || m.time <= 0 || m.time > 86400) return;
      p.time = m.time;
      delete p.retired;
      const flag = this.hooks?.checks?.judge(p.id, m.time, this.now());
      if (flag) p.flag = flag;
    }
    this.roster();
  }

  // --- Small words between the drivers ---

  react(r: number, from = this.me): void {
    if (!Number.isInteger(r) || r < 0 || r >= REACTIONS || !from) return;
    if (!this.leader) return this.send('', { t: 'react', r });
    if (performance.now() - (this.heard.get(from.id) ?? -Infinity) < 900) return;
    this.heard.set(from.id, performance.now());
    this.all({ t: 'react', id: from.id, r });
    this.hooks?.react(from.id, r);
  }
  /** I hit somebody. Their browser gives them the push back if it has not seen it by itself. */
  sendHit(to: string, dvx: number, dvy: number): void {
    if (!this.round || !this.contact || !this.me) return;
    const m = { t: 'hit', heat: this.round, to, dvx, dvy, at: this.now() };
    if (this.leader) this.hit(this.me, m); else this.send('', m);
  }
  private hit(from: Driver, m: Record<string, unknown>): void {
    if (from.time || from.retired || from.away || m.heat !== this.round || !this.contact || m.to === from.id) return;
    if (!fair(m.dvx) || !fair(m.dvy) || !fair(m.at) || Math.hypot(m.dvx, m.dvy) > 16) return;
    if (performance.now() - (this.struckAt.get(from.id) ?? -Infinity) < 60) return;
    this.struckAt.set(from.id, performance.now());
    const out = { t: 'hit', from: from.id, to: m.to, dvx: m.dvx, dvy: m.dvy, at: m.at };
    if (m.to === this.id) return this.struck(out);
    const other = this.drivers.find((p) => p.id === m.to && !p.away);
    if (other) this.send(other.peer, out);
  }
  private struck(m: { from?: unknown; dvx?: unknown; dvy?: unknown; at?: unknown }): void {
    if (!seat(m.from) || !fair(m.dvx) || !fair(m.dvy) || !fair(m.at) || Math.hypot(m.dvx, m.dvy) > 16) return;
    // An old one would be a kick out of nowhere.
    if (Math.abs(this.now() - m.at) < 500) this.hooks?.hit(m.from, m.dvx, m.dvy);
  }

  // --- Cars ---

  frame(t: number, p: Own): void {
    const me = this.me;
    if (!this.round || !me || t - this.lastSend < 50) return;
    this.lastSend = t;
    if (this.leader) this.hooks?.checks?.observe(me.id, p.s, this.now());
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), speed = p.speed ?? 0, lateral = p.lateral ?? 0, ahead = p.ahead ?? 0;
    // Where it is now, not where the last step of the physics left it.
    const vx = speed * c - lateral * s, vy = speed * s + lateral * c;
    const bytes = writePose(this.tag, me.paint, [++this.sequence & 65535, p.x + ahead * vx, p.y + ahead * vy, p.z, p.yaw + ahead * (p.yawRate ?? 0), p.pitch, p.groundRoll, p.s, vx, vy, p.yawRate ?? 0, this.flags, Math.round(this.now()) & 65535]);
    // A car that stands still says so once a second.
    const old = this.lastPose;
    if (old && t - this.toldAt < 1000 && bytes.every((b, i) => i === 6 || i === 7 || i > 27 || b === old[i])) return;
    this.toldAt = t;
    this.lastPose = bytes;
    this.lobby()?.cast(bytes);
  }
  private get tag(): number { return this.round ? parseInt(this.round.slice(0, 8), 16) : 0; }
  motion(peer: string, bytes: Uint8Array): void {
    if (!this.round || !isPose(bytes)) return;
    const { tag, slot, pose } = readPose(bytes);
    const p = this.drivers.find((d) => d.peer === peer && !d.away);
    if (tag !== this.tag || !p || p.id === this.id || p.paint !== slot || pose[7] >= 12000) return;
    const last = this.seen.get(p.id), step = last ? (pose[0] - last.count) & 65535 : 1;
    // Late and doubled ones are left out. After five seconds of silence they may have begun to count anew.
    if (last && (!step || (step >= 32768 && performance.now() - last.at < 5000))) return;
    this.seen.set(p.id, { count: pose[0], at: performance.now() });
    this.hooks?.pose(p.id, pose, this.now());
    if (this.leader) this.hooks?.checks?.observe(p.id, pose[7], this.now());
  }

  // --- Messages ---

  receive(peer: string, data: unknown): void {
    const m = data as Record<string, unknown> & { t?: string; round?: number };
    if (!m || typeof m !== 'object') return;
    if (this.leader) {
      if (!this.meeting || m.round !== this.meeting) return;
      if (m.t === 'here') return this.admit(peer, m.look);
      if (m.t === 'ping' && fair(m.sent)) return this.send(peer, { t: 'pong', sent: m.sent, now: this.now() });
      if (m.t === 'decline') {
        this.declined.add(peer);
        this.coming.delete(peer);
        const p = this.drivers.find((d) => d.peer === peer && !d.away);
        if (p) { this.leave(p); this.roster(); }
        return this.launch();
      }
      const p = this.drivers.find((d) => d.peer === peer && !d.away);
      if (!p) return;
      if (m.t === 'react') return this.react(m.r as number, p);
      if (m.t === 'look') { p.look = cleanLook(m.look); return this.roster(); }
      if (m.heat !== this.round || !this.round) return;
      if (m.t === 'warm') this.set(p);
      if (m.t === 'finish' || m.t === 'retire') this.note(p, m as Partial<Result>);
      if (m.t === 'hit') this.hit(p, m);
      return;
    }
    if (m.t === 'come' && Number.isInteger(m.seat) && seat(String(m.seat))) {
      if (this.meeting !== m.round) { this.drivers = []; this.round = null; this.goAt = null; this.result = undefined; }
      this.meeting = m.round!;
      this.id = String(m.seat);
      this.rtt = Infinity;
      this.send('', { t: 'here', look: this.hooks?.look });
      return this.ping();
    }
    if (!this.meeting || m.round !== this.meeting) return;
    if (m.t === 'end') return this.close();
    if (m.t === 'pong' && fair(m.sent) && fair(m.now)) {
      // The quickest answer knows the time best.
      const rtt = Date.now() - m.sent;
      if (rtt >= 0 && rtt <= this.rtt) { this.rtt = rtt; this.offset = m.now - (Date.now() + m.sent) / 2; }
    }
    if (m.t === 'roster') {
      const next = { players: m.players, heat: m.heat, go: m.go, contact: m.contact === true } as Partial<World>;
      if (!world(next) || !next.players.some((p) => p.id === this.id)) return;
      this.lostAt = 0;
      this.drivers = next.players;
      this.contact = next.contact;
      if (next.heat !== this.round) this.begin(next.heat, next.go);
      else {
        this.goAt = next.go;
        const me = this.me!;
        if (this.warm && !me.warm && this.goAt === null) this.send('', { t: 'warm', heat: this.round });
        // The host before this one may have gone with my result.
        if (this.round && this.result && !me.time && !me.retired) this.send('', this.result);
      }
      this.change();
    }
    if (m.t === 'go' && m.heat === this.round && fair(m.at)) { this.goAt = m.at; this.hooks?.checks?.start?.(m.at, this.now()); this.change(); }
    if (m.t === 'warm' && m.heat === this.round && Array.isArray(m.ids)) { for (const p of this.drivers) if (m.ids.includes(p.id)) p.warm = true; this.change(); }
    if (m.t === 'react' && seat(m.id)) this.hooks?.react(m.id, m.r as number);
    if (m.t === 'hit' && m.to === this.id) this.struck(m as Parameters<RaceRoom["struck"]>[0]);
  }
  private ping(): void { this.send('', { t: 'ping', sent: Date.now() }); }

  private ticks = 0;
  /** Sixty times a second, also when nothing is drawn. */
  tick(): void {
    if (!this.meeting) return;
    const lost = !this.leader && !this.drivers.some((p) => p.peer === '' && !p.away);
    if (++this.ticks % 60) return;
    if (!this.leader) {
      if (lost && this.drivers.length) this.lostAt ||= Date.now();
      if (this.ticks % 180 === 0) this.ping();
      return;
    }
    for (const [peer, { seat: at, until }] of this.coming) {
      if (Date.now() > until) {
        this.coming.delete(peer);
        this.declined.add(peer);
        this.send(peer, { t: 'end' });
      } else this.send(peer, { t: 'come', seat: Number(at) });
    }
    // A host who says nothing for six seconds is taken for gone.
    this.all({ t: 'beat' });
    this.launch();
    if (this.round) this.change();
  }

  // --- The host has gone, and it is my turn ---

  goOn(kept: Partial<Kept>, alone = false): void {
    const lobby = this.lobby();
    const now = world(kept.world) ? structuredClone(kept.world) : this.drivers.length ? this.world : undefined;
    const own = lobby?.playerKey('');
    const mine = kept.owners?.find(([, key]) => key && key === own)?.[0];
    const id = mine !== undefined ? String(mine) : this.id;
    if (!now || !now.players.some((p) => p.id === id)) throw new Error('nothing to go on with');
    const same = this.round === now.heat && !!this.meeting;
    this.meeting = kept.round ?? this.meeting;
    this.id = id;
    if (kept.owners) this.owners = new Map(kept.owners.map(([at, key]) => [String(at), key]));
    else this.owners = new Map([[id, own ?? '']]);
    this.drivers = now.players;
    this.contact = now.contact;
    this.coming.clear();
    this.declined.clear();
    this.lostAt = 0;
    for (const p of this.drivers) if (p.id !== id && !p.away) this.leave(p);
    const me = this.me!;
    me.away = false;
    me.peer = '';
    if (!same) this.begin(now.heat, now.go);
    else {
      this.goAt = now.go;
      if (this.warm) me.warm = true;
      if (this.goAt !== null) this.hooks?.checks?.start?.(this.goAt, this.now());
      if (this.result && !me.time && !me.retired) this.note(me, this.result);
    }
    if (!alone) this.members();
    lobby?.tend();
    this.launch();
    this.change();
  }
}
