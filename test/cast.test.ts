/** Every cut fits the same skeleton. Height, head and eye placement agree across the cast. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { proportion } from '../src/render/dress';
import './measure';

vi.mock('../src/render/clothes', async () => { const { Texture } = await import('three'); return { clothesOf: () => [new Texture(), undefined] }; });
const { Person, bodiesReady } = await import('../src/render/person');
const { BAKED, PEOPLE, WEARS, filesOf, wearing, wristOf, CAST_WRIST } = await import('../src/render/cast');

// The bake tries all outfits in one place. The game uses separate wardrobes.
const { Wardrobe } = await import('../src/render/bodies');
const studio = new Wardrobe(WEARS);
const makeBody = (key: string) => studio.body(key);
const FILES = Object.keys(import.meta.glob('../src/people/*.bin'));
const KEYS = WEARS.flatMap((wear) => PEOPLE.map((_, i) => wearing(wear, i)));
const loaded: string[] = [];
beforeAll(async () => {
  const requests = vi.spyOn(globalThis, 'fetch');
  for (const key of KEYS) makeBody(key);
  while (!bodiesReady()) await new Promise((r) => setTimeout(r, 5));
  for (const [url] of requests.mock.calls) {
    const name = String(url).match(/\/people\/(\w+)\.bin/)?.[1];
    if (name) loaded.push(name);
  }
  requests.mockRestore();
});

/** The points of a body made of `kind` (1 is skin, 6 hair). */
function points(key: string, kind: number) {
  const g = makeBody(key).geometry, at = g.getAttribute('position'), color = g.getAttribute('color'), bone = g.getAttribute('skinIndex'), much = g.getAttribute('skinWeight');
  const out: { x: number; y: number; z: number; head: number; color: string }[] = [];
  for (let i = 0; i < at.count; i++) {
    if (Math.floor(color.getW(i) / 2 + 0.02) !== kind) continue;
    let head = 0;
    for (let k = 0; k < 4; k++) { const b = bone.getComponent(i, k); if (b === 2) head += much.getComponent(i, k); }
    out.push({ x: at.getX(i), y: at.getY(i), z: at.getZ(i), head, color: [0, 1, 2].map((k) => color.getComponent(i, k).toFixed(2)).join() });
  }
  return out;
}

describe('the cast', () => {
  it('loads each head and outfit only once across all combinations', () => {
    expect(loaded.sort()).toEqual([...BAKED].sort());
  });
  it('shares each everyday outfit between the island and plaza while preserving both keys', () => {
    for (const [i] of PEOPLE.entries()) {
      const plaza = makeBody(wearing('plaza', i)), island = makeBody(wearing('island', i));
      expect(plaza.geometry).toBe(island.geometry);
      expect(plaza.material).toBe(island.material);
      expect(island.key).toBe('island' + i);
      expect(plaza.key).toBe('plaza' + i);
    }
  });
  it('keeps the wrist at the same joint while sleeves and forearms vary in girth', () => {
    const wrists = PEOPLE.map((_, i) => wristOf(wearing('plaza', i)));
    for (const wrist of wrists) expect(wrist.slice(0, 3)).toEqual(CAST_WRIST.slice(0, 3));
    expect(new Set(wrists.map((wrist) => wrist[3])).size).toBeGreaterThan(1);
  });
  it('has a file for every head and all clothes', () => {
    for (const name of BAKED) expect(FILES).toContain(`../src/people/${name}.bin`);
    expect(filesOf('3')).toBeUndefined();
    expect(filesOf('hermit')).toBeUndefined();
    expect(wearing('plaza', PEOPLE.length + 1)).toBe('plaza1');
  });
  it.each(KEYS)('%s uses the shared bones and the right head for its role', (key) => {
    const [a, b] = [makeBody(KEYS[0]).outfit, makeBody(key).outfit];
    expect(b.frame).toEqual(a.frame);
    if (key === wearing('staff', 5)) {
      expect(b.build).toEqual({ ...a.build, head: 1.22 });
      // Only the shark has a longer jaw and eyes set forward in tinted spectacles.
      expect(filesOf(key)!.head).toBe('personHouselender');
      const skull = points(key, 1).filter(p => p.head > 0.99);
      expect(Math.max(...skull.map(p => p.x))).toBeGreaterThan(0.3);
      expect(b.eyes.z * b.build!.head).toBeGreaterThan(Math.max(...skull.map(p => p.z)));
      return;
    }
    expect(b.build).toEqual(a.build);
    if (['guest', 'staff', 'casino'].includes(filesOf(key)!.wear)) {
      expect(b.eyes).toEqual(makeBody(wearing('casino', 0)).outfit.eyes);
      expect(b.eyes.w).toBeCloseTo(a.eyes.w * 2 / 3, 2);
      expect(b.eyes.x).toBeLessThan(a.eyes.x);
    } else expect(b.eyes).toEqual(a.eyes);
    const chin = (k: string) => Math.min(...points(k, 1).filter((p) => p.head > 0.99).map((p) => p.y));
    expect(chin(key)).toBeCloseTo(chin(KEYS[0]), 2);
    // Catch stale bakes when head and outfit are both scaled, but about different origins.
    expect(Math.abs(chin(key) - a.frame.neck * a.build!.tall)).toBeLessThan(0.01);
    const face = (k: string) => Math.max(...points(k, 1).filter((p) => p.head > 0.99).map((p) => p.z));
    expect(face(key)).toBeCloseTo(face(KEYS[0]), 2);
  });
  it.each(KEYS)('%s has one skin from head to hand', (key) => {
    const skin = points(key, 1);
    expect(new Set(skin.map((p) => p.color)).size).toBe(1);
  });
  it.each(KEYS)('%s has no hair over the eyes', (key) => {
    const { outfit } = makeBody(key), { eyes, build } = outfit;
    const [x, y] = proportion(outfit, [eyes.x, eyes.y, eyes.z], true);
    const over = points(key, 6).filter((p) => p.z > 0 && Math.abs(Math.abs(p.x) - x) < eyes.w * build!.head && Math.abs(p.y - y) < eyes.h * build!.head);
    expect(over).toHaveLength(0);
  });
  it.each(KEYS)('%s has no magenta or cyan tint marks left in its clothing', (key) => {
    const color = makeBody(key).geometry.getAttribute('color');
    let marks = 0;
    for (let i = 0; i < color.count; i++) {
      const r = color.getX(i), g = color.getY(i), b = color.getZ(i);
      if (b > 0 && ((r === b && g === 0) || (g === b && r === 0))) marks++;
    }
    expect(marks).toBe(0);
  });
  it.each(KEYS)('%s stays under the triangle budget', (key) => {
    expect(makeBody(key).geometry.index!.count / 3).toBeLessThanOrEqual(90_000);
  });
  it('can be put on the stage', () => {
    for (const key of KEYS) expect(new Person(makeBody(key), false).ready, key).toBe(true);
  });
});
