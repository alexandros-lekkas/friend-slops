import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('../src/render/warm', () => ({ breathe() {}, within() {} }));
const { gone } = await import('../src/start/photo');

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('lets the title picture go twice without a fault', () => {
  vi.useFakeTimers();
  const scene = { style: { transition: 'none' } };
  const photo = { currentSrc: '', parentElement: scene, remove() { this.parentElement = null; } };
  vi.stubGlobal('document', { getElementById: (id) => (id === 'photo' ? photo : null) });
  gone();
  gone();
  expect(() => vi.runAllTimers()).not.toThrow();
  expect(scene.style.transition).toBe('');
});

it('has no handler in the page that our own content rule forbids', () => {
  expect(readFileSync('index.html', 'utf8')).not.toMatch(/\son[a-z]+="/);
});
