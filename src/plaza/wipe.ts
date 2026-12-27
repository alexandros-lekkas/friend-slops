/** Through a gate and back: a round hole closes over the picture, the place changes behind it, and it opens again. */
const SHUT = 340;
/** Opens by itself after this long, whatever has gone wrong behind it. */
const LONGEST = 9000;
const shutIn = () => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SHUT);

export class Wipe {
  private el = Object.assign(document.createElement('div'), { id: 'wipe', hidden: true });
  private late = 0;
  /** Closed all the way: whatever is behind it may change now. */
  shut = false;
  cue?: (way: 'shut' | 'open') => void;
  constructor() { document.body.append(this.el); }
  get busy(): boolean { return !this.el.hidden; }
  close(color: string, then: () => void): void {
    if (this.busy) return;
    const { el } = this;
    el.style.setProperty('--wipe', color);
    el.hidden = false;
    el.className = '';
    // Once wide open, so that there is something to close.
    void el.offsetWidth;
    el.className = 'shut';
    this.cue?.('shut');
    setTimeout(() => {
      this.shut = true;
      then();
      this.late = window.setTimeout(() => this.open(), LONGEST);
    }, shutIn());
  }
  /** What is behind it is drawn. */
  open(): void {
    if (!this.shut) return;
    this.shut = false;
    clearTimeout(this.late);
    this.el.className = '';
    this.cue?.('open');
    setTimeout(() => { if (!this.shut) this.el.hidden = true; }, shutIn() + 60);
  }
}
