import { describe, expect, it } from 'vitest';
import { soundSign } from '../src/captions';

describe('sound signs', () => {
  it('describes important sounds with coarse listener-relative directions', () => {
    expect(soundSign('gate')).toBe('Gate opening');
    expect(soundSign('knock', -0.8)).toBe('Knock · Left');
    expect(soundSign('knock', 0.8)).toBe('Knock · Right');
    expect(soundSign('knock', 0.8, -0.8)).toBe('Knock · Behind');
    expect(soundSign('casino-midnight')).toBe('Midnight');
  });
  it('does not announce music, footsteps or unknown recipes', () => {
    for (const name of ['music', 'step', 'unknown']) expect(soundSign(name)).toBeUndefined();
  });
});
