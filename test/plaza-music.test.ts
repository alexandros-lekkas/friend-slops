import { expect, it, vi } from 'vitest';
import { Sound } from '../src/audio';
import { LAYERS, MASTER, CALM_MOOD } from '../src/audio/band';
import { order, render } from '../src/audio/bank';
import { RATE, blank, mix, peak, pitched, seeded, type Wave } from '../src/audio/dsp';
import { voicing } from '../src/audio/pitch';
import { PLAZA_STEPS, plazaStep } from '../src/audio/plaza';
import { Tunesmith } from '../src/audio/tune';

it('plays the plaza from the title until the gate, then comes back on a downbeat', () => {
  const dataset: Record<string, string> = { plaza: 'home' };
  vi.stubGlobal('document', { body: { dataset } });
  vi.stubGlobal('OfflineAudioContext', class {});
  try {
    const smith = new Tunesmith(seeded(5));
    const band = { mood: { ...CALM_MOOD }, busy: false, loud() {}, update() {} };
    const mix = { live: true, now: 1, has: () => false, update() {} };
    const sound: Sound = Object.assign(Object.create(Sound.prototype), { mix, score: { band }, missed: 99, evening: [], overAt: -1 });
    sound.idle();
    expect(band.mood).toMatchObject({ place: 'plaza', home: true });
    expect(smith.next(band.mood)).toEqual(plazaStep(0, true));
    dataset.plaza = 'on';
    sound.idle();
    expect(band.mood).toMatchObject({ place: 'plaza', home: false });
    expect(smith.next(band.mood)).toEqual(plazaStep(1, false));
    expect(smith.next(band.mood).notes.some((n) => n.play === 'clap')).toBe(true);
    delete dataset.plaza;
    dataset.inside = '';
    sound.idle();
    expect(band.mood.place).toBe('menu');
    const fire = smith.next(band.mood);
    expect(fire.fog).toBeGreaterThan(0);
    expect(fire.notes.some((n) => n.play === 'reed')).toBe(false);
    delete dataset.inside;
    dataset.plaza = 'on';
    sound.idle();
    expect(smith.next(band.mood)).toEqual(plazaStep(8, false));
  } finally { vi.unstubAllGlobals(); }
});

it('keeps the same plaza tune while the backing changes, with all its notes ready on a phone', () => {
  const names = order(2).map(([name]) => name);
  const ready = new Set(names.slice(0, names.indexOf('flute-moan') + 1));
  const smith = new Tunesmith(seeded(3));
  const lap = () => Array.from({ length: PLAZA_STEPS }, () => smith.next({ ...CALM_MOOD, place: 'plaza' }));
  const laps = Array.from({ length: 3 }, lap);
  const line = (steps: ReturnType<typeof lap>, lead: boolean) => steps.map((s, i) => {
    const voice = i >= 16 * 8 && i < 24 * 8 ? 'tine' : 'reed';
    return s.notes.filter((n) => (n.play === voice) === lead).map((n) => [n.play, n.note, n.ring]);
  });
  for (const steps of laps) {
    expect(steps.reduce((t, s) => t + s.seconds, 0)).toBe(80);
    expect(steps.some((s) => s.cut)).toBe(false);
    expect(line(steps, true)).toEqual(line(laps[0], true));
  }
  expect(new Set(laps.map((steps) => JSON.stringify(line(steps, false)))).size).toBe(3);
  for (const n of laps.flat().flatMap((s) => s.notes)) {
    const { name, rate } = voicing(n.play, n.note);
    expect(ready.has(name), name).toBe(true);
    expect(rate).toBeGreaterThan(0.7);
    expect(rate).toBeLessThan(1.45);
  }
});

it('leaves headroom and stays close to the campfire level, including across the seam', () => {
  // A dry mono fold before the limiter. Play through the loop point so the last bass note rings into the first.
  const samples = new Map<string, Wave>();
  // mix only reads its input. Reuse identical pitches and tails across both tracks.
  const notes = new Map<string, Wave>();
  function track(place: 'plaza' | 'menu', seconds: number): Wave {
    const smith = new Tunesmith(seeded(5));
    const audio = blank(seconds);
    for (let t = 0; t < seconds;) {
      const step = smith.next({ ...CALM_MOOD, place });
      for (const n of step.notes) {
        const { name, rate } = voicing(n.play, n.note);
        const key = JSON.stringify([name, rate, n.ring]);
        let x = notes.get(key);
        if (!x) {
          if (!samples.has(name)) samples.set(name, render(name, 0, seeded(5)));
          x = pitched(samples.get(name)!, rate);
          if (n.ring && n.ring + 0.25 < x.length / RATE) {
            x = x.subarray(0, Math.round((n.ring + 0.25) * RATE));
            for (let i = Math.ceil(n.ring * RATE); i < x.length; i++) x[i] *= Math.exp((n.ring - i / RATE) / 0.05);
          }
          notes.set(key, x);
        }
        mix(audio, x, t + n.wait, n.gain * LAYERS[n.layer].gain * MASTER * 0.8);
      }
      t += step.seconds;
    }
    return audio;
  }
  const level = (x: Wave) => 10 * Math.log10(x.reduce((sum, v) => sum + v * v, 0) / x.length);
  const outside = track('plaza', 82);
  expect(peak(outside)).toBeLessThan(0.95);
  expect(Math.abs(level(outside) - level(track('menu', 24)))).toBeLessThan(3);
  const at = 80 * RATE;
  expect(Math.abs(outside[at] - outside[at - 1])).toBeLessThan(0.01);
  expect(level(outside.subarray(at - RATE / 10, at))).toBeGreaterThan(-45);
  expect(level(outside.subarray(at, at + RATE / 10))).toBeGreaterThan(-45);
});
