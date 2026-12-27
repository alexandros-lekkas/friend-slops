import { expect, it, vi } from 'vitest';
import { Sound } from '../src/audio';
import { BANK, order, render } from '../src/audio/bank';
import { bright, loudness, peak, seeded, thinned } from '../src/audio/dsp';
import { FAIR } from '../src/audio/fair';
import type { Mixer, Options } from '../src/audio/mixer';
import { Park } from '../src/audio/park';
import { ARRIVE, BRIDGES, FALLS, GATES, LADDER, ROCKS, SEATS, TERRACES, padOf, soil } from '../src/plaza/layout';
import { gateSources, SOUNDMAP, type SoundMap, type Surface } from '../src/plaza/soundmap';

const body = (peer: string) => ({ peer, room: 0, x: 0, z: ARRIVE, speed: 4, grounded: true, actor: { person: { steps: 0 } } });
function park(surface = SOUNDMAP.surface, sources: SoundMap['sources'] = SOUNDMAP.sources, trees = SOUNDMAP.trees) {
  const heard: { name: string; opts: Options; stop: ReturnType<typeof vi.fn> }[] = [];
  const mix = {
    live: true, now: 0,
    play(name: string, opts: Options) {
      expect(BANK, name).toHaveProperty([name]);
      const v = { name, opts, stop: vi.fn(), fade(gain: number) { opts.gain = gain; }, balance(pan: number) { opts.pan = pan; } };
      heard.push(v);
      return v;
    },
  };
  const p = new Park(mix as unknown as Mixer, { plazaStart: 0 }, { sources, surface, trees });
  const me = body('me');
  const step = (friends: typeof me[] = [], yaw = Math.PI, home = false) => {
    mix.now += 0.2;
    p.update([me, ...friends], 0, yaw, home);
  };
  return { me, step, p, heard, names: () => heard.map((v) => v.name) };
}

it('matches the worn ways, grass, lagoon and everything above the water', () => {
  const { surface } = SOUNDMAP;
  for (let x = -9; x <= 9; x++) for (let z = -12; z <= 12; z++) {
    const mark = soil(x, z);
    if (mark) expect(surface(x, z)).toBe(mark === 'path' ? 'dirt' : 'grass');
  }
  expect(surface(0, ARRIVE)).toBe('dirt');
  expect(surface(4, 8)).toBe('grass');
  expect(surface(-11, 0)).toBe('water');
  for (const { x, z } of [...ROCKS, ...TERRACES]) expect(surface(x, z)).toBe('stone');
  for (const [a, b] of BRIDGES) expect(surface((a.x + b.x) / 2, (a.z + b.z) / 2)).toBe('planks');
  for (const { x, z } of SEATS) expect(surface(x, z)).toBe('planks');
  expect(surface(LADDER.x, LADDER.z - 0.1)).toBe('planks');
  expect(surface(LADDER.x, LADDER.z - LADDER.run * LADDER.steps - 1)).toBe('planks');
});

it('hears each surface at the actual footfalls', () => {
  let floor: Surface = 'stone';
  const { me, step, names } = park(() => floor);
  step();
  for (floor of ['dirt', 'stone', 'grass', 'planks', 'water'] as const) {
    me.actor.person.steps++;
    step();
    step();
  }
  me.grounded = false;
  step();
  me.actor.person.steps++;
  step();
  me.grounded = true;
  step();
  step();
  expect(names().filter((n) => /step-|hop|land/.test(n))).toEqual([
    'plaza-step-dirt', 'plaza-step-stone', 'plaza-step-grass', 'plaza-step-planks', 'plaza-step-water', 'plaza-hop', 'plaza-land', 'plaza-step-water',
  ]);
});

it('notices a friend once, tracks them across seats and outfits, and ignores activity inside a gate', () => {
  const { step, names, heard } = park();
  const a = body('a'), b = body('b');
  step();
  step([a, b]);
  a.x = 3; a.z = 8;
  a.actor.person.steps++;
  b.x = 15;
  b.actor.person.steps++;
  step([b, a]);
  expect(heard.find((v) => v.name === 'plaza-step-grass')?.opts.pan).toBeGreaterThan(0);
  Object.assign(a, body('a'));
  step([a, b]);
  a.room = 1;
  step([a, b]);
  a.grounded = false;
  step([a, b]);
  step([b]);
  expect(names().filter((n) => /join|leave|step-|hop/.test(n))).toEqual(['plaza-join', 'plaza-step-grass', 'plaza-leave']);
});

