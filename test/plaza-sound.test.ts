import { expect, it, vi } from 'vitest';
import { Sound } from '../src/audio';
import { BANK, order, render } from '../src/audio/bank';
import { loudness, peak, seeded, thinned } from '../src/audio/dsp';
import { FAIR } from '../src/audio/fair';
import type { Mixer, Options } from '../src/audio/mixer';
import { Park } from '../src/audio/park';
import { ARRIVE, GATES, padOf } from '../src/plaza/layout';
import { SOUNDMAP, type SoundMap, type Surface } from '../src/plaza/soundmap';

const body = (peer: string) => ({ peer, room: 0, x: 0, z: ARRIVE, speed: 4, grounded: true, actor: { person: { steps: 0 } } });
function park(surface = SOUNDMAP.surface, sources: SoundMap['sources'] = SOUNDMAP.sources) {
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
  const p = new Park(mix as unknown as Mixer, { plazaStart: 0 }, { sources, surface });
  const me = body('me');
  const step = (friends: typeof me[] = [], yaw = Math.PI, home = false) => {
    mix.now += 0.2;
    p.update([me, ...friends], 0, yaw, home);
  };
  return { me, step, p, heard, names: () => heard.map((v) => v.name) };
}

it('hears the path, lawn, drum and an alternative park with a stream at the actual footfalls', () => {
  expect(SOUNDMAP.surface(0, ARRIVE)).toBe('stone');
  expect(SOUNDMAP.surface(4, ARRIVE)).toBe('grass');
  expect(SOUNDMAP.surface(0, 4)).toBe('planks');
  let floor: Surface = 'stone';
  const { me, step, names } = park(() => floor);
  step();
  for (floor of ['stone', 'grass', 'planks', 'water'] as const) {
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
    'step-stone', 'plaza-step-grass', 'plaza-step-planks', 'plaza-step-water', 'plaza-hop', 'plaza-land', 'plaza-step-water',
  ]);
});

it('notices a friend once, tracks them across seats and outfits, and ignores activity inside a gate', () => {
  const { step, names, heard } = park();
  const a = body('a'), b = body('b');
  step();
  step([a, b]);
  a.x = 3;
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

it('keeps my own jump and only the closest two in a crowd, including ties', () => {
  const { me, step, names } = park();
  const group = Array.from({ length: 7 }, (_, i) => body('friend-' + i));
  step(group);
  for (const w of [me, ...group]) w.grounded = false;
  step(group);
  expect(names().filter((n) => n === 'plaza-hop')).toHaveLength(3);
});

it('turns towards water with the camera, plays only nearby gates and lets everything go on exit', () => {
  const hungry = padOf(GATES.find((g) => g.game === 'hungry-totem')!);
  const sources: SoundMap['sources'] = [
    { at: [0, 0], near: 3.25, far: 12, sound: 'fountain' },
    { at: hungry, near: 2, far: 8, sound: 'jungle' },
    { at: [15, 0], near: 2, far: 8, sound: 'midnight' },
    { at: [-15, 0], near: 2, far: 8, sound: 'hammer' },
  ];
  expect(SOUNDMAP.sources).toContainEqual(expect.objectContaining({ at: hungry, sound: 'jungle' }));
  const { me, step, heard, p } = park(undefined, sources);
  step([], Math.PI, true);
  expect(heard.map((v) => v.name)).toEqual(['plaza-fair']);
  me.x = 7; me.z = 0;
  step();
  const water = heard.find((v) => v.name === 'plaza-fountain')!;
  const before = water.opts.gain!;
  expect(water.opts.pan).toBeLessThan(0);
  me.x = 3;
  step([], 0);
  expect(water.opts.pan).toBeGreaterThan(0);
  expect(water.opts.gain).toBeGreaterThan(before);
  for (const [i, source] of sources.slice(1).entries()) {
    [me.x, me.z] = source.at;
    step();
    const live = heard.filter((v) => BANK[v.name].loop && !v.stop.mock.calls.length);
    expect(live.map((v) => v.name)).toEqual(['plaza-fair', ...(i === 0 ? ['plaza-jungle', 'plaza-drums'] : i === 1 ? ['plaza-midnight', 'plaza-clock'] : ['plaza-hammer'])]);
    expect(live.find((v) => v.opts.bus === 'music')?.name).toBe(['plaza-drums', 'plaza-midnight'][i]);
    expect(p.music < 1).toBe(i < 2);
  }
  for (let i = 0; i < 22; i++) step();
  for (const name of ['plaza-bird', 'plaza-flags']) expect(heard.some((v) => v.name === name)).toBe(true);
  p.stop();
  p.stop();
  for (const v of heard) expect(v.stop).toHaveBeenCalledTimes(1);
  expect(p.music).toBe(1);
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
  expect(mix.duck).toHaveBeenCalledTimes(2);
  expect(mix.duck).toHaveBeenCalledWith(0.65, 0.34);
  expect(mix.lean).toHaveBeenLastCalledWith(0.75);
  expect(mix.beneath).toHaveBeenLastCalledWith(0.36);
  Object.assign(sound, { chosen: [0, 1] });
  mix.now++;
  sound.chirp('chirp-e', 1, 1);
  expect(mix.duck).toHaveBeenCalledTimes(2);
  expect(mix.play).toHaveBeenCalledTimes(3);
});

it('keeps the plaza below Slop and its loops continuous at both sample rates', () => {
  const phone = new Set(order(2).map(([n]) => n));
  for (const [name, recipe] of Object.entries(FAIR)) {
    expect(phone.has(name), name).toBe(true);
    const x = render(name, 0, seeded(name.length * 13 + name.charCodeAt(0) * 7 + name.charCodeAt(name.length - 1)));
    expect(peak(x), name).toBeLessThan(0.94);
    expect(loudness(x), name).toBeLessThan(BANK['chirp-a'].lufs - 2);
    expect(loudness(x), name).toBeCloseTo(recipe.lufs, 0);
    if (!recipe.loop) continue;
    for (const y of [x, thinned(x, 2, true)]) {
      let power = 0;
      for (let i = 1; i < y.length; i++) power += (y[i] - y[i - 1]) ** 2;
      const seam = Math.abs(y[0] - y[y.length - 1]);
      expect(seam, name).toBeLessThan(4 * Math.sqrt(power / y.length));
    }
  }
});
