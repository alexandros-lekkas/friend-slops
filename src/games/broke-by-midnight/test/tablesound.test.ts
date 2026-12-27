import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { freshWorld, type Table } from '../sim/world';
import { PLACES } from '../sim/room';
import { STOPS } from '../games/slots/rules';
import { REELS } from '../../../audio/casino';
import { GLOBALS, hushed, listen } from './ears';
import { at, dice } from './helpers';

beforeEach(() => {
  for (const [name, does] of Object.entries(GLOBALS)) vi.stubGlobal(name, does);
  vi.spyOn(Math, 'random').mockImplementation(dice(5));
});
afterEach(() => { hushed(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Somebody who stands at that table for a while. */
function beside(kind: string) {
  const ears = listen(), w = freshWorld(), p = PLACES[at(kind)], t = w.tables[at(kind)];
  const me = { x: p.x, y: 0, z: p.z + 1, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 };
  let clock = 0;
  const run = (seconds: number) => {
    for (const end = clock + seconds; clock < end; clock += 1 / 60) {
      w.clock = ears.ctx.currentTime = clock;
      for (const n of ears.ctx.begun) if (n.stopped === Infinity) n.onended?.();
      ears.sound.frame(w, [me]);
    }
  };
  return { ...ears, w, t, run, change(now: Partial<Table>) { Object.assign(t, { since: clock, ...now }); } };
}

for (const [kind, seconds, result] of [['wheel', 4, [3]], ['horses', 8, [0, 0.5, 0.2, 0.7, 0.1, 0.9]], ['roulette', 6, [17]]] as const) {
  it(`is heard at ${kind} only while something moves`, () => {
    const { heard, run, change } = beside(kind);
    run(2);
    expect(heard).toHaveLength(0);
    change({ phase: 'run', result: [...result] });
    run(seconds);
    expect(heard.length).toBeGreaterThan(10);
    change({ phase: 'done' });
    run(0.1);
    const n = heard.length;
    run(3);
    expect(heard).toHaveLength(n);
  });
}

it('clicks once per peg including the distance between the old and new wedges', () => {
  const { heard, run, change } = beside('wheel');
  run(0.1);
  change({ phase: 'run', last: [9], result: [2] });
  const from = heard.length;
  run(4.1);
  const pegs = heard.slice(from).filter((h) => h.name === 'casino-peg');
  // Five full turns plus five wedges across zero. The pointer clears the last peg
  // half a wedge before the centre comes to rest.
  expect(pegs).toHaveLength(65);
  const last = 0.1 + 4 * (1 - (0.5 / 65) ** (1 / 3));
  expect(Math.abs(pegs.at(-1)!.now - last)).toBeLessThan(0.05);
});

it('hears a machine, a cup and a coin once each time', () => {
  for (const [kind, now, names] of [
    ['slots', { phase: 'run', result: [0, 0, 0] }, ['reels']],
    ['pusher', { phase: 'deal', result: [2] }, ['coin', 'coin']],
    ['pusher', { phase: 'deal', result: [0] }, ['push-none']],
    ['cups', { phase: 'run', result: [0, 1], until: 9 }, ['cup-slide', 'cup-down']],
  ] as const) {
    const { names: heard, run, change } = beside(kind);
    run(0.2);
    change({ ...now, result: [...now.result] });
    run(1);
    expect(heard(), kind).toEqual(names);
  }
});

it('stops the reels when the picture does', () => expect([...REELS]).toEqual([...STOPS]));

it('does not play what went on before I came', () => {
  const { t, names, run } = beside('slots');
  Object.assign(t, { phase: 'run', result: [0, 0, 0] });
  run(1);
  expect(names()).toEqual([]);
});
