import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { LOOKS } from '../src/people';
import { PERSON } from '../src/safe';

const page = readFileSync('index.html', 'utf8');
const script = page.match(/<script>\s*\/\/ One picture[\s\S]*?<\/script>/)[0].replace(/<\/?script>/g, '');

/** Runs the script at the top of the page, and says what it asked for and what it wrote down. */
function open({ size = [1512, 860], sharp = 1, kept = {}, at = {}, cookie = '', luck = 0 } = {}) {
  const store = new Map(Object.entries(kept)), asked = [];
  const window = { devicePixelRatio: sharp };
  runInNewContext(script, {
    window, innerWidth: size[0], innerHeight: size[1], location: { hash: '', search: '', ...at },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    Math: Object.assign(Object.create(Math), { random: () => luck, floor: Math.floor }),
    document: { cookie, getElementById: () => null, createElement: () => ({ setAttribute() {} }), head: { appendChild: (link) => asked.push(link.href) } },
  });
  return { asked, store };
}

test('one picture is asked for: the person of last time, in the shape of the window', () => {
  const kept = { [PERSON]: '7' };
  expect(open({ kept }).asked).toEqual(['/art/home-wide-7.webp']);
  expect(open({ kept, size: [1280, 720] }).asked).toEqual(['/art/home-half-7.webp']);
  expect(open({ kept, size: [844, 390], sharp: 3 }).asked).toEqual(['/art/home-plain-7.webp']);
  expect(open({ kept, size: [390, 844], sharp: 3 }).asked).toEqual(['/art/home-tall-7.webp']);
});

test('a newcomer is dealt somebody there is, and stays that one', () => {
  for (const luck of [0, 0.5, 0.999]) {
    const { asked, store } = open({ luck });
    expect(Number(store.get(PERSON))).toBe(Math.floor(luck * LOOKS));
    expect(store.get('dealt')).toBe('1');
    expect(asked).toEqual([`/art/home-wide-${store.get(PERSON)}.webp`]);
  }
});

test('whoever comes from an older page, by a link or back into a match sees no wrong picture', () => {
  for (const how of [{ kept: { look: '3' } }, { cookie: 'a=b; carried=x' }]) {
    const { asked, store } = open(how);
    expect(asked).toEqual([]);
    expect(store.has(PERSON)).toBe(false);
  }
  const kept = { [PERSON]: '2' };
  expect(open({ kept, at: { hash: '#abcde' } }).asked).toEqual([]);
  expect(open({ kept, at: { search: '?resume=1' } }).asked).toEqual([]);
  expect(open({ kept: { [PERSON]: '../x' } }).asked).toEqual([]);
});

test('it comes before the styles, and the buttons lie above it', () => {
  expect(page.indexOf('// One picture')).toBeLessThan(page.indexOf('rel="stylesheet"'));
  expect(page.indexOf('id="photo"')).toBeLessThan(page.indexOf('id="host"'));
  expect(page.match(/home-/g)).toHaveLength(1);
});
