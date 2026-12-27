/** The page behind listen.mjs. */
import { BANK, render } from '../../src/audio/bank';
import { RATE, filter, loudness, peak, seeded, type Wave } from '../../src/audio/dsp';
import type { Pieces, Sound } from '../../src/games/broke-by-midnight/audio';
import { Game } from '../../src/games/broke-by-midnight/sim/game';
import { PLACES, SHARK, type Kind } from '../../src/games/broke-by-midnight/sim/room';
import { TICK } from '../../src/games/broke-by-midnight/sim/move';
import { due, type Act, type Event } from '../../src/games/broke-by-midnight/sim/world';

const place = (kind: Kind) => PLACES.findIndex((p) => p.kind === kind);
interface Scene { long: number; band?: boolean; fx?: boolean; talk?: boolean; only?: (e: Event) => boolean; play(g: Game, t: number, once: (at: number, does: () => void) => void): void }

/** Sits down at a table and does each thing at its time. */
const table = (kind: Kind, long: number, acts: [number, Act][] | ((g: Game, t: number) => Act | undefined), more: Partial<Scene> = {}): Scene => ({
  long, only: (e) => ('s' in e ? e.s === place(kind) : !('p' in e) ? e.k === 'burst' && kind === 'rocket' : e.p === 0), ...more,
  play(g, t, once) {
    once(0, () => {
      const p = g.world.players[0], s = place(kind), seat = PLACES[s].seats[0];
      if (kind === 'cups' || kind === 'sink') { p.out = 'alley'; p.cash = 0; } else p.cash = 4000;
      Object.assign(p, { x: seat.x, z: seat.z });
      g.act(0, { k: 'sit', s });
      if (p.at !== s) throw new Error(`No seat at ${kind}`);
    });
    if (Array.isArray(acts)) for (const [at, a] of acts) once(at, () => g.act(0, a));
    else { const a = acts(g, t); if (a) g.act(0, a); }
  },
});
/** One event, and whoever listens stands beside its table. */
const moment = (e: (g: Game) => Event, long = 3, more: Partial<Scene> = {}): Scene => ({ long, only: () => false, play(g, _t, once) { once(0.1, () => { const it = e(g), p = g.world.players[0]; if ('s' in it) Object.assign(p, { x: PLACES[it.s].x, z: PLACES[it.s].z + 1.5 }); (g as unknown as { said: Event[] }).said.push(it); }); }, ...more });
const liar = (g: Game, t: number): Act | undefined => {
  const r = g.world.tables[place('liars')].liars;
  if (t < 0.4) return;
  if (!r) return g.world.tables[place('liars')].phase === 'open' ? { k: 'bet', amt: 50, pick: 0 } : undefined;
  return r.hands[r.turn].p === 0 && r.turn >= 0 && g.world.clock - r.since > 0.9 ? r.bid > 12 ? { k: 'call' } : { k: 'raise', amt: r.bid + 1 } : undefined;
};

