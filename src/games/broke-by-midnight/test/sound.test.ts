import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CASINO } from '../../../audio/casino';
import { BANK, only, render } from '../../../audio/bank';
import { loudness, peak, seeded } from '../../../audio/dsp';
import { PLACES, SHARK } from '../sim/room';
import type { Event } from '../sim/world';
import { GLOBALS, hushed, listen } from './ears';
import { at, dice, goTo, run, started } from './helpers';

beforeEach(() => {
  for (const [name, does] of Object.entries(GLOBALS)) vi.stubGlobal(name, does);
  vi.spyOn(Math, 'random').mockImplementation(dice(9));
});
afterEach(() => { hushed(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

const s = at('hilo');
const EVENTS: Record<Event['k'], Event> = {
  net: { k: 'net', p: 0, s, stake: 5, pay: 10 }, bet: { k: 'bet', p: 0, s, amt: 50 }, card: { k: 'card', p: -1, s },
  roll: { k: 'roll', p: 0, s }, spin: { k: 'spin', p: 0, s }, flip: { k: 'flip', p: 0, s },
  shove: { k: 'shove', p: 0, hit: 1 }, throw: { k: 'throw', p: 0, hit: 1 }, bounce: { k: 'bounce', p: 1, hit: 0 },
  buy: { k: 'buy', p: 0, item: 'coffee' }, punch: { k: 'punch', p: 0 }, grab: { k: 'grab', p: 0 }, safe: { k: 'safe', p: 0 }, bomb: { k: 'bomb', p: 0 },
  plate: { k: 'plate', p: 0, amt: 2 }, tip: { k: 'tip', p: 0, s, amt: 9 }, spill: { k: 'spill', p: 0, amt: 9, x: 0, z: 9 }, pick: { k: 'pick', p: 0, amt: 9, of: 1 },
  paid: { k: 'paid', p: 0, amt: 9 }, dragged: { k: 'dragged', p: 0, amt: 9 }, take: { k: 'take', p: 0 }, drop: { k: 'drop', p: 0 }, ready: { k: 'ready', p: 0 }, toast: { k: 'toast', p: 0 },
  spot: { k: 'spot', s }, nolimit: { k: 'nolimit' }, prowl: { k: 'prowl' }, burst: { k: 'burst' }, golden: { k: 'golden' }, parcel: { k: 'parcel' },
  bell: { k: 'bell' }, morning: { k: 'morning' }, night: { k: 'night' }, over: { k: 'over' },
  result: { k: 'result', p: 0, s, stake: 5, pay: 10 }, welcome: { k: 'welcome', p: 0, amt: 65 }, guest: { k: 'guest', look: 1, amt: 5 },
};
/** `net` says it once for all results. What the guests of the house win is their own business. */
const SILENT = ['result', 'welcome', 'guest'];

/** Two friends beside each other. */
function room() {
  const g = started(3, 2), ears = listen();
  g.world.players.forEach((p, i) => Object.assign(p, { x: i, z: 9 }));
  Object.assign(g.world.tonight, { parcel: { x: 1, z: 9 } });
  return { ...ears, g, say(e: Event, me = 0) {
    const n = ears.heard.length, p = g.world.players[me];
    if ('s' in e) Object.assign(p, { x: PLACES[e.s].x, z: PLACES[e.s].z + 1 });
    if (e.k === 'burst') Object.assign(p, { x: PLACES[at('rocket')].x, z: PLACES[at('rocket')].z });
    ears.sound.event(e, g.world, g.world.players, me);
    return ears.heard.slice(n);
  } };
}

it('has a sound for everything that happens, or is silent on purpose', () => {
  for (const e of Object.values(EVENTS)) expect(room().say(e).length > 0, e.k).toBe(!SILENT.includes(e.k));
});

it('never brings the island’s first visit a sound of the casino', () => {
  for (const name of Object.keys(CASINO)) { expect(name.startsWith('casino-')).toBe(true); expect(only(name)).toBe('broke-by-midnight'); }
});

it('comes out at its own level, silent at both ends, and never twice the same', () => {
  for (const name of ['chip', 'card', 'peg', 'hoof', 'reels', 'shark-step', 'tick', 'win'].map((n) => `casino-${n}`)) {
    const x = render(name, 0, seeded(5)), takes = BANK[name].takes ?? 1;
    expect(x.every(Number.isFinite), name).toBe(true);
    expect(peak(x), name).toBeLessThan(0.95);
    expect(Math.abs(loudness(x) - BANK[name].lufs), name).toBeLessThan(1.5);
    expect(Math.abs(x[0]) + Math.abs(x[x.length - 1]), name).toBeLessThan(0.003);
    if (takes > 1) expect(render(name, 1, seeded(6)), name).not.toEqual(x);
  }
});

it('varies the pitch of whatever is heard again and again', () => {
  const { sound, ctx } = room(), rates = new Set<number>();
  const made = vi.spyOn(GLOBALS as never as { AudioBufferSourceNode: new () => object }, 'AudioBufferSourceNode');
  vi.stubGlobal('AudioBufferSourceNode', made);
  for (let i = 0; i < 12; i++) sound.play('casino-chip');
  for (const [, o] of made.mock.calls as unknown as [unknown, { playbackRate: number }][]) rates.add(o.playbackRate);
  expect(ctx.begun).toHaveLength(12);
  expect(rates.size).toBe(12);
  expect(Math.max(...rates) / Math.min(...rates)).toBeGreaterThan(1.03);
});

it('hears a table at the other end of the house less, or not at all', () => {
  const { g, sound, ctx, volume } = room();
  const loud = (far: number) => {
    Object.assign(g.world.players[0], { x: PLACES[s].x, z: PLACES[s].z + far });
    const n = ctx.begun.length;
    sound.event(EVENTS.card, g.world, g.world.players, 0);
    return ctx.begun.length > n ? volume(ctx.begun.at(-1)) : 0;
  };
  const [near, away, gone] = [loud(1), loud(9), loud(30)];
  expect(near).toBeGreaterThan(0.5);
  expect(away).toBeLessThan(near / 3);
  expect(gone).toBe(0);
});

it('obeys both sliders, and steps back for a friend who speaks', () => {
  const { sound, ctx, volume, say, g } = room();
  const all = () => {
    const n = ctx.begun.length;
    say(EVENTS.golden); say(EVENTS.shove);
    sound.play('casino-brush', { band: true });
    return ctx.begun.slice(n).map((x) => volume(x));
  };
  const before = all();
  expect(Math.min(...before)).toBeGreaterThan(0);
  sound.dip(0.4);
  all().forEach((v, i) => expect(v).toBeLessThan(before[i] * 0.6));
  sound.dip(1);
  sound.levels(0, 1);
  const music = all();
  expect(music.slice(0, -1).every((v) => v === 0)).toBe(true);
  expect(music.at(-1)).toBeGreaterThan(0);
  sound.levels(0, 0);
  expect(all().every((v) => v === 0)).toBe(true);
  // Also what goes on without an end.
  Object.assign(g.world.tables[at('rocket')], { phase: 'run', since: g.world.clock });
  Object.assign(g.world.players[0], { x: PLACES[at('rocket')].x, z: PLACES[at('rocket')].z });
  sound.frame(g.world, g.world.players, 0);
  expect(ctx.nodes.filter((n) => ctx.begun.includes(n)).every((n) => volume(n) === 0)).toBe(true);
});

it('waits for a touch, and starts nothing before it that would come out later', () => {
  const g = started(3), { sound, ctx, heard, tunes } = listen(false);
  for (const e of Object.values(EVENTS)) sound.event(e, g.world, g.world.players, 0);
  sound.frame(g.world, g.world.players, 0);
  expect([...heard, ...tunes, ...ctx.begun]).toEqual([]);
  sound.wake();
  sound.frame(g.world, g.world.players, 0);
  expect(tunes.length).toBeGreaterThan(0);
  // Out of sight.
  sound.rest();
  const n = ctx.begun.length;
  sound.event(EVENTS.golden, g.world, g.world.players, 0);
  sound.frame(g.world, g.world.players, 0);
  expect(ctx.begun).toHaveLength(n);
});

it('keeps the band going while no picture comes, until I leave', () => {
  vi.useFakeTimers();
  const { sound, ctx, tunes } = listen();
  const wait = () => { const n = tunes.length; for (let i = 0; i < 20; i++) { ctx.currentTime += 0.12; vi.advanceTimersByTime(120); } return tunes.length - n; };
  expect(wait()).toBeGreaterThan(8);
  sound.close();
  expect(wait()).toBe(0);
});

it('leaves nothing sounding behind', () => {
  vi.useFakeTimers();
  const { sound, ctx, g, say } = room();
  say(EVENTS.bell); say(EVENTS.dragged);
  Object.assign(g.world.tables[at('rocket')], { phase: 'run', since: g.world.clock });
  sound.frame(g.world, g.world.players, 0);
  sound.clear();
  // Those that never end have no end of their own. They are turned down instead.
  const endless = ctx.begun.filter((n) => n.stopped === Infinity);
  expect(endless.length).toBeLessThanOrEqual(2);
  expect(endless.length).toBeGreaterThan(0);
  sound.frame(undefined);
  expect(endless.every((n) => n.to!.gain.value === 0 || n.to!.to!.gain.value === 0 || n.to!.to!.to!.gain.value === 0)).toBe(true);
  sound.close();
  vi.advanceTimersByTime(300);
  expect(ctx.state).toBe('closed');
});

it('tells winning the evening from a friend winning it, and from the house', () => {
  const end = (worth: number[], out?: 'house') => {
    const { g, say } = room();
    g.world.phase = 'over';
    g.world.receipt = worth.map((n, p) => ({ p, out, look: p, name: '', cash: n, worth: n })).sort((a, b) => b.worth - a.worth);
    return say(EVENTS.over).map((h) => h.name);
  };
  expect(end([9, 1])).toEqual(['casino-win']);
  expect(end([1, 9])).toEqual(['casino-friend']);
  expect(end([0, 0], 'house')).toEqual(['casino-house']);
});

it('hears the shark walk, and the clock in the last half minute', () => {
  const { g, sound, ctx, heard } = room(), w = g.world;
  Object.assign(w, { phase: 'day', until: w.clock + 32, regulars: [] });
  Object.assign(w.players[0], { x: SHARK.x, z: SHARK.z });
  w.shark = { x: SHARK.x, z: SHARK.z, yaw: 0, to: 0 };
  for (let i = 0; i < 240; i++) { w.clock += 1 / 60; w.shark.x += 0.03; ctx.currentTime += 1 / 60; sound.frame(w, w.players, 0); }
  const n = (name: string) => heard.filter((h) => h.name === name).length;
  expect(n('casino-shark-step')).toBeGreaterThan(4);
  expect(n('casino-tick')).toBe(2);
});

it('plays a whole evening without a missing or a stuck sound', () => {
  const g = started(4), { sound, ctx } = listen();
  for (const kind of ['slots', 'liars', 'poker', 'blackjack']) {
    g.world.players[0].cash = 900;
    goTo(g, 0, at(kind));
    g.act(0, { k: 'bet', amt: 50, pick: 0 });
    g.act(0, { k: 'again' });
    for (let i = 0; i < 40; i++) {
      run(g, 0.25);
      for (const n of ctx.begun) if (n.stopped === Infinity) n.onended?.();
      ctx.currentTime += 0.25;
      g.act(0, { k: 'call' });
      // An unknown name throws.
      for (const e of g.events.splice(0)) sound.event(e, g.world, g.world.players, 0);
      sound.frame(g.world, g.world.players, 0);
    }
  }
  expect(ctx.begun.length).toBeGreaterThan(200);
});
