import { expect, it } from 'vitest';
import { stride, walker } from '../../../sim/stride';
import { idleInput, type Body } from '../../party/types';
import { RULES } from '../sim/game';
import { move } from '../sim/move';
import { START } from '../sim/room';
import { started } from './helpers';

it('matches plaza acceleration, braking, jump height and landing on the open floor', () => {
  const a = walker(START.x, START.z);
  const b: Body = { ...a, pitch: 0 };
  let jumps = 0;
  for (let tick = 0; tick < 90; tick++) {
    const input = { ...idleInput(Math.PI), mz: tick < 10 ? -1 : 0, sprint: true, jump: tick >= 14 };
    const before = b.vy;
    stride(a, input);
    move(b, input, false, 1);
    if (before <= 0 && b.vy > 0) jumps++;
    expect([b.x, b.y, b.z, b.vy, b.vz]).toEqual([a.x, a.y, a.z, a.vy, a.vz]);
  }
  expect(jumps).toBe(1);
});

it('keeps a held jump and a buffered press when predicting from a fresh host position', () => {
  const game = started(8), w = game.world, p = w.players[0];
  w.regulars = [];
  Object.assign(p, START);
  let jumped = 0;
  for (let tick = 0; tick < 120; tick++) {
    const input = { ...idleInput(Math.PI), jump: tick < 24 || tick >= 31 };
    const { x, y, z, vx, vy, vz, yaw, pitch } = p;
    const guest = { x, y, z, vx, vy, vz, yaw, pitch };
    RULES.predict(guest, p, input, w.clock, w);
    game.drive(0, input);
    if (vy <= 0 && p.vy > 0) jumped++;
    expect([guest.y, guest.vy]).toEqual([p.y, p.vy]);
  }
  expect(jumped).toBe(2);
});
