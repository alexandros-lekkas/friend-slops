import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../../../audio/desk', () => ({ desk: () => ({ into: new Node(), below: new Node(), out: new Node() }), felt: (n: number) => n }));
vi.mock('../band', () => ({ Band: class { update() {} } }));
vi.mock('../tablesound', () => ({ tableSounds: () => () => {} }));
vi.mock('../games/sounds', () => ({ hear() {} }));
class Node {
  gain = { setTargetAtTime() {}, cancelScheduledValues() {} };
  connect() { return this; }
}
class Context {
  state = 'suspended'; currentTime = 0; sampleRate = 1; destination = new Node();
  createBuffer() { return { getChannelData: () => new Float32Array(1) }; }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
  async close() { this.state = 'closed'; }
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('runs the band timer only while the visit is awake', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('GainNode', Node);
  vi.stubGlobal('StereoPannerNode', Node);
  vi.stubGlobal('DelayNode', Node);
  vi.stubGlobal('BiquadFilterNode', Node);
  const { Sound } = await import('../audio');
  const sound = new Sound();
  expect(vi.getTimerCount()).toBe(0);
  sound.wake(); sound.wake();
  expect(vi.getTimerCount()).toBe(1);
  sound.rest();
  expect(vi.getTimerCount()).toBe(0);
  sound.wake();
  expect(vi.getTimerCount()).toBe(1);
  sound.close();
  await vi.advanceTimersByTimeAsync(200);
  expect(vi.getTimerCount()).toBe(0);
  sound.wake();
  expect(vi.getTimerCount()).toBe(0);
});
