/** The page maps keys, turns the camera and steers. The casino gives the pointer to a table when seated. */
import { meant, settings } from '../../../settings';
import { PadRepeat } from '../../../gamepad';
import { Steering } from '../../../steering';
import { Thumb } from '../../../thumbstick';
import { screen } from '../screen';
import { idleInput, type Input } from '../../party/types';

export class Controls extends Steering {
  forced = false;
  readonly touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  onLock?: (on: boolean) => void;
  owns: () => boolean = () => this.active;
  onTableButton?: (button: number) => boolean;
  onKey?: (code: string) => void;
  navigating: () => boolean = () => !this.owns();
  private repeat = new PadRepeat();
  private connected = false;
  walked = false;
  looked = false;
  locking = false;
  /** Joining from the plaza requires no click. Only the browser can grant mouse capture after a click. */
  free = false;
  private touching = false;
  private thumb: Thumb;
  private leap = false;
  private held = new Set<number>();

  constructor(private canvas: HTMLElement, knob: HTMLElement, signal: AbortSignal) {
    super();
    this.yaw = Math.PI;
    this.pitch = 0;
    const thumb = this.thumb = new Thumb(knob);
    addEventListener('keydown', (e) => {
      // Escape belongs to the visit, including the lobby and pause menu.
      if (e.code === 'Escape' || !this.owns() || e.metaKey || e.ctrlKey || e.altKey || e.composedPath()[0] instanceof HTMLInputElement) return;
      const key = meant(e);
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(key)) e.preventDefault();
      if (!e.repeat) this.press(key);
    }, { signal });
    addEventListener('keyup', (e) => this.down.delete(meant(e)), { signal });
    addEventListener('blur', () => this.clear(), { signal });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    canvas.addEventListener('mousedown', (e) => {
      if (this.touch || !this.owns() || !this.active || this.free || this.locking) return;
      this.press(meant(e));
    }, { signal });
    addEventListener('mouseup', (e) => this.down.delete(meant(e)), { signal });
    addEventListener('mousemove', (e) => {
      if (this.touch || !this.owns() || !this.active || this.free || Math.abs(e.movementX) > 350 || Math.abs(e.movementY) > 350) return;
      this.mouse(e.movementX, e.movementY);
    }, { signal });
    document.addEventListener('pointerlockchange', () => {
      if (screen.pointerLockElement === canvas) this.free = false;
      this.down.clear();
      this.onLock?.(this.active);
    }, { signal });
    if (!this.touch) return;
    canvas.addEventListener('pointerdown', (e) => { if (this.active && this.owns()) thumb.land(e); }, { signal });
    addEventListener('pointermove', (e) => {
      if (!this.touching) return;
      thumb.move(this, e, settings.finger);
      this.walked ||= Math.hypot(thumb.stick.x, thumb.stick.y) > 0.5;
      this.looked ||= e.pointerId === thumb.look.id;
    }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) addEventListener(name, (e) => thumb.release(e.pointerId), { signal });
  }

  override get first(): boolean { return settings.first; }
  get active(): boolean { return this.free || this.forced || this.touching || screen.pointerLockElement === this.canvas; }

  press(key: string): void {
    if (key === 'Space' || key === 'Jump' || key === 'PadA') this.leap = true;
    this.down.add(key);
    this.onKey?.(key);
  }
  private clear(): void {
    this.down.clear();
    this.leap = false;
    this.thumb.release();
    this.pad(undefined, 0, 0);
  }

  /** Use the pad already picked by the page. A, X, Y and the right trigger have the same jobs as on the island. */
  gamepad(pad: Gamepad | undefined, now: number, dt: number): void {
    if (!pad && this.connected && this.owns()) this.onKey?.('Escape');
    this.connected = !!pad;
    const pressed = new Set(pad?.buttons.flatMap((b, i) => b.pressed ? [i] : []));
    const before = this.held;
    this.held = pressed;
    this.pad(this.active && this.owns() ? pad : undefined, now, dt);
    if (!pressed.has(0)) this.down.delete('PadA');
    const direction = this.repeat.read(pad, now, this.navigating());
    if (direction >= 0 && !this.onTableButton?.(direction)) this.onKey?.(direction === 12 || direction === 14 ? 'Up' : 'Down');
    if (pressed.has(4) && !before.has(4)) this.onTableButton?.(4);
    for (const [button, key] of [[0, 'PadA'], [1, 'Back'], [2, 'KeyE'], [3, 'KeyF'], [5, 'Click'], [7, 'Click'], [9, 'Escape'], [11, 'KeyV']] as const) {
      if (!pressed.has(button) || before.has(button) || this.onTableButton?.(button)) continue;
      if (button === 0 && this.active && this.owns()) this.press(key);
      else this.onKey?.(key);
    }
  }

  async lock(): Promise<void> {
    if (this.locking || (this.active && !this.free)) return;
    if (document.body?.dataset.pad !== undefined) { this.free = true; return; }
    if (this.touch) { this.touching = true; return; }
    this.locking = true;
    try { await this.canvas.requestPointerLock(); }
    catch { this.free = true; }
    finally { this.locking = false; }
  }
  unlock(): void {
    this.clear();
    this.free = this.touching = false;
    if (screen.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  read(): Input {
    if (!this.active) return idleInput(this.yaw);
    const push = this.direction(this.thumb.stick);
    push.jump ||= this.leap;
    this.leap = false;
    return { ...push, yaw: this.yaw, pitch: this.pitch };
  }
}
