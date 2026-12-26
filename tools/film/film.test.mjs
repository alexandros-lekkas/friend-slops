import { describe, expect, it } from 'vitest';
import { music } from './sound.mjs';
import { cut } from './cut.mjs';

describe.each([false, true])('upright %s', (tall) => {
  it('lands on whole frames with a full stereo score', () => {
    const shots = cut(tall);
    let end = 0;
    for (const { at, seconds } of shots) {
      expect(at).toBe(end);
      expect(seconds).toBeGreaterThan(0);
      for (const fps of [10, 60]) expect(Number.isInteger(seconds * fps)).toBe(true);
      end += seconds;
    }
    expect(end).toBe(tall ? 15 : 25);
    const pcm = new Float32Array(music(shots).buffer);
    expect(pcm.length).toBe(end * 48000 * 2);
    let peak = 0;
    for (const v of pcm) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeGreaterThan(0.5);
    expect(peak).toBeLessThan(1);
  });
});
