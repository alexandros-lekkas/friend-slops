import { afterEach, expect, it, vi } from 'vitest';
import { mindBack } from '../src/phone';
import { arrival, ownSpot } from '../src/plaza/layout';

vi.mock('../src/carry', () => ({ HOME: false }));
afterEach(() => vi.unstubAllGlobals());

it('who comes in by a code does not stand inside the host, and nobody who has walked is put back', () => {
  const at = ({ x, z }: { x: number; z: number }) => ({ x, z });
  const fresh = { ...arrival(0), room: 0 };
  ownSpot(fresh, 0, 1);
  expect(at(fresh)).toEqual(at(arrival(1)));
  const walked = { x: 2, z: 3, room: 0 };
  ownSpot(walked, 0, 1);
  expect(at(walked)).toEqual({ x: 2, z: 3 });
  const inside = { ...arrival(0), room: 1 };
  ownSpot(inside, 0, 1);
  expect(at(inside)).toEqual(at(arrival(0)));
});

it('going back asks the game first, also after only keys', () => {
  const on: Record<string, (e: any) => void> = {}, pushed: unknown[] = [];
  const history = {
    state: null as any, back: vi.fn(),
    replaceState(s: unknown) { this.state = s; }, pushState(s: unknown, _: string, url: string) { this.state = s; pushed.push(url); },
  };
  vi.stubGlobal('history', history);
  vi.stubGlobal('location', { href: 'http://x/#ABCDE', pathname: '/', search: '' });
  vi.stubGlobal('addEventListener', (what: string, f: (e: any) => void) => (on[what] = f));
  let more = true;
  mindBack(() => more, () => '/#LATER');
  on.keydown({ key: 'Alt', altKey: true });
  expect(pushed).toEqual([]);
  on.keydown({ key: 'Enter' });
  on.pointerup({});
  expect(pushed).toEqual(['http://x/#ABCDE']);
  on.popstate({ state: { under: true } });
  expect(history.back).not.toHaveBeenCalled();
  expect(pushed[1]).toBe('/#LATER');
  more = false;
  on.popstate({ state: { under: true } });
  expect(history.back).toHaveBeenCalledOnce();
});
