type Point = { x: number; y: number; z: number };
type Lamp = Point & { power?: number };

/** Up to six glows plus the next one, which decides where they fade.
 * Keep ties in scene order and reuse the same seven slots every picture. */
export class NearLamps {
  readonly list = Array.from({ length: 7 }, () => ({ x: 0, y: 0, z: 0, power: 0, d: 75 }));

  pick(camera: Point, lamps: readonly Lamp[], sparks: readonly (Point & { color?: unknown; power: number })[], hunts: boolean): void {
    for (const slot of this.list) slot.d = 75;
    for (const lamp of lamps) this.add(camera, lamp, 1.4 * (lamp.power ?? 10));
    if (!hunts) for (const s of sparks) if (s.power < 8 && !s.color) this.add(camera, s, s.power);
  }

  private add(camera: Point, { x, y, z }: Point, power: number): void {
    const d = Math.hypot(x - camera.x, y - camera.y, z - camera.z);
    const a = this.list;
    let i = a.length - 1;
    const slot = a[i];
    if (d >= slot.d) return;
    while (i && d < a[i - 1].d) {
      a[i] = a[i - 1];
      i--;
    }
    a[i] = slot;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.power = power;
    slot.d = d;
  }
}
