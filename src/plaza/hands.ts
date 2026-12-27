/** The mouse stays free for the boards. Drag beside them to look around. */
import { act } from '../acts';
import { meant, settings } from '../settings';
import { Steering } from '../steering';
import { Thumb } from '../thumbstick';
import type { Push } from './layout';

const free = (e: Event) => !(e.target as HTMLElement | null)?.closest?.('button, input, textarea, a, .btn, #code, #settings, #manual, #tidings, #emotes');
const writing = () => !!document.activeElement?.matches('input:not([type=range]), textarea');

export class Hands extends Steering {
  on = false;
  turned = -9;
  private leaps = false;
  private tap?: { id: number; x: number; y: number };
  point?: (e: PointerEvent) => void;
  private thumb = new Thumb(Object.assign(document.createElement('div'), { id: 'knob', innerHTML: '<i></i>' }));

  constructor() {
    super();
    this.yaw = Math.PI;
    const jump = Object.assign(document.createElement('button'), { id: 'hop', type: 'button', className: 'btn round', ariaLabel: 'Jump', innerHTML: act('jump')! });
    jump.onpointerdown = (e) => {
      if (!this.on) return;
      jump.setPointerCapture(e.pointerId);
      this.down.add('Jump');
      this.leaps = true;
    };
    jump.onlostpointercapture = () => this.down.delete('Jump');
    document.body.append(this.thumb.base, jump);
    addEventListener('keydown', (e) => {
      if (!this.on || writing() || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = meant(e);
      if (!/^(Key[WASD]|Arrow.*|Space|Shift.*)$/.test(key)) return;
      if (key === 'Space' && !e.repeat) this.leaps = true;
      this.down.add(key);
      if (!key.startsWith('Shift')) {
        (document.activeElement as HTMLElement | null)?.blur?.();
        e.preventDefault();
      }
    });
    addEventListener('keyup', (e) => this.down.delete(meant(e)));
    addEventListener('blur', () => this.let());
    addEventListener('pointerdown', (e) => {
      if (!this.on || !free(e)) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (e.button === 0 && e.isPrimary) this.tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else this.tap = undefined;
      if (e.pointerType === 'touch') this.thumb.land(e);
      else this.thumb.aim(e);
    });
    addEventListener('pointermove', (e) => {
      const { thumb, tap } = this, { look } = thumb;
      if (tap?.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) this.tap = undefined;
      if (e.pointerType === 'touch') thumb.move(this, e, settings.finger);
      else if (look.id === e.pointerId) {
        this.mouse(e.clientX - look.x, e.clientY - look.y);
        [look.x, look.y] = [e.clientX, e.clientY];
      }
      if (look.id === e.pointerId) this.turned = performance.now() / 1000;
    });
    for (const name of ['pointerup', 'pointercancel'] as const) addEventListener(name, (e) => {
      this.thumb.release(e.pointerId);
      if (this.tap?.id !== e.pointerId) return;
      this.tap = undefined;
      if (name === 'pointerup' && this.on && free(e)) this.point?.(e);
    });
  }

  let(): void {
    this.tap = undefined;
    this.down.clear();
    this.leaps = false;
    this.pad(undefined, 0, 0);
    this.thumb.release();
  }

  read(dt: number, time: number): Push {
    if (!this.on) this.let();
    const follow = time - this.turned > 0.8 && this.thumb.look.id < 0 ? dt * 1.5 : 0;
    const { mx: x, mz: z, sprint: run, jump: held } = this.direction(this.thumb.stick, follow);
    const jump = this.leaps || held;
    this.leaps = false;
    return { x, z, run, jump };
  }
}