const SCENES: Record<string, Scene> = {
  band: { long: 40, band: true, fx: false, only: () => false, play() {} },
  'band-late': { long: 20, band: true, fx: false, only: () => false, play(g, _t, once) { once(0, () => { g.world.until = g.world.clock + 29; }); } },
  walk: { long: 6, only: () => false, play(g, t) { const p = g.world.players[0]; Object.assign(p, { x: -8 + t * 2.6, z: 10.2, vx: 2.6, vz: 0, yaw: Math.PI / 2 }); } },
  'walk-alley': { long: 4, only: () => false, play(g, t) { const p = g.world.players[0]; Object.assign(p, { x: 14, z: -8.2 - t * 1.3, vx: 0, vz: -2.6 }); } },
  shark: { long: 6, only: () => false, play(g, t) { const p = g.world.players[0]; Object.assign(p, { x: SHARK.x, z: -6 }); g.world.shark = { x: SHARK.x - 6 + t * 2, z: -7.4, yaw: 0, to: 0 }; } },
  slots: table('slots', 5, [[0.5, { k: 'bet', amt: 50, pick: 0 }]]),
  pusher: table('pusher', 12, [0.5, 3.6, 6.7, 9].map((at, i): [number, Act] => [at, { k: 'bet', amt: 5, pick: i % 3 }])),
  cups: table('cups', 13, (g, t) => { const c = g.world.tables[place('cups')]; return c.phase === 'open' && t > 0.4 && t < 1 ? { k: 'roll' } : c.phase === 'deal' ? { k: 'open', tile: 1 } : undefined; }),
  liars: table('liars', 24, liar),
  poker: table('poker', 26, (g, t) => { const k = g.world.tables[place('poker')].poker; return t < 0.4 ? undefined : !k?.in.length ? { k: 'again' } : k.turn >= 0 && k.hands[k.turn]?.p === 0 && Math.floor(t * 60) % 45 === 0 ? { k: 'call' } : undefined; }),
  blackjack: table('blackjack', 14, [[0.5, { k: 'bet', amt: 100, pick: 0 }], [5, { k: 'hit' }], [7, { k: 'stand' }]]),
  roulette: table('roulette', 18, [[0.5, { k: 'bets', bets: [[17, 50]] }]]),
  wheel: table('wheel', 14, [[0.5, { k: 'bet', amt: 100, pick: 0 }]]),
  horses: table('horses', 18, [[0.5, { k: 'bet', amt: 100, pick: 0 }]]),
  craps: table('craps', 8, [[0.5, { k: 'bet', amt: 100, pick: 0 }]]),
  hilo: table('hilo', 12, [[0.5, { k: 'bet', amt: 100, pick: 0 }]]),
  rocket: table('rocket', 12, [[0.5, { k: 'bet', amt: 100, pick: 0 }]]),
  plinko: table('plinko', 7, [[0.5, { k: 'bet', amt: 100, pick: 0 }], [1.1, { k: 'bet', amt: 100, pick: 0 }]]),
  mines: table('mines', 6, [[0.5, { k: 'bet', amt: 100, pick: 0 }], ...[1, 2, 3].map((i): [number, Act] => [i * 0.7 + 0.5, { k: 'open', tile: i }]), [3.5, { k: 'grab' }]]),
  sink: table('sink', 4, (_g, t) => (Math.floor(t * 60) % 11 === 0 ? { k: 'scrub' } : undefined)),
  won: moment(() => ({ k: 'net', p: 0, s: place('hilo'), stake: 50, pay: 100 })),
  jackpot: moment(() => ({ k: 'net', p: 0, s: place('slots'), stake: 50, pay: 2400 })),
  lost: moment(() => ({ k: 'net', p: 0, s: place('hilo'), stake: 50, pay: 0 })),
  shove: moment(() => ({ k: 'shove', p: 0, hit: 1 })),
  glove: moment(() => ({ k: 'shove', p: 0, hit: 1, glove: true })),
  bounce: moment(() => ({ k: 'bounce', p: 1, hit: 0 })),
  bomb: moment(() => ({ k: 'bomb', p: 0 })),
  buy: moment(() => ({ k: 'buy', p: 0, item: 'coffee' })),
  toast: moment(() => ({ k: 'toast', p: 0 })),
  tip: moment(() => ({ k: 'tip', p: 0, s: place('shark'), amt: 40 })),
  spill: moment(() => ({ k: 'spill', p: 0, amt: 40, x: 0, z: 10 })),
  pick: moment(() => ({ k: 'pick', p: 0, amt: 40, of: 1 })),
  spot: moment(() => ({ k: 'spot', s: place('hilo') })),
  golden: moment(() => ({ k: 'golden' })),
  nolimit: moment(() => ({ k: 'nolimit' })),
  prowl: moment(() => ({ k: 'prowl' })),
  'thrown-out': moment(() => ({ k: 'dragged', p: 0, amt: 40 }), 6),
  'other-thrown-out': moment(() => ({ k: 'dragged', p: 1, amt: 40 }), 6),
  bell: moment(() => ({ k: 'bell' }), 6),
  morning: moment(() => ({ k: 'morning' })),
  night: moment(() => ({ k: 'night' })),
  'win-evening': moment((g) => { g.world.phase = 'over'; g.world.receipt = [{ p: 0, look: 0, name: '', cash: 9, worth: 9 }, { p: 1, look: 1, name: '', cash: 1, worth: 1 }]; return { k: 'over' }; }, 5),
  'friend-wins': moment((g) => { g.world.phase = 'over'; g.world.receipt = [{ p: 1, look: 1, name: '', cash: 9, worth: 9 }, { p: 0, look: 0, name: '', cash: 1, worth: 1 }]; return { k: 'over' }; }, 5),
  'house-wins': moment((g) => { g.world.phase = 'over'; g.world.receipt = [{ p: 0, out: 'house', look: 0, name: '', cash: 0, worth: 0 }]; return { k: 'over' }; }, 5),
  'last-minute': { long: 36, band: true, only: (e) => e.k === 'nolimit' || e.k === 'prowl', play(g, _t, once) { once(0, () => { g.world.until = g.world.clock + 34; g.world.players[0].cash = 0; }); } },
  'last-spin': { long: 20, band: true, only: (e) => e.k === 'over', play(g, _t, once) { once(0.1, () => { Object.assign(g.world, { phase: 'final', until: g.world.clock + 14, final: { solo: false, bets: { 0: { amt: 50, pick: 0 } } } }); }); } },
  // One and a half seconds of a friend, then quiet: does it come back at once?
  talk: { long: 14, band: true, talk: true, only: () => false, play(g, t) { const p = g.world.players[0]; Object.assign(p, { x: -8 + (t % 6) * 2.6, z: 10.2, vx: 2.6, vz: 0 }); } },
};
export const names = () => Object.keys(SCENES);

