import { accrue } from '../../net/credit';
import { cleanLook, plain } from '../../safe';
/** A running game as one browser sees it. The host runs the rules, guests follow. */
import { idleInput, type Body, type Input, type PartyWorld, type Rules, type Sim } from './types';

export type Keys = [seq: number, mx: number, mz: number, yaw: number, pitch: number, bits: number];
type Fast = [id: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, yaw: number, pitch: number];
/** Everything that rarely changes goes along only when it did. */
export interface Snap { t: 'snap'; c: number; f: Fast[]; a: number; w?: string;
  /** Only the parts of the world that changed, null for what is gone. */
  d?: string; e?: unknown[]; final?: boolean; countdown?: number }

/** All but the clock and where people are, which every snapshot has anyway. Only of the people: other things in the world have an x too. */
const still = ({ x: _x, y: _y, z: _z, vx: _vx, vy: _vy, vz: _vz, yaw: _yaw, pitch: _pitch, ...rest }: PartyWorld['players'][number]) => rest;
const slow = (w: PartyWorld): Map<string, string> => new Map(Object.entries({ ...w, clock: undefined, players: w.players.map(still) })
  .flatMap(([k, v]) => (v === undefined ? [] : [[k, JSON.stringify(v)]])));
const join = (parts: Iterable<[string, string]>) => `{${[...parts].map(([k, v]) => `${JSON.stringify(k)}:${v}`).join()}}`;
const r = (n: number) => Math.round(n * 1000) / 1000;
const pack = (seq: number, i: Input): Keys => [seq, r(i.mx), r(i.mz), r(i.yaw), r(i.pitch), Number(i.jump) + Number(i.sprint) * 2];
function unpack(k: unknown): { seq: number; input: Input } | undefined {
  if (!Array.isArray(k) || k.length !== 6) return;
  if (!k.every(Number.isFinite)) return;
  const [seq, mx, mz, yaw, pitch, bits] = k;
  if (!Number.isInteger(bits) || bits < 0 || bits > 3) return;
  if (!Number.isSafeInteger(seq) || Math.abs(yaw) > 1e6 || Math.abs(pitch) > 1.6) return;
  const over = Math.max(1, Math.hypot(mx, mz));
  return { seq, input: { mx: mx / over, mz: mz / over, yaw, pitch, jump: !!(bits & 1), sprint: !!(bits & 2) } };
}
const bodyOf = ({ x, y, z, vx, vy, vz, yaw, pitch }: Body): Body => ({ x, y, z, vx, vy, vz, yaw, pitch });
export const turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
function blend(a: Body, b: Body, t: number): Body {
  if (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 3) return bodyOf(b);
  const mid = (p: number, q: number) => p + (q - p) * t;
  return { ...bodyOf(b), x: mid(a.x, b.x), y: mid(a.y, b.y), z: mid(a.z, b.z), yaw: turn(a.yaw, b.yaw, t), pitch: mid(a.pitch, b.pitch) };
}

export interface Session<W extends PartyWorld, A, E> {
  readonly finished: boolean;
  /** Ticks until play begins. Zero outside a countdown. */
  readonly countdown: number;
  me: number;
  world: W;
  /** Time of the last authoritative snapshot on a guest. */
  readonly snapshotClock?: number;
  /** Where everybody is drawn, after frame(). */
  poses: Body[];
  tick(input: Input): void;
  act(a: A): void;
  frame(alpha: number): void;
  take(): E[];
}

export class HostSession<W extends PartyWorld, A, E> implements Session<W, A, E> {
  poses: Body[] = [];
  readonly game: Sim<W, A, E>;
  private before: Body[] = [];
  private remotes = new Map<string, { id: number; queue: { seq: number; input: Input }[]; last: number; credit: number; paid: number; fresh: boolean; told?: Map<string, string> }>();
  private mine: E[] = [];
  private out: E[] = [];
  private ticks = 0;
  finished = false;
  countdown = 0;
  private told = new Map<string, string>();

