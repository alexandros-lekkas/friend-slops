import { ground, LEVEL, WITH_PLAY, type Walker } from './layout';
import { barAt, LOG, onLog } from './pond';

const { hypot, max, min, abs, round } = Math;
export const PADS = [[-10.85, 2.45], [-12.7, 1.12], [-12, -1.55], [-10.57, -0.15]];
export const BALL = 0.4;
type Friend = Walker & { room: number; strike?: number };
const distance = (b: Friend, i: number) => hypot(b.x - PADS[i][0], b.z - PADS[i][1]);

/** The owner of each pair of feet also owns their notes and their balance.
 * Stay on the crown to hold your ground. A run-up beats a walk. */
export class Footing {
  private last = -1;
  private recover = 0;
  step(b: Friend, all: readonly Friend[], dt: number) {
    const key = b.grounded ? barAt(b.x, b.z) : -1;
    if (key >= 0 && key !== this.last) {
      // Four bits of sequence (zero reserved for silence), three bits of pitch.
      b.strike = ((((b.strike ?? 0) >> 3) % 15 + 1) << 3) | key;
    }
    this.last = key;
    this.recover -= dt;
    if (!b.grounded || !onLog(b.x, b.z)) return;
    const offset = b.x - LOG.x;
    b.vx += offset * abs(offset) * 24 * dt;
    if (this.recover > 0) return;
    for (const other of all) {
      if (other === b || other.room || !other.grounded || !onLog(other.x, other.z)) continue;
      const dx = b.x - other.x, dz = b.z - other.z;
      if (hypot(dx, dz) > 0.91 || other.speed < 1.4 || other.vx * dx + other.vz * dz < 0.35) continue;
      if (other.speed + 0.8 < b.speed) continue;
      const side = abs(dx) > 0.08 ? Math.sign(dx) : dz > 0 ? 1 : -1;
      b.vx = side * (3.2 + other.speed * 0.52);
      b.vy = 2.4;
      b.grounded = false;
      this.recover = 0.6;
      break;
    }
  }
}

/** The first friend still outside the gates referees. All browsers advance flight
 * between packets, so a handover just continues from the last bounce. */
export class Recess {
  x = 0.85;
  z = 3.75;
  y = 0;
  vx = 0;
  vz = 0;
  vy = 0;
  from = 0;
  to = 0;
  hop = 1;
  private rest = 0;
  private kick = 0;

  step(all: readonly Friend[], dt: number, owner: boolean) {
    this.hop = min(1, this.hop + dt / 0.56);
    this.rest -= dt;
    if (owner && this.hop === 1 && this.rest <= 0 && all.some(b => !b.room && distance(b, this.to) < 1.62)) {
      this.from = this.to;
      let best = -1;
      for (const next of [(this.from + 1) % 4, (this.from + 3) % 4]) {
        let safe = Infinity;
        for (const b of all) if (!b.room) safe = min(safe, distance(b, next));
        if (safe > best) { this.to = next; best = safe; }
      }
      this.hop = 0;
      this.rest = 1.05;
    }
    this.kick -= dt;
    const n = Math.ceil(dt * 60);
    for (let i = 0; i < n; i++) this.roll(dt / n, owner ? all : undefined);
  }

  private roll(dt: number, players?: readonly Friend[]) {
    if (players && this.kick <= 0) for (const b of players) {
      const dx = this.x - b.x, dz = this.z - b.z, d = hypot(dx, dz);
      if (b.room || d > 0.83 || d < 0.001 || abs(ground(b.x, b.z) + b.y - LEVEL - this.y) > 1.15) continue;
      const approach = (b.vx * dx + b.vz * dz) / d;
      if (approach < 0.5 && (this.vx * dx + this.vz * dz) / d > -0.6) continue;
      const power = min(11, max(3.8, 2.4 + approach * 1.3));
      this.vx = power * dx / d;
      this.vz = power * dz / d;
      this.vy = b.grounded ? power * 0.32 : 6.6;
      this.kick = 0.19;
      break;
    }
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    // An oval rebound keeps the ball in reach, clear of the benches and paths.
    const x = (this.x - 0.45) / 3.97, z = this.z / 5.95, r = hypot(x, z);
    if (r > 1) {
      this.x = 0.45 + x * 3.97 / r;
      this.z /= r;
      const nx = x / 3.97, nz = z / 5.95;
      const bounce = 1.85 * max(0, this.vx * nx + this.vz * nz) / (nx * nx + nz * nz);
      this.vx -= nx * bounce;
      this.vz -= nz * bounce;
    }
    this.vy -= dt * 16;
    this.y = max(0, this.y + this.vy * dt);
    if (!this.y) this.vy = this.vy < -1.15 ? -this.vy * 0.56 : 0;
    const speed = hypot(this.vx, this.vz);
    if (speed) {
      const drag = max(0, 1 - dt * (this.y ? 0.25 : 2.8) / speed);
      this.vx *= drag;
      this.vz *= drag;
    }
  }

  write(bytes: Uint8Array) {
    const m = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    m.setInt16(12, round(this.x * 1000));
    m.setInt16(14, round(this.z * 1000));
    m.setUint8(16, round(80 * this.y));
    m.setInt8(17, round(10 * this.vx));
    m.setInt8(18, round(10 * this.vz));
    m.setInt8(19, round(10 * this.vy));
    m.setUint8(20, this.from << 6 | this.to << 4 | round(this.hop * 15));
  }

  read(bytes: Uint8Array) {
    if (bytes.length !== WITH_PLAY) return;
    const m = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const x = m.getInt16(12) / 1000, z = m.getInt16(14) / 1000;
    if (hypot((x - 0.45) / 3.97, z / 5.95) > 1.001) return;
    this.x = x;
    this.z = z;
    this.y = m.getUint8(16) / 80;
    this.vx = m.getInt8(17) / 10;
    this.vz = m.getInt8(18) / 10;
    this.vy = m.getInt8(19) / 10;
    const frog = m.getUint8(20);
    this.from = frog >> 6;
    this.to = (frog >> 4) & 3;
    this.hop = (frog & 15) / 15;
  }
}
