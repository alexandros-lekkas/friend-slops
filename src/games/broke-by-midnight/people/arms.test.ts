import { describe, expect, it } from 'vitest';
import { ARMS } from './arms';
import { unpack } from './pack';

const FILES = import.meta.glob<string>('./own/*', { query: '?url&inline', import: 'default', eager: true });

describe('my own arms', () => {
  it.each(Object.keys(ARMS))('%s has two light, whole shapes', async (key) => {
    const file = new Uint8Array(await (await fetch(FILES[`./own/${key}.bin`])).arrayBuffer());
    expect(file.length).toBeLessThan(40000);
    const { person, near, far } = unpack(new Uint8Array(await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
    const { last } = person as unknown as { last: number[] };
    for (const [i, m] of [near, far].entries()) {
      expect(m.index.length / 3).toBeLessThan(3300);
      expect(last[i]).toBeGreaterThan(m.index.length * 0.6);
      expect(last[i]).toBeLessThanOrEqual(m.index.length);
      // Fingers ahead, and the arm goes on behind far enough to leave the picture.
      const z = Array.from({ length: m.position.length / 3 }, (_, q) => m.position[q * 3 + 2]);
      expect(Math.max(...z)).toBeGreaterThan(0.02);
      expect(Math.min(...z)).toBeLessThan(i ? -0.8 : -0.42);
      // The thumb is on the inner side, +x for a right hand.
      const x = Array.from({ length: m.position.length / 3 }, (_, q) => (z[q] > -0.05 ? m.position[q * 3] : 0));
      expect(Math.max(...x)).toBeGreaterThan(-Math.min(...x) * 1.2);
    }
  });
});
