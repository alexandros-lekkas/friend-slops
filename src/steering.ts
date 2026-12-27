/** Movement relative to the camera. Each scene keeps its own keys and angles. */
import { settings } from './settings';
import { clamp, cos, sin } from './sim/exact';

const REST = { x: 0, y: 0, run: false };
const bend = (x: number, y: number) => {
  x = Number.isFinite(x) ? x : 0; y = Number.isFinite(y) ? y : 0;
  const size = Math.hypot(x, y), pull = clamp((size - 0.16) / 0.78, 0, 1);
  return size ? { x: (x / size) * pull, y: (y / size) * pull } : REST;
};

export class Steering {
  yaw = 0;
  pitch = 0.05;
  readonly down = new Set<string>();
  private padWalk: { x: number; y: number } = REST;
  private padRun = false;
  private moved = -Infinity;

  get first(): boolean { return false; }
  get sense(): number { return settings.look; }

  tilt(by: number): void {
    this.pitch = clamp(this.pitch + (settings.flip ? -by : by), this.first ? -1.35 : -0.6, this.first ? 1.4 : 1.1);
  }

  mouse(dx: number, dy: number): void {
    this.yaw -= dx * 0.0022 * this.sense;
    this.tilt(dy * 0.0022 * this.sense);
  }

  /** Click to run until stopped. Allow time to flick the stick through the middle. */
  pad(pad: Gamepad | undefined, now: number, dt: number, look = true): boolean {
    const walk = this.padWalk = pad ? bend(pad.axes[0], pad.axes[1]) : REST;
    if (pad?.buttons[10]?.pressed) this.padRun = true;
    if (Math.hypot(walk.x, walk.y) >= 0.3) this.moved = now;
    else if (!pad || now - this.moved > 150) this.padRun = false;
    if (!pad || !look) return false;
    const { x, y } = bend(pad.axes[2], pad.axes[3]);
    const turn = (0.7 + 4.5 * Math.hypot(x, y) ** 2) * this.sense * Math.min(0.05, dt);
    this.yaw -= x * turn;
    this.tilt(y * turn * 0.7);
    return !!(x || y);
  }

  /** Last opposite key wins. In a free view, lean the camera into a turn. */
  direction(stick = REST, follow = 0) {
    let ahead = 0, side = 0;
    for (const key of this.down) {
      if (key === 'KeyW' || key === 'ArrowUp') ahead = 1;
      if (key === 'KeyS' || key === 'ArrowDown') ahead = -1;
      if (key === 'KeyD' || key === 'ArrowRight') side = 1;
      if (key === 'KeyA' || key === 'ArrowLeft') side = -1;
    }
    ahead = ahead - stick.y - this.padWalk.y;
    side = side + stick.x + this.padWalk.x;
    const size = Math.max(1, Math.hypot(ahead, side));
    if (follow) this.yaw -= (side / size) * follow;
    const s = sin(this.yaw), c = cos(this.yaw);
    return {
      mx: (s * ahead - c * side) / size, mz: (c * ahead + s * side) / size,
      jump: this.down.has('Space') || this.down.has('PadA') || this.down.has('Jump'),
      sprint: this.down.has('ShiftLeft') || this.down.has('ShiftRight') || this.padRun || stick.run,
    };
  }
}
