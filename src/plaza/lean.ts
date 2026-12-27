/** The view leans towards the cursor, so that moving the mouse is enough to look about. Dragging still turns all the way round. */
/** Radians to each side, and up or down. */
export const SIDE = 0.4, TILT = 0.13;
const bend = (n: number) => { const x = Math.max(-1, Math.min(1, n)); return x * (1.5 - 0.5 * x * x); };

export class Lean {
  yaw = 0;
  pitch = 0;
  private x = 0;
  private y = 0;
  /** From -1 to 1 across the window, right and down. */
  aim(x: number, y: number): void { [this.x, this.y] = [bend(x), bend(y)]; }
  /** The cursor has left, or the finger is up: back to the middle. */
  rest(): void { this.x = this.y = 0; }
  /** A finger pushes instead of pointing. */
  push(dx: number, dy: number): void { [this.x, this.y] = [Math.max(-1, Math.min(1, this.x + dx)), Math.max(-1, Math.min(1, this.y + dy))]; }
  /** `much`: 0 leaves the view where it was turned to, and half while keys walk, so that ahead looks like ahead. `still`: something is under the cursor that must not slide away. */
  step(dt: number, much: number, still = false): void {
    if (still && much) return;
    const k = 1 - Math.exp(-3.4 * dt);
    this.yaw += (-this.x * SIDE * much - this.yaw) * k;
    this.pitch += (this.y * TILT * much - this.pitch) * k;
  }
}