it('makes room for a friend cue even on the same frame, then restores normal footfalls', () => {
  const { me, step, heard } = park();
  const friend = body('a');
  step();
  me.actor.person.steps++;
  step([friend]);
  for (let i = 0; i < 3; i++) step([friend]);
  me.actor.person.steps += 2;
  step([friend]);
  me.actor.person.steps += 2;
  step();
  const gains = heard.filter((v) => v.name.startsWith('plaza-step')).map((v) => v.opts.gain!);
  expect(gains).toHaveLength(3);
  expect(gains[0]).toBeLessThan(gains[1] / 2);
  expect(gains[2]).toBeLessThan(gains[1] / 2);
});

it('keeps my own jump and only the closest two in a crowd, including ties', () => {
  const { me, step, names } = park();
  const group = Array.from({ length: 7 }, (_, i) => body('friend-' + i));
  step(group);
  for (const w of [me, ...group]) w.grounded = false;
  step(group);
  expect(names().filter((n) => n === 'plaza-hop')).toHaveLength(3);
});

it('gives a new gate voices that get louder on approach and fade on leaving', () => {
  const gate = { game: 'hop', color: '#208f80', turn: 0 };
  const { me, step, heard } = park(undefined, gateSources([gate]), []);
  const [x, z] = padOf(gate);
  me.x = x; me.z = z + 6;
  step();
  const voices = heard.find(v => v.name === 'plaza-guests')!;
  const distant = voices.opts.gain!;
  expect(distant).toBeGreaterThan(0);
  me.z = z;
  step();
  expect(voices.opts.gain).toBeGreaterThan(distant);
  me.z = z + 10;
  step();
  expect(voices.stop).toHaveBeenCalledOnce();
});

it('turns towards the falls, hears only the nearest door and leaves the clearing silent on exit', () => {
  const gates = GATES.slice(0, 2);
  expect(SOUNDMAP.sources.some((s) => s.sound === 'midnight')).toBe(GATES.some((g) => g.game === 'broke-by-midnight'));
  const { me, step, heard, p, names } = park(undefined, [
    ...SOUNDMAP.sources.filter((s) => s.sound === 'falls' || s.sound === 'treehouse'), ...gateSources(gates),
  ]);
  step([], Math.PI, true);
  expect(names()).toEqual(['plaza-fair']);
  me.x = 0; me.z = 0;
  step();
  const water = heard.find((v) => v.name === 'falls')!;
  const before = water.opts.gain!;
  expect(water.opts.pan).toBeLessThan(0);
  me.x = FALLS[0] + 2; me.z = FALLS[1];
  step([], 0);
  expect(water.opts.pan).toBeGreaterThan(0);
  expect(water.opts.gain).toBeGreaterThan(before);
  const pool = water.opts.gain!;
  me.x = LADDER.x; me.z = LADDER.z - 2; me.speed = 0;
  step();
  expect(names()).toContain('plaza-creak');
  expect(p.music).toBeCloseTo(0.46);
  expect(water.opts.gain!).toBeLessThan(pool / 3);
  const live = () => heard.filter((v) => BANK[v.name].loop && !v.stop.mock.calls.length).map((v) => v.name);
  for (const gate of gates) {
    const [x, z] = padOf(gate);
    me.x = x / 2; me.z = z / 2;
    step();
    expect(live().filter((name) => !['falls', 'plaza-fair'].includes(name))).toEqual([]);
    me.x = x; me.z = z;
    step();
    const casino = gate.game === 'broke-by-midnight';
    expect(live().filter((name) => !['falls', 'plaza-fair'].includes(name))).toEqual(
      casino ? ['plaza-midnight', 'plaza-chips'] : ['fire', 'plaza-temple']);
    expect(p.music).toBeCloseTo(casino ? 0.43 : 0.49);
  }
  expect(names()).not.toContain('plaza-laugh');
  for (let i = 0; i < 6; i++) step();
  expect(names()).toContain('plaza-laugh');
  expect(heard.find((v) => v.name === 'plaza-midnight')?.opts.bus).toBe('music');
  for (let i = 0; i < 114; i++) step();
  expect(names().filter((n) => n === 'plaza-woodpecker')).toHaveLength(1);
  expect(names()).toContain('plaza-bird');
  expect(names()).toContain('plaza-leaves');
  me.room = 2;
  step();
  p.stop();
  for (const v of heard) expect(v.stop).toHaveBeenCalledTimes(1);
  expect(p.music).toBe(1);
});

it('answers the treehouse creak quietly only if the listener stays nearby', () => {
  for (const stay of [true, false]) {
    const { me, step, heard } = park();
    me.x = LADDER.x; me.z = LADDER.z - 2;
    step();
    // My own steps would cover it.
    expect(heard.some((v) => v.name === 'plaza-creak')).toBe(false);
    me.speed = 0;
    step();
    if (!stay) me.x = 0;
    for (let i = 0; i < 20; i++) step();
    const wood = heard.filter((v) => v.name === 'plaza-creak');
    expect(wood).toHaveLength(stay ? 2 : 1);
    if (stay) expect(wood[1].opts.gain!).toBeLessThan(wood[0].opts.gain!);
  }
});

