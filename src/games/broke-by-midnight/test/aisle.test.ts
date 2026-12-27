import { expect, it } from 'vitest';
import { clearAisle, freeCamera } from '../render/aisle';
import { HALF_Z } from '../sim/room';

it('keeps the walking camera in front of the back wall', () => {
  const x = 0, z = -12.2, yaw = 0;
  const back = clearAisle(x, z, yaw, 3.15);
  const cam = { x, y: 2.2, z: z - Math.cos(yaw) * back };
  freeCamera(cam, { x, z });
  expect(cam.z).toBeGreaterThan(-HALF_Z + 0.4);
  expect(back).toBeLessThan(3.15);
});
