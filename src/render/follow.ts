/** The ordinary view over a shoulder. The island supplies its own reach around walls and sights. */
import type { PerspectiveCamera } from 'three';
import { settings, swaying } from '../settings';
import { RUNS, type Walker } from '../sim/stride';

export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
/** watchPhone backs away on small screens and leaves room below for the thumbs. */
export const FRAME = { back: 1, up: 0, wide: 0, high: 0, tall: 0 };
export interface Framing { back?: number; up?: number; pitch?: number }
export const BEHIND = 3.15, SIDE = 0.62, HIGH = 1.66;
export const shoulder = (aspect: number, extra = 0) => Math.min(1, Math.max(0.5, 0.3 + aspect * 0.55 + extra));
type Reach = (x: number, z: number, yaw: number, most: number) => number;
export const lift = (y: number, room: number, dt: number, cut: boolean) => cut ? room : y + (room - y) * ease(9, dt);
const open: Reach = (_x, _z, _yaw, most) => most;

export class Follow {
  zoom = 0;
  private height = 0;
  private rush = 0;

  /** Back out slowly. Cross a hard limit in neither direction. */
  reach(want: number, dt: number, hard = want, slope = false, tight = false, swings = 0): number {
    const rate = want < this.zoom ? (slope ? 16 : 6 + 34 * swings) : tight ? 0 : 2.6;
    return this.zoom = Math.min(hard, this.zoom + Math.max((want - this.zoom) * ease(rate, dt), -(slope ? 26 : 6 + 20 * swings) * dt));
  }

  lens(aspect: number, speed: number, dt: number, back = 1, more = FRAME.wide, indoors = 0): number {
    this.rush += ((speed > RUNS && swaying() ? 1 : 0) - this.rush) * ease(4, dt);
    const degrees = aspect < 1 ? settings.fov + 6 + more : settings.fov - 12 * back;
    return Math.min(FRAME.tall ? 106 : 100, degrees + this.rush * 4 + indoors);
  }

  /** Call after setting aspect. clear measures a horizontal ray going backwards from x,z. */
  update(cam: PerspectiveCamera, p: Pick<Walker, 'x' | 'y' | 'z' | 'speed'>, { yaw, pitch }: { yaw: number; pitch: number }, dt: number, clear = open, cut = false, frame: Framing = {}): void {
    pitch += frame.pitch ?? 0;
    cut ||= !this.height;
    const s = Math.sin(yaw), c = Math.cos(yaw), flat = Math.cos(pitch);
    const side = clear(p.x, p.z, yaw + Math.PI / 2, SIDE * shoulder(cam.aspect));
    const x = p.x - c * side, z = p.z + s * side;
    const far = clear(x, z, yaw, BEHIND * (frame.back ?? FRAME.back) * flat) / flat;
    if (cut) this.zoom = far;
    const back = this.reach(far, dt);
    this.height = lift(this.height, p.y + HIGH + (frame.up ?? FRAME.up), dt, cut);
    cam.position.set(x - s * flat * back, Math.max(0.35, this.height + Math.sin(pitch) * back), z - c * flat * back);
    cam.rotation.set(-pitch, yaw + Math.PI, 0, 'YXZ');
    cam.fov = this.lens(cam.aspect, p.speed, dt);
    if (FRAME.high) cam.setViewOffset(cam.aspect, 1, 0, FRAME.high, cam.aspect, 1);
    else if (cam.view?.enabled) cam.clearViewOffset();
    else cam.updateProjectionMatrix();
  }
}