  constructor(private rules: Rules<W, A, E>, public me: number, private send: (peer: string, snap: Snap) => void, game?: Sim<W, A, E>) {
    this.game = game ?? rules.create();
  }
  get world(): W { return this.game.world; }

  add(peer: string, id: number): void {
    this.remotes.set(peer, { id, queue: [], last: 0, credit: 0, paid: performance.now(), fresh: true });
    // The guest may have finished downloading after a short round ended.
    if (this.finished) this.broadcast();
  }
  refresh(peer: string): void {
    const remote = this.remotes.get(peer);
    if (remote) remote.fresh = true;
  }
  drop(peer: string): void {
    const remote = this.remotes.get(peer);
    if (remote) this.game.leave(remote.id);
    this.remotes.delete(peer);
  }
  idOf(peer: string): number | undefined { return this.remotes.get(peer)?.id; }

  receive(peer: string, keys: unknown): void {
    const remote = this.remotes.get(peer);
    if (!remote || this.countdown || !Array.isArray(keys)) return;
    for (const raw of keys.slice(0, 12)) {
      const got = unpack(raw);
      if (got && got.seq > (remote.queue.at(-1)?.seq ?? remote.last) && remote.queue.length < 40) remote.queue.push(got);
    }
  }
  actFrom(peer: string, a: A): void {
    const remote = this.remotes.get(peer);
    if (remote && a && typeof a === 'object' && !Array.isArray(a) && !this.finished && !this.countdown && this.rules.valid?.(a)) this.game.act(remote.id, a);
  }
  act(a: A): void { if (!this.finished && !this.countdown) this.game.act(this.me, a); }

  tick(input: Input): void {
    if (this.finished) return;
    if (this.countdown > 0) {
      this.countdown--;
      if (++this.ticks % 3 === 0 || !this.countdown) this.broadcast();
      return;
    }
    const { game } = this;
    this.before = game.world.players.map(bodyOf);
    game.drive(this.me, input);
    for (const remote of this.remotes.values()) {
      // One a tick. Two when a slow connection delivers a clump. None: friction still works on a body that was thrown.
      accrue(remote, 1000 / 60, 6);
      const n = remote.queue.length > 5 ? 2 : 1;
      if (!remote.queue.length) {
        const p = game.world.players[remote.id];
        if (game.world.clock < (p.down ?? 0)) {
          game.drive(remote.id, idleInput(p.yaw));
          remote.credit = Math.max(0, remote.credit - 1);
        }
      }
      for (let i = 0; i < n && remote.credit >= 1; i++) {
        const next = remote.queue.shift();
        if (!next) break;
        remote.credit--;
        remote.last = next.seq;
        game.drive(remote.id, next.input);
      }
    }
    game.step();
    this.mine.push(...game.events);
    this.out.push(...game.events);
    game.events = [];
    if (this.rules.over(this.world)) this.finish();
    else if (++this.ticks % 3 === 0) this.broadcast();
  }

