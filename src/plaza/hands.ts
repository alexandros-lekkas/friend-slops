/** The mouse stays free for the boards. The view leans after it, and a drag beside them turns it all the way round. */
import { act } from '../acts';
import { meant, settings } from '../settings';
import { Steering } from '../steering';
import { Thumb } from '../thumbstick';
import type { Push } from './layout';
import { Lean } from './lean';

const free = (e: Event) => !(e.target as HTMLElement | null)?.closest?.('button:not(#star), input, textarea, a, .btn, #code, #settings, #manual, #tidings, #emotes, #patches');
const onStar = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('#star');
const writing = () => !!document.activeElement?.matches('input:not([type=range]), textarea');

export class Hands extends Steering {
  on = false;
  turned = -9;
  /** The title: nobody walks yet, but one may look about. */
  title = false;
  readonly lean = new Lean();
  /** Something is under the cursor that must not slide away. */
  still = false;
  /** Where the mouse is, when it is over the plaza itself. */
  over?: { x: number; y: number };
  private leaps = false;
  /** A finger on the title. */
  private finger = -1;
  private walks = false;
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
    document.documentElement?.addEventListener('pointerleave', () => { this.lean.rest(); this.over = undefined; });
    addEventListener('pointerdown', (e) => {
      if (this.title && e.pointerType === 'touch' && free(e)) {
        this.finger = e.pointerId;
        this.fx = e.clientX;
        this.fy = e.clientY;
      }
      if (!(this.on || this.title) || !free(e)) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (e.button === 0 && e.isPrimary) this.tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else this.tap = undefined;
      if (this.title) return;
      if (e.pointerType === 'touch') this.thumb.land(e);
      else this.thumb.aim(e);
    });
    addEventListener('pointermove', (e) => {
      const { thumb, tap } = this, { look } = thumb;
      if (e.pointerType === 'mouse') {
        this.still = !free(e) || onStar(e);
        this.over = this.still ? undefined : { x: e.clientX, y: e.clientY };
        if (!this.still) this.lean.aim(2 * e.clientX / innerWidth - 1, 2 * e.clientY / innerHeight - 1);
      } else if (e.pointerId === this.finger) {
        this.still = false;
        this.lean.push((e.clientX - this.fx) * 2.4 / innerWidth, (e.clientY - this.fy) * 2 / innerHeight);
        [this.fx, this.fy] = [e.clientX, e.clientY];
      }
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
      if (this.finger === e.pointerId) { this.finger = -1; this.lean.rest(); }
      if (this.tap?.id !== e.pointerId) return;
      this.tap = undefined;
      if (name === 'pointerup' && (this.on || this.title) && free(e) && !onStar(e)) this.point?.(e);
    });
  }

  private fx = 0;
  private fy = 0;
  /** With every picture, before the camera. */
  look(dt: number, sways: boolean, holds: boolean): void {
    this.lean.step(dt, !sways ? 0 : this.walks ? 0.4 : 1, this.still || holds);
  }

  /** Nothing is being dragged. */
  get thumbless(): boolean { return this.thumb.look.id < 0; }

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
    this.walks = !!(x || z);
    return { x, z, run, jump };
  }
}