it('places birds in the trees and keeps them quieter across the clearing', () => {
  const bird = (x: number, z: number) => {
    const { step, heard } = park(undefined, [], [[x, z]]);
    for (let i = 0; i < 10; i++) step();
    expect(heard.some((v) => v.name === 'plaza-bird')).toBe(false);
    for (let i = 0; i < 3; i++) step();
    return heard.find((v) => v.name === 'plaza-bird')!.opts;
  };
  const near = bird(-4, ARRIVE), far = bird(12, -12);
  expect(near.pan).toBeLessThan(0);
  expect(far.pan).toBeGreaterThan(0);
  expect(near.gain!).toBeGreaterThan(2 * far.gain!);
});

it('keeps a building site silent until a map includes one', () => {
  const { me, step, heard, names } = park(undefined, [{ at: [0, 0], near: 2, far: 6, sound: 'hammer' }], []);
  for (let i = 0; i < 10; i++) step();
  expect(names()).toEqual(['plaza-fair']);
  me.z = 1;
  step();
  expect(names()).toContain('plaza-hammer');
  me.z = 7;
  step();
  expect(heard.find((v) => v.name === 'plaza-hammer')!.stop).toHaveBeenCalledOnce();
});

it('ducks music through a word, honours muted effects and leaves the deeper voice-chat dip alone', () => {
  const mix = { now: 0, play: vi.fn(() => ({})), duck: vi.fn(), lean: vi.fn(), beneath: vi.fn() };
  const sound: Sound = Object.assign(Object.create(Sound.prototype), { mix, chosen: [1, 1], chirped: -1, film: 1 });
  sound.chirp('chirp-a', 1, 1);
  mix.now = 0.05;
  sound.chirp('chirp-i', 1, 1);
  sound.dip(0.36);
  mix.now = 0.2;
  sound.chirp('chirp-o', 1, 1);
  mix.now = 0.27;
  sound.chirp('chirp-e', 1, 1);
  expect(mix.duck).toHaveBeenCalledTimes(2);
  expect(mix.duck).toHaveBeenCalledWith(0.65, 0.34);
  expect(mix.play).toHaveBeenLastCalledWith('chirp-o', expect.objectContaining({ gain: 0.38 }));
  expect(mix.lean).toHaveBeenLastCalledWith(0.75, 1);
  expect(mix.beneath).toHaveBeenLastCalledWith(0.36, 1);
  const { p, step } = park();
  sound.park = p;
  step();
  sound.dip(1);
  expect(mix.beneath).toHaveBeenLastCalledWith(1, 0.2);
  expect(mix.lean).toHaveBeenLastCalledWith(1, 0.2);
  p.stop();
  sound.dip(1);
  expect(mix.beneath).toHaveBeenLastCalledWith(1, 1);
  Object.assign(sound, { chosen: [0, 1] });
  mix.now++;
  sound.chirp('chirp-e', 1, 1);
  expect(mix.duck).toHaveBeenCalledTimes(2);
  expect(mix.play).toHaveBeenCalledTimes(3);
});

it('keeps the plaza under the chirp reference with continuous loops at every playback rate', () => {
  const phone = new Set(order(2).map(([n]) => n));
  for (const [name, recipe] of Object.entries({ ...FAIR, falls: BANK.falls, fire: BANK.fire })) {
    expect(phone.has(name), name).toBe(true);
    const x = render(name, 0, seeded(name.length * 13 + name.charCodeAt(0) * 7 + name.charCodeAt(name.length - 1)));
    expect(peak(x), name).toBeLessThan(0.94);
    const gain = name === 'falls' ? 0.46 : name === 'fire' ? 0.38 : 1;
    expect(loudness(x) + 20 * Math.log10(gain), name).toBeLessThan(BANK['chirp-a'].lufs - 2);
    expect(loudness(x), name).toBeCloseTo(recipe.lufs, 0);
    if (!recipe.loop) continue;
    const compact = recipe.dull || !bright(x);
    for (const by of new Set([1, compact ? 2 : 1, recipe.narrow ? 4 : compact ? 2 : 1.5])) {
      const y = thinned(x, by, true);
      let power = 0;
      for (let i = 1; i < y.length; i++) power += (y[i] - y[i - 1]) ** 2;
      const seam = Math.abs(y[0] - y[y.length - 1]);
      expect(seam, name).toBeLessThan(4 * Math.sqrt(power / y.length));
    }
  }
});