  /** An action or a departure can end a round between ticks. Freeze everyone on that exact snapshot. */
  finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.broadcast();
  }

  private broadcast(): void {
    if (this.remotes.size) {
      const w = this.world;
      const packBodies = (shown: W) => shown.players.map((p): Fast => [p.id, r(p.x), r(p.y), r(p.z), r(p.vx), r(p.vy), r(p.vz), r(p.yaw), r(p.pitch)]);
      // Public games keep one packing pass for the whole room, as before.
      const publicNow = this.rules.visible ? undefined : slow(w);
      const publicFast = publicNow && packBodies(w);
      const changed = (now: Map<string, string>, told: Map<string, string>) => {
        const news = [...now].filter(([k, v]) => told.get(k) !== v);
        for (const k of told.keys()) if (!now.has(k)) news.push([k, 'null']);
        return news;
      };
      const publicNews = publicNow && changed(publicNow, this.told);
      for (const [peer, remote] of this.remotes) {
        // Project before packing either channel. Never let a hidden body escape
        // through movement snapshots or a cache shared with another recipient.
        const shown = publicNow ? w : Object.fromEntries(Object.entries(w).map(([key, value]) => {
          const visible = this.rules.visible!(w, key, remote.id);
          return [key, visible === undefined ? value : visible];
        })) as W;
        const now = publicNow ?? slow(shown);
        const f = publicFast ?? packBodies(shown);
        const news = publicNews ?? changed(now, remote.told ?? new Map());
        const fields = remote.fresh || this.finished ? [...now] : news;
        const data = fields.length ? join(fields) : undefined;
        this.send(peer, { t: 'snap', c: r(w.clock), f, a: remote.last, ...(this.countdown && { countdown: this.countdown }), ...(this.finished && { final: true }), ...(remote.fresh || this.finished ? { w: data } : data && { d: data }), ...(this.out.length && { e: this.out }) });
        remote.fresh = false;
        if (!publicNow) remote.told = now;
      }
      if (publicNow) this.told = publicNow;
    }
    this.out = [];
  }

  frame(alpha: number): void {
    this.poses = this.world.players.map((p, i) => (!this.finished && this.before[i] ? blend(this.before[i], p, alpha) : bodyOf(p)));
  }
  take(): E[] { return this.mine.splice(0); }
}

/** Others are drawn this many ms late, so there is always a next position to move to. */
const LATE = 110;

function fields(json: string): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(json);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* Wait for a snapshot we can read. */ }
}

export class GuestSession<W extends PartyWorld, A, E> implements Session<W, A, E> {
  world!: W;
  poses: Body[] = [];
  private self!: Body;
  private before!: Body;
  private pending: { seq: number; input: Input }[] = [];
  private unsent: Keys[] = [];
  private seq = 0;
  private snaps: { at: number; f: Fast[] }[] = [];
  private events: E[] = [];
  private offset = 0;
  private sat = -1;
  private heard = 0;
  get snapshotClock(): number { return this.heard; }
  finished = false;
  countdown = 0;

  constructor(private rules: Rules<W, A, E>, public me: number, first: Snap, private send: (m: { t: 'keys'; keys: Keys[] } | { t: 'act'; a: A }) => void) {
    this.receive(first);
  }

  receive(s: Snap, me = this.me): boolean {
    if (this.finished || !Number.isFinite(s.c) || s.c < 0 || !Number.isSafeInteger(s.a) || s.a < 0
      || (s.final !== undefined && typeof s.final !== 'boolean') || (s.e !== undefined && !Array.isArray(s.e))
      || (s.w !== undefined && typeof s.w !== 'string') || (s.d !== undefined && typeof s.d !== 'string')
      || (s.w !== undefined && s.d !== undefined) || !Array.isArray(s.f)) return false;
    const changed = s.w ?? s.d;
    const patch = changed === undefined ? undefined : fields(changed);
    if ((changed !== undefined && !patch) || (!this.world && s.w === undefined)) return false;
    const world = (s.w !== undefined ? patch : patch ? { ...this.world, ...patch } : this.world) as W;
    const { players } = world;
    if (!Array.isArray(players) || players.length !== s.f.length || !Number.isInteger(me) || me < 0 || me >= players.length) return false;
    for (const [id, f] of s.f.entries()) {
      const p = players[id];
      if (!p || p.id !== id || typeof p.here !== 'boolean'
        || !Array.isArray(f) || f.length !== 9 || f[0] !== id || !Array.from(f).every(Number.isFinite)) return false;
    }

    const now = performance.now();
    this.finished = s.final === true;
    this.me = me;
    const clock = s.c, wasCounting = this.countdown > 0;
    this.countdown = Number.isFinite(s.countdown) ? Math.max(0, Math.min(180, Math.floor(s.countdown!))) : 0;
    if (s.w !== undefined && this.world) {
      // Somebody else runs it now, or the line was cut. They have none of the keys from before and never will.
      this.pending = [];
      this.snaps = [];
      this.offset = 0;
    }
    // Names and looks as the room has them, whatever the host wrote there.
    if (patch?.players) for (const p of players as (PartyWorld['players'][number] & { name?: unknown; look?: unknown })[]) {
      if (p.name !== undefined) p.name = plain(p.name, 14) || 'Tourist';
      if (p.look !== undefined) p.look = cleanLook(p.look);
    }
    if (patch) for (const k in world) if (world[k] === null) delete world[k];
    this.world = world;
    const ahead = clock - now / 1000;
    this.offset = !this.offset || (wasCounting && !this.countdown) || Math.abs(ahead - this.offset) > 0.5 ? ahead : this.offset + (ahead - this.offset) * 0.05;
    this.world.clock = this.heard = clock;
    for (const [id, x, y, z, vx, vy, vz, yaw, pitch] of s.f) Object.assign(players[id], { x, y, z, vx, vy, vz, yaw, pitch });
    this.snaps.push({ at: now, f: s.f });
    if (this.snaps.length > 30) this.snaps.shift();
    if (s.e) this.events.push(...(s.e as E[]));

    const p = players[me];
    // The host's word for where I was, then the keys it had not seen yet.
    const was = this.self;
    this.self = { ...p };
    this.pending = this.pending.filter((k) => k.seq > s.a);
    for (const k of this.pending) this.walk(p, k.input);
    if (was) {
      const far = Math.hypot(this.self.x - was.x, this.self.z - was.z);
      if (far < 0.3) for (const k of ['x', 'y', 'z'] as const) this.self[k] = was[k] + (this.self[k] - was[k]) * 0.3;
    }
    this.before ??= bodyOf(this.self);
    return true;
  }

