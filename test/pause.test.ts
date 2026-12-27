import { afterEach, expect, it, vi } from 'vitest';
import type { Library } from '../src/games/gate';
import { idleInput } from '../src/games/party/types';
import { walking } from '../src/games/party/walking';
import type { Lobby } from '../src/net/lobby';

/** Only what the screen touches while it is made and paused. */
const paint: unknown = new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : paint), apply: () => paint });
const element = () => ({ getContext: () => paint, style: { setProperty() {} }, dataset: {}, append() {}, replaceChildren() {}, remove() {}, classList: { toggle() {} } });
vi.stubGlobal('document', { createElement: element, addEventListener() {}, getElementById: () => null, body: { ...element() }, hidden: false });
vi.stubGlobal('location', { search: '' });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
vi.stubGlobal('addEventListener', () => {});
afterEach(() => vi.clearAllMocks());

it.each([[1, false], [2, true]])('a pause with %i people and bots goes on: %s', async (people, goes) => {
  const { game } = await import('../src/games/game');
  const plain = walking({ create: () => ({}), step() {}, over: () => false });
  const who = Array.from({ length: people }, (_, i) => ({ peer: i ? 'b' : '', name: 'A', look: i }));
  const room = { hosting: true, who, gate() {}, playerKey: (id: string) => id } as unknown as Lobby;
  const app = { id: 'hop', sound: {}, room: () => room, tuning: () => false,
    controls: { yaw: 0, lock: async () => {}, unlock() {}, tapped: () => false, read: () => idleInput() } } as unknown as Library;
  const visit = game({ title: '', players: [1, 8], winner: () => '', scene() {},
    rules: { ...plain, start({ join }) { join('Gary', 5); } } })(app) as ReturnType<ReturnType<typeof game>> & { start(room: Lobby): void; match: { receive(peer: string, m: object): void; round: number }; current: { world: { clock: number } } };
  visit.start(room);
  if (people > 1) visit.match.receive('b', { t: 'here', game: 'hop', round: visit.match.round });
  for (let i = 0; i < 181; i++) visit.tick(); // Finish the three-second countdown.
  const { world } = visit.current, before = world.clock;
  expect(before).toBeGreaterThan(0);
  visit.back();
  visit.tick();
  expect(world.clock > before).toBe(goes);
  visit.back();
  visit.tick();
  expect(world.clock).toBeGreaterThan(before);
});
