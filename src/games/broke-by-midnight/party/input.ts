/** Keyboard and mouse, or fingers. */
import { screen } from '../screen';
import { settings, meant } from '../../../settings';
import { idleInput, type Input } from '../../party/types';

const STICK = 56;

export class Controls {
  yaw = Math.PI;
  pitch = 0;
  /** Lets automated tests play without a real mouse lock. */
  forced = false;
  readonly touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  onLock?: (on: boolean) => void;
  /** Whether keys belong to the game now. In menus they belong to the page. */
  owns: () => boolean = () => this.active;
  /** What the fingers have found out so far. */
  walked = false;
  looked = false;
  /** Every key as it goes down, while the game owns them. */
  onKey?: (code: string) => void;
  private down = new Set<string>();
  private touching = false;
  private stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  private finger = { id: -1, x: 0, y: 0 };

  constructor(private canvas: HTMLElement, private knob: HTMLElement, signal: AbortSignal) {
    const typing = (e: Event) => e.target instanceof HTMLInputElement;
    addEventListener('keydown', (e) => {
      if (typing(e) || e.metaKey || e.ctrlKey || !this.owns()) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      this.down.add(meant(e));
      if (!e.repeat) this.onKey?.(meant(e));
    }, { signal });
    addEventListener('keyup', (e) => this.down.delete(meant(e)), { signal });
    addEventListener('blur', () => this.down.clear(), { signal });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    canvas.addEventListener('mousedown', (e) => {
      if (this.touch || !this.owns() || !this.active) return;
      this.onKey?.(e.button === 2 ? 'RightClick' : 'Click');
    }, { signal });
    addEventListener('mousemove', (e) => {
      // Chrome now and then reports one huge jump that the hand never made.
      if (this.touch || !this.owns() || !this.active || Math.abs(e.movementX) > 350 || Math.abs(e.movementY) > 350) return;
      this.turn(e.movementX * 0.0022, e.movementY * 0.002);
    }, { signal });
    document.addEventListener('pointerlockchange', () => { this.down.clear(); this.onLock?.(this.active); }, { signal });
    if (this.touch) this.fingers(signal);
  }

  private turn(x: number, y: number): void {
    const speed = this.touch ? settings.finger : settings.look;
    this.yaw -= x * speed;
    this.pitch = Math.max(-1.35, Math.min(1.4, this.pitch + y * speed * (settings.flip ? -1 : 1)));
  }

  /** Left half walks, right half looks. */
  private fingers(signal: AbortSignal): void {
    const { stick, finger, knob } = this;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.clientX < innerWidth / 2 && stick.id < 0) {
        Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
        knob.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;--x:0px;--y:0px`;
        knob.hidden = false;
      } else if (finger.id < 0) Object.assign(finger, { id: e.pointerId, x: e.clientX, y: e.clientY });
    }, { signal });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === stick.id) {
        const x = e.clientX - stick.x, y = e.clientY - stick.y;
        const over = Math.max(1, Math.hypot(x, y) / STICK);
        stick.dx = x / over / STICK;
        stick.dy = y / over / STICK;
        this.walked ||= Math.hypot(x, y) > STICK / 2;
        knob.style.setProperty('--x', `${stick.dx * STICK}px`);
        knob.style.setProperty('--y', `${stick.dy * STICK}px`);
      } else if (e.pointerId === finger.id) {
        this.turn((e.clientX - finger.x) * 0.006, (e.clientY - finger.y) * 0.005);
        this.looked = true;
        finger.x = e.clientX;
        finger.y = e.clientY;
      }
    }, { signal });
    const lift = (e: PointerEvent) => {
      if (e.pointerId === stick.id) this.drop();
      if (e.pointerId === finger.id) finger.id = -1;
    };
    addEventListener('pointerup', lift, { signal });
    addEventListener('pointercancel', lift, { signal });
  }
  private drop(): void {
    Object.assign(this.stick, { id: -1, dx: 0, dy: 0 });
    this.knob.hidden = true;
  }

  get active(): boolean { return this.forced || this.touching || screen.pointerLockElement === this.canvas; }

  locking = false;
  async lock(): Promise<void> {
    if (this.active || this.locking) return;
    if (this.touch) { this.touching = true; this.onLock?.(true); return; }
    // Chrome refuses for about a second after Escape.
    this.locking = true;
    try { await this.canvas.requestPointerLock(); }
    catch { this.onLock?.(this.active); }
    finally { this.locking = false; }
  }
  unlock(): void {
    this.down.clear();
    if (this.touching) { this.touching = false; this.drop(); this.finger.id = -1; }
    if (screen.pointerLockElement) document.exitPointerLock();
  }

  read(): Input {
    const on = (...codes: string[]) => codes.some((c) => this.down.has(c));
    const input = idleInput(this.yaw);
    input.pitch = this.pitch;
    if (!this.active) return input;
    const ahead = Number(on('KeyW', 'ArrowUp')) - Number(on('KeyS', 'ArrowDown')) - this.stick.dy;
    const side = Number(on('KeyD', 'ArrowRight')) - Number(on('KeyA', 'ArrowLeft')) + this.stick.dx;
    const size = Math.max(1, Math.hypot(ahead, side));
    input.mx = (Math.sin(this.yaw) * ahead - Math.cos(this.yaw) * side) / size;
    input.mz = (Math.cos(this.yaw) * ahead + Math.sin(this.yaw) * side) / size;
    input.sprint = on('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.dx, this.stick.dy) > 0.95;
    input.jump = on('Space');
    return input;
  }
}