const waves = new Map<string, Wave>();
function pieces(): Pieces {
  const buffers = new Map<string, AudioBuffer>(), turn = new Map<string, number>();
  return (name) => {
    const r = BANK[name];
    if (!r) throw new Error(`No sound called ${name}`);
    const take = turn.get(name) ?? 0, id = `${name}/${take}`;
    turn.set(name, (take + 1) % (r.takes ?? 1));
    let b = buffers.get(id);
    if (!b) {
      let wave = waves.get(id);
      if (!wave) waves.set(id, (wave = render(name, take, seeded(take * 101 + name.length * 13))));
      b = new AudioBuffer({ length: wave.length, sampleRate: RATE, numberOfChannels: 1 });
      b.copyToChannel(wave as Float32Array<ArrayBuffer>, 0);
      buffers.set(id, b);
    }
    return b;
  };
}

const luckOf = (seed: number) => { const s = seeded(seed); return () => s(); };
export async function record(name: string, keep = false) {
  const scene = SCENES[name], rate = RATE, hand = { now: 0 };
  const ctx = new OfflineAudioContext(2, scene.long * rate, rate);
  // The game reads the clock of a running context. This one is moved by hand and worked out at the end.
  Object.defineProperties(ctx, { currentTime: { get: () => hand.now }, state: { get: () => 'running' } });
  const real = [globalThis.AudioContext, Math.random] as const;
  Math.random = luckOf(441);
  let sound: Sound;
  try {
    Object.assign(globalThis, { AudioContext: function () { return ctx; } });
    sound = new (await import('../../src/games/broke-by-midnight/audio')).Sound(pieces());
    const g = new Game(undefined, luckOf(name.length * 7 + 3)) as Game & { said: Event[] };
    g.said = [];
    g.join('A', 0);
    g.join('B', 1);
    g.act(0, { k: 'start' });
    Object.assign(g.world, { day: 5, demo: true });
    g.world.players.forEach((p, i) => Object.assign(p, { x: i, z: 10, yaw: Math.PI, cash: due(g.world), welcomed: true }));
    g.events = [];
    sound.wake();
    sound.levels(scene.fx === false ? 0 : 1, scene.band ? 1 : 0);
    const done = new Set<number>(), late = scene.only;
    const heard: Record<string, number> = {};
    let played = 0;
    const play = sound.play.bind(sound);
    sound.play = (n, o) => { if (!o?.band) { played++; const k = n.replace('casino-', ''); heard[k] = (heard[k] ?? 0) + 1; } play(n, o); };
    for (let i = 0; i < scene.long / TICK; i++) {
      const t = (hand.now = i * TICK);
      scene.play(g, t, (at, does) => { if (t >= at && !done.has(at)) { done.add(at); does(); } });
      if (scene.talk) { if (i === 240) sound.dip(0.4); if (i === 480) sound.dip(1); }
      g.step();
      if (i % 2) continue;
      for (const e of [...g.said.splice(0), ...g.events.splice(0).filter(late ?? (() => true))]) sound.event(e, g.world, g.world.players, 0);
      sound.frame(g.world, g.world.players, 0);
    }
    const b = await ctx.startRendering(), left = b.getChannelData(0), right = b.getChannelData(1);
    const mono = left.map((v, i) => (v + right[i]) / 2), phone = filter(filter(mono, 'high', 300), 'high', 300);
    const loud = loudness(mono), small = loudness(phone);
    if (keep) {
      const both = new Float32Array(left.length * 2);
      for (let i = 0; i < left.length; i++) { both[2 * i] = left[i]; both[2 * i + 1] = right[i]; }
      await fetch('/tape', { method: 'POST', body: both.buffer });
    }
    const rms = (x: Wave, from: number, to: number) => { let n = 0; for (let i = from * rate; i < to * rate; i++) n += x[i] ** 2; return (10 * Math.log10(n / ((to - from) * rate) + 1e-12)).toFixed(1); };
    return {
      rate, most: loud.toFixed(1), whole: rms(mono, 0, scene.long), phone: (small - loud).toFixed(1), peak: (20 * Math.log10(Math.max(peak(left), peak(right)) + 1e-9)).toFixed(1),
      middle: Math.round(middle(mono)), sounds: played, which: Object.entries(heard).map(([k, n]) => `${k}×${n}`).join(' '), ...(scene.talk && { before: rms(phone, 2, 4), during: rms(phone, 4.5, 8), second1: rms(phone, 8, 9), second2: rms(phone, 9, 10), later: rms(phone, 11, 13) }),
    };
  } finally { Object.assign(globalThis, { AudioContext: real[0] }); Math.random = real[1]; }
}
/** Where half of the energy lies below, in hertz, by a ladder of filters. */
function middle(x: Wave): number {
  let all = 0;
  for (const v of x) all += v * v;
  let [low, high] = [60, 12000];
  for (let i = 0; i < 9; i++) { const f = Math.sqrt(low * high); let n = 0; for (const v of filter(x, 'low', f)) n += v * v; if (n < all / 2) low = f; else high = f; }
  return Math.sqrt(low * high);
}
