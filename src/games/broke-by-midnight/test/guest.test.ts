import { expect, it, vi } from 'vitest';
import { GuestSession, HostSession, type Snap } from '../../party/session';
import { RULES } from '../sim/game';
import type { Act, Event, World } from '../sim/world';
import { idleInput } from '../../party/types';
import { dice } from './helpers';

it('keeps a guest on the floor through delayed snapshots and midnight', () => {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  try {
    for (let seed = 1; seed <= 4; seed++) {
      const random = dice(seed);
      const late: { at: number; snap: Snap }[] = [];
      const host = new HostSession(RULES, 0, (_, s) => late.push({ at: now + 5 + random() * 60, snap: structuredClone(s) }));
      host.game.join('A', 0);
      host.game.join('B', 1);
      host.add('b', 1);
      let guest: GuestSession<World, Act, Event> | undefined;
      let sawChip = false, lost = 0;
      for (let i = 0; i < 60 * 22; i++) {
        now += 1000 / 60;
        if (i === 60) host.act({ k: 'start' });
        if (i === 300) {
          host.world.players[1].cash = 20;
          host.world.until = host.world.clock + 12;
          host.world.chips.push({ id: 1, x: 3, z: 4, amt: 5, of: 0 });
        }
        host.tick(idleInput(Math.PI));
        while (late[0]?.at <= now) {
          const { snap } = late.shift()!;
          if (guest) guest.receive(snap);
          else guest = new GuestSession(RULES, 1, snap, (m) => { if (m.t === 'keys') host.receive('b', m.keys); });
        }
        if (!guest) continue;
        guest.tick(idleInput(Math.PI));
        guest.frame(random());
        if (!guest.poses.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))) lost++;
        if (guest.world.chips.some((c) => c.id === 1 && c.amt === 5 && c.x === 3 && c.z === 4)) sawChip = true;
      }
      expect({ lost, sawChip }).toEqual({ lost: 0, sawChip: true });
    }
  } finally {
    vi.restoreAllMocks();
  }
});

it('only spends elapsed host time on queued guest movement', () => {
  let now = 0;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  try {
    const host = new HostSession(RULES, 0, () => {});
    host.game.join('A', 0);
    host.game.join('B', 1);
    host.add('b', 1);
    const drive = vi.spyOn(host.game, 'drive');
    for (let i = 0; i < 120; i++) {
      now += 1000 / 60;
      host.receive('b', Array.from({ length: 12 }, (_, j) => [12 * i + j + 1, 1, 0, 0, 0, 0]));
      host.tick(idleInput());
    }
    const steps = drive.mock.calls.filter(([id]) => id === 1).length;
    expect(steps).toBeLessThanOrEqual(120);
    expect(steps).toBeGreaterThanOrEqual(119);
  } finally { clock.mockRestore(); }
});
