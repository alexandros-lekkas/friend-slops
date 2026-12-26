import { clamp } from './sim/exact';

/** The painted ring is 60 CSS px in radius. Leave another 24 px (6.35 CSS mm)
 * to start running, and let a returning thumb walk just before it reaches the rim. */
const RIM = 60;
const RUN = RIM + 24;
const WALK = RIM + 6;
/** Leave a fingertip beyond the run threshold, even after sliding the base. */
const ROOM = RUN + 12;

/** Slow for aiming, quick for turning round. Ignore small rolls on a button. */
function swipe(hands: { yaw: number; tilt(by: number): void }, look: { x: number; y: number; time: number; slack: number }, e: PointerEvent, sense: number): void {
  const dx = e.clientX - look.x;
  const dy = e.clientY - look.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= look.slack) return;
  // Keep the rest of the first swipe, even when it arrives in one event.
  const share = 1 - look.slack / distance;
  const gap = Math.max(4, e.timeStamp - look.time);
  Object.assign(look, { x: e.clientX, y: e.clientY, time: e.timeStamp, slack: 0 });
  const rate = (0.0046 + 0.0024 * Math.min(1, distance / gap / 0.9)) * sense * share;
  hands.yaw -= dx * rate;
  hands.tilt(dy * rate * 0.8);
}

/** The left thumb's ring, in CSS pixels. */
export class Thumb {
  readonly stick = { x: 0, y: 0, run: false };
  private walk = { id: -1, x: 0, y: 0, size: 1, ready: false };
  mayRun = true;
  constructor(readonly base: HTMLElement) {}
  look = { id: -1, x: 0, y: 0, time: 0, slack: 0 };

  aim(e: PointerEvent, slack = 0): void {
    if (this.look.id < 0) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, slack };
  }

  move(hands: Parameters<typeof swipe>[0], e: PointerEvent, sense: number): void {
    if (e.pointerId === this.walk.id) this.steer(e.clientX, e.clientY);
    else if (e.pointerId === this.look.id) swipe(hands, this.look, e, sense);
  }

  land(e: PointerEvent): void {
    const tall = innerHeight > innerWidth;
    if (this.walk.id >= 0 || e.clientX >= innerWidth * (tall ? 0.5 : 0.42) || e.clientY <= innerHeight * (tall ? 0.4 : 0.25)) return this.aim(e);
    // Keep the full stroke available even at the bottom corners. Match the tablet scale in touch.css.
    const size = Math.min(innerWidth, innerHeight) >= 700 ? 1.3 : 1;
    const room = ROOM * size;
    const x = clamp(e.clientX, room, innerWidth - room);
    const y = clamp(e.clientY, room, innerHeight - room);
    // A landing outside the ring cannot count as a push. Pick the stick up inside it first.
    const ready = Math.hypot(e.clientX - x, e.clientY - y) <= RIM * size;
    // The ring stays on screen, but a push starts where the finger actually landed.
    this.walk = { id: e.pointerId, x: ready ? e.clientX : x, y: ready ? e.clientY : y, size, ready };
    this.base.classList.add('on');
    this.base.style.left = `${x}px`;
    this.base.style.top = `${y}px`;
    this.base.style.bottom = 'auto';
  }

  private steer(px: number, py: number): void {
    const { walk, base, stick } = this;
    const dx = px - walk.x, dy = py - walk.y;
    const distance = Math.hypot(dx, dy);
    const ux = dx / (distance || 1), uy = dy / (distance || 1);
    const room = ROOM * walk.size;
    // Along a short stroke towards an edge, still reach a run. Keep small slips neutral.
    const edge = (inset: number) => Math.min(
      ux ? ((ux > 0 ? innerWidth - inset : inset) - walk.x) / ux : Infinity,
      uy ? ((uy > 0 ? innerHeight - inset : inset) - walk.y) / uy : Infinity);
    const available = Math.min(room, edge(0));
    const far = distance <= 12 * walk.size || available === room ? distance / walk.size
      : 12 + (distance - 12 * walk.size) * (ROOM - 12) / Math.max(1, available - 12 * walk.size);
    if (!walk.ready && far > RIM) return;
    walk.ready = true;
    // Keep the old walking curve, including full walking speed before the rim.
    const pull = clamp((far / 54 - 0.12) / 0.6, 0, 1);
    const run = this.mayRun && far >= (stick.run ? WALK : RUN);
    if (run && !stick.run) navigator.vibrate?.(10);
    Object.assign(stick, { x: ux * pull, y: uy * pull, run });
    base.classList.toggle('run', run);

    // Follow a long swipe so turning back is quick. Leave room to run the other way too.
    if (distance > room) {
      // Slide along the stroke, never sideways when one axis meets the screen edge.
      const slide = Math.max(0, Math.min(distance - room, edge(room)));
      walk.x += ux * slide;
      walk.y += uy * slide;
      base.style.left = `${clamp(walk.x, room, innerWidth - room)}px`;
      base.style.top = `${clamp(walk.y, room, innerHeight - room)}px`;
    }
    const out = Math.min(far, RUN) * walk.size;
    base.style.setProperty('--x', `${ux * out}px`);
    base.style.setProperty('--y', `${uy * out}px`);
  }

  release(id?: number): void {
    if (id === undefined || id === this.look.id) this.look.id = -1;
    if (this.walk.id < 0 || (id !== undefined && id !== this.walk.id)) return;
    this.walk.id = -1;
    Object.assign(this.stick, { x: 0, y: 0, run: false });
    this.base.classList.remove('on', 'run');
    this.base.removeAttribute('style');
  }
}
