/**
 * How you walk on the plaza: keys, a gamepad, or a thumb. The mouse stays free, because the boards stay up here:
 * dragging anywhere beside them looks round.
 */
import { meant } from '../settings';
import type { Push } from './layout';

/** Pixels a thumb goes for full speed. */
const REACH = 46;
const free = (e: Event) => !(e.target as HTMLElement | null)?.closest?.('button, input, textarea, a, .btn, #code, #settings, #manual, #tidings, #emotes');
const writing = () => !!document.activeElement?.matches('input:not([type=range]), textarea');
const KEYS: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

export class Hands {
  yaw = Math.PI;
  pitch = 0.16;
  /** Whether you stand on the plaza at all, with nothing open in front of it. */
  on = false;
  /** Seconds on the page's clock when the view was last turned by hand. */
  turned = -9;
  private down = new Set<string>();
  private leaps = false;
  private stick?: { id: number; x: number; y: number; dx: number; dy: number };
  private look?: { id: number; x: number; y: number; tap: boolean };
  private pad = { x: 0, y: 0, run: false, a: false };
  private knob = Object.assign(document.createElement('div'), { id: 'knob', hidden: true, innerHTML: '<i></i>' });

  constructor() {
    document.body.append(this.knob);
    addEventListener('keydown', (e) => {
      if (!this.on || writing() || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = meant(e);
      if (key in KEYS || key === 'Space' || key.startsWith('Shift')) {
        // A button pressed before keeps the focus. Space jumps all the same, and does not press it again.
        if (key === 'Space' && !e.repeat) this.leaps = true;
        this.down.add(key);
        if (!key.startsWith('Shift')) {
          (document.activeElement as HTMLElement | null)?.blur?.();
          e.preventDefault();
        }
      }
    });
    addEventListener('keyup', (e) => this.down.delete(meant(e)));
    addEventListener('blur', () => this.let());
    addEventListener('pointerdown', (e) => {
      if (!this.on || !free(e)) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (e.pointerType === 'touch' && e.clientX < innerWidth / 2 && !this.stick) this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, tap: e.pointerType === 'touch' };
    });
    addEventListener('pointermove', (e) => {
      const { stick, look } = this;
      if (stick?.id === e.pointerId) {
        [stick.dx, stick.dy] = [e.clientX - stick.x, e.clientY - stick.y];
        const far = Math.hypot(stick.dx, stick.dy) || 1, k = Math.min(1, REACH / far);
        (this.knob.firstElementChild as HTMLElement).style.translate = `${stick.dx * k}px ${stick.dy * k}px`;
      } else if (look?.id === e.pointerId) {
        look.tap = false;
        const k = e.pointerType === 'touch' ? 0.0075 : 0.005;
        this.yaw -= (e.clientX - look.x) * k;
        this.pitch = Math.min(0.9, Math.max(-0.3, this.pitch + (e.clientY - look.y) * k * 0.7));
        [look.x, look.y] = [e.clientX, e.clientY];
        this.turned = performance.now() / 1000;
      }
      this.show();
    });
    for (const name of ['pointerup', 'pointercancel']) addEventListener(name, (e) => {
      const { pointerId } = e as PointerEvent;
      if (this.stick?.id === pointerId) this.stick = undefined;
      if (this.look?.id === pointerId) {
        if (name === 'pointerup' && this.look.tap) this.leaps = true;
        this.look = undefined;
      }
      this.show();
    });
  }

  private show(): void {
    const { stick, knob } = this;
    if (knob.hidden === !stick) return;
    knob.hidden = !stick;
    if (stick) knob.style.translate = `${stick.x}px ${stick.y}px`;
  }

  let(): void {
    this.down.clear();
    this.stick = this.look = undefined;
    this.leaps = false;
    this.show();
  }

  /** Once for every picture. */
  read(dt: number, time: number): Push {
    if (!this.on) {
      this.let();
      return { x: 0, z: 0, run: false, jump: false };
    }
    let [side, ahead] = [0, 0];
    for (const key of this.down) {
      side += KEYS[key]?.[0] ?? 0;
      ahead += KEYS[key]?.[1] ?? 0;
    }
    const { stick, pad } = this;
    if (stick) {
      side += stick.dx / REACH;
      ahead -= stick.dy / REACH;
    }
    const g = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard');
    if (g) {
      const live = (v: number) => (Math.abs(v) > 0.18 ? v : 0);
      side += live(g.axes[0]);
      ahead -= live(g.axes[1]);
      if (live(g.axes[2]) || live(g.axes[3])) this.turned = time;
      this.yaw -= live(g.axes[2]) * dt * 2.6;
      this.pitch = Math.min(0.9, Math.max(-0.3, this.pitch + live(g.axes[3]) * dt * 1.6));
      if (g.buttons[0]?.pressed && !pad.a) this.leaps = true;
      pad.a = !!g.buttons[0]?.pressed;
      if (g.buttons[10]?.pressed) pad.run = true;
      if (!side && !ahead) pad.run = false;
    } else pad.run = false;
    const size = Math.max(1, Math.hypot(side, ahead));
    [side, ahead] = [side / size, ahead / size];
    // Walking to the side slowly turns the view that way, so nobody has to use the mouse.
    if (time - this.turned > 0.8 && !this.look) this.yaw -= side * dt * 1.5;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const jump = this.leaps;
    this.leaps = false;
    return {
      x: s * ahead - c * side, z: c * ahead + s * side, jump,
      run: this.down.has('ShiftLeft') || this.down.has('ShiftRight') || pad.run || (!!stick && Math.hypot(stick.dx, stick.dy) > REACH * 1.5),
    };
  }
}
