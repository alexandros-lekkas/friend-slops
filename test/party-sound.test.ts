import { expect, test } from 'vitest';
import { BANK, only, render } from '../src/audio/bank';
import { Sound } from '../src/audio';
import { RATE, loudness, seeded, thinned } from '../src/audio/dsp';
import { moods } from '../src/audio/moods';
import { party } from '../src/audio/party';

test('the six moods have aligned, finite layers with quiet loop joins', () => {
  expect(moods).toHaveLength(6);
  for (const mood of moods) {
    const names = [`music-${mood}-calm`, `music-${mood}-tense`];
    const waves = names.map((name) => {
      expect(only(name)).toBe(`music-${mood}`);
      expect(BANK[name].loop).toBe(true);
      const x = render(name, 0, seeded(name.length * 13 + name.charCodeAt(0) * 7 + name.charCodeAt(name.length - 1)));
      expect(x.length / RATE).toBeGreaterThan(10);
      expect(x.length / RATE).toBeLessThan(22);
      expect(Math.abs(loudness(x) - BANK[name].lufs)).toBeLessThan(0.2);
      expect(x.every(Number.isFinite)).toBe(true);
      expect(Math.max(...x.subarray(0, 8192))).toBeLessThan(0.95);
      const kept = thinned(x, 2, true);
      expect(Math.abs(kept[0] - kept.at(-1)!)).toBeLessThan(0.002);
      return x;
    });
    expect(waves[0].length).toBe(waves[1].length);
  }
});

test('forty named effects are made only when requested', () => {
  const names = Object.keys(party);
  expect(names).toHaveLength(40);
  for (const name of names) {
    expect(only(name)).toBe(name);
    const x = render(name, 0, seeded(47));
    expect(x.length / RATE).toBeLessThan(2);
    expect(x.every(Number.isFinite)).toBe(true);
    expect(Math.abs(loudness(x) - BANK[name].lufs)).toBeLessThan(0.5);
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeLessThanOrEqual(0.95);
  }
});

test('both music layers start at the same audio time and fade with one tension value', () => {
  const calls: { name: string; gain: number; when: number; fade: number[]; stopped: boolean }[] = [];
  const mixer = {
    now: 12,
    has: () => true,
    play(name: string, opts: { gain: number; when: number }) {
      const call = { name, gain: opts.gain, when: opts.when, fade: [] as number[], stopped: false };
      calls.push(call);
      return { over: false, fade: (to: number) => call.fade.push(to), stop: () => { call.stopped = true; } };
    },
  };
  // Exercise the controller without opening speakers or starting browser workers.
  const sound = Object.create(Sound.prototype) as Sound;
  sound.need = () => undefined;
  const music = (sound as unknown as { music(m: typeof mixer, name?: 'race'): void }).music.bind(sound);
  sound.tension = 0;
  music(mixer, 'race');
  expect(calls.map((c) => c.when)).toEqual([12.05, 12.05]);
  expect(calls.map((c) => c.gain)).toEqual([1, 0]);
  sound.tension = 1;
  music(mixer, 'race');
  expect(calls[1].fade.at(-1)).toBeCloseTo(0.7);
  expect(calls[0].fade.at(-1)).toBeCloseTo(Math.sqrt(0.51));
  music(mixer);
  expect(calls.every((c) => c.stopped)).toBe(true);
});