  /** All I was ever told, as it last was: to go on from when the host is gone. */
  get last(): W { return { ...structuredClone(this.world), clock: this.heard }; }

  private walk(p: W['players'][number], input: Input): void {
    if ((p.at ?? -1) < 0) this.rules.predict(this.self, p, input, this.world.clock, this.world);
  }

  tick(input: Input): void {
    const p = this.world.players[this.me];
    if (!p || this.countdown || this.finished) return;
    this.before = bodyOf(this.self);
    if (this.sat !== (p.at ?? -1)) {
      this.sat = p.at ?? -1;
      this.pending = [];
    }
    this.walk(p, input);
    this.pending.push({ seq: ++this.seq, input });
    if (this.pending.length > 120) this.pending.shift();
    this.unsent.push(pack(this.seq, input));
    if (this.unsent.length >= 2) this.send({ t: 'keys', keys: this.unsent.splice(0) });
  }
  act(a: A): void { if (!this.countdown && !this.finished) this.send({ t: 'act', a }); }

  frame(alpha: number): void {
    if (this.finished) { this.poses = this.world.players.map(bodyOf); return; }
    const now = performance.now();
    // A lost host cannot advance the night while its replacement is being elected.
    this.world.clock = this.countdown ? this.heard : Math.min(now, this.snaps.at(-1)!.at + 250) / 1000 + this.offset;
    const when = now - LATE;
    let n = this.snaps.findIndex((s) => s.at >= when);
    if (n < 0) n = this.snaps.length - 1;
    const b = this.snaps[n], a = this.snaps[Math.max(0, n - 1)];
    const t = b.at > a.at ? Math.max(0, Math.min(1, (when - a.at) / (b.at - a.at))) : 1;
    const body = ([, x, y, z, vx, vy, vz, yaw, pitch]: Fast): Body => ({ x, y, z, vx, vy, vz, yaw, pitch });
    this.poses = this.world.players.map((p, i) => {
      if (i === this.me) return (p.at ?? -1) >= 0 ? bodyOf(p) : blend(this.before, this.self, alpha);
      return b.f[i] ? blend(body(a.f[i] ?? b.f[i]), body(b.f[i]), t) : bodyOf(p);
    });
  }
  take(): E[] { return this.events.splice(0); }
}
