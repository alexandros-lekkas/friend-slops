import { screen } from '../../screen';
/** Betting on the cloth itself. A tap in a box backs that number, on a line or a corner the numbers that share it. */
import { el } from '../../ui/dom';
import { pin, under } from '../pins';
import { LONG, SPOTS, WIDE, nameOf, next, pickAt } from './layout';
import { BETS, BLACK, RED, REDS, worth } from './rules';

/** The printed bets on the table: the middle, how large, and how high. The scene fills it in. */
export const cloth = { x: 0, y: 0, z: 0, w: 1, d: 1, tall: false, reverse: false };
/** Where the chip for a bet lies in the room. */
export const spotOf = (pick: number): [x: number, z: number] => { const [u, v] = SPOTS[pick]; return [cloth.x + (u / LONG - 0.5) * cloth.w, cloth.z + (v / WIDE - 0.5) * cloth.d]; };
export const colorName = (pick: number) => (pick === 0 ? 'zero' : pick === RED || (pick <= 36 && REDS.has(pick)) ? 'red' : pick === BLACK || pick <= 36 ? 'black' : '');

/** The bet somebody points at, or -1, for the scene to light up. */
export const aim = { pick: -1, covers: [] as number[] };

export class Board {
  /** With the arrow keys the aim stays where it is. */
  keyed = false;
  /** When the panel last said that chips are welcome. */
  ready = -1e9;
  private label = el('div', 'aim');
  private finger = -1;

  /** `more` adds what I already have there. */
  constructor(private put: (pick: number) => void, private back: (pick: number) => void, private more: (pick: number) => string) {
    const canvas = screen.getElementById('view')!;
    this.label.setAttribute('aria-live', 'polite');
    this.label.hidden = true;
    screen.getElementById('hud')!.append(this.label);
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.open || this.finger >= 0) return;
      const pick = this.at(e);
      this.keyed = false;
      this.show(pick);
      if (pick < 0) return;
      e.stopImmediatePropagation();
      if (e.pointerType === 'mouse') return (e.button === 2 ? this.back : this.put)(pick);
      // A finger hides what it points at, so it can slide until the right numbers light up.
      this.finger = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.open || (e.pointerType !== 'mouse' && e.pointerId !== this.finger)) return;
      this.keyed = false;
      this.show(this.at(e));
      canvas.style.cursor = aim.pick < 0 ? '' : 'pointer';
    });
    canvas.addEventListener('pointerleave', () => { if (!this.keyed && this.finger < 0 && this.open) this.show(-1); });
    canvas.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.finger) return;
      const pick = this.at(e);
      this.finger = -1;
      this.show(-1);
      if (this.open && pick >= 0) this.put(pick);
    });
    canvas.addEventListener('pointercancel', (e) => { if (e.pointerId === this.finger) { this.finger = -1; this.show(-1); } });
  }

  get open(): boolean { return performance.now() - this.ready < 300; }
  close(): void {
    if (this.ready < 0) return;
    this.ready = -1e9;
    this.finger = -1;
    this.show(-1);
    screen.getElementById('view')!.style.cursor = '';
  }
  private at(e: PointerEvent): number {
    const p = under(e.clientX, e.clientY, cloth.y);
    return p ? pickAt(((p[0] - cloth.x) / cloth.w + 0.5) * LONG, ((p[1] - cloth.z) / cloth.d + 0.5) * WIDE, e.pointerType === 'touch') : -1;
  }
  private said = '';
  show(pick: number): void {
    aim.pick = pick;
    aim.covers = pick < 0 ? [] : BETS[pick];
    this.label.hidden = pick < 0;
  }
  /** Every picture: the label follows the camera. */
  frame(): void {
    const { pick } = aim;
    if (pick < 0) return;
    const said = `${nameOf(pick)}${pick <= 36 ? ` · ${colorName(pick)}` : ''}|${worth(pick)}×|${this.more(pick)}`;
    if (said !== this.said) {
      this.said = said;
      const [name, pays, mine] = said.split('|');
      this.label.replaceChildren(el('span', '', name), el('b', '', pays), ...(mine ? [el('em', '', mine)] : []));
    }
    const [x, z] = spotOf(pick);
    pin(this.label, x, cloth.y, z, this.finger < 0 ? 26 : 62);
  }
  /** One step with an arrow key, as it looks on the screen. */
  move(code: string): void {
    const [x, y] = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[code]!;
    this.keyed = true;
    const dir = cloth.reverse ? -1 : 1;
    this.show(aim.pick < 0 ? 17 : next(aim.pick, cloth.tall ? y : dir * x, cloth.tall ? -x : dir * y));
  }
}
