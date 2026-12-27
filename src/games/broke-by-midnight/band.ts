/** A lounge trio: a bass that walks, a vibraphone and brushes. The harmony goes round, but no chorus is played like the last. */
import { BASSES, VIBES } from '../../audio/casino';
import type { Sound } from './audio';

/** Root, and three notes for the left mallets. Thirty-two bars, AABA. */
type Chord = readonly [root: number, ...voicing: number[]];
const D: Chord = [38, 61, 64, 66], B7: Chord = [35, 60, 63, 69], Em: Chord = [40, 62, 66, 67], A7: Chord = [45, 61, 66, 67];
const Fsm: Chord = [42, 61, 64, 69], G: Chord = [43, 62, 66, 71], Gm: Chord = [43, 62, 64, 70], E9: Chord = [40, 62, 66, 68], Bm: Chord = [35, 62, 66, 69];
const A = [D, B7, Em, A7, Fsm, B7, Em, A7], LAST = [D, B7, Em, A7, Bm, E9, A7, D];
const FORM = [...A, ...LAST, G, Gm, Fsm, B7, E9, E9, Em, A7, ...LAST];
/** Which eighths the mallets fall on. */
const COMPS = [[1, 4], [3], [1, 6], [0, 3], [4, 7], [2], []];
/** What fits over all of it, for the right hand. */
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81];
const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const nearest = (bars: readonly number[], n: number) => bars.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));

interface Lick { on: number[]; way: number[] }
const lick = (): Lick => {
  const on = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(() => Math.random() < 0.42).slice(0, 5);
  return { on, way: on.map(() => any([-1, 1, 1, -2, 2, 0])) };
};

export class Band {
  private next = 0;
  private beat = 0;
  private bass = 38;
  private comp: number[] = [];
  private lick = lick();
  private at = 4;

  constructor(private sound: Sound) {}

  private note(kind: 'bass' | 'vibe', n: number, gain: number, at: number): void {
    const from = nearest(kind === 'bass' ? BASSES : VIBES, n);
    this.sound.play(`casino-${kind}-${from}`, { band: true, rate: 2 ** ((n - from) / 12), gain: gain * (0.88 + Math.random() * 0.24), at, vary: 0 });
  }

  /** `pace` is beats a minute. `hush` leaves only the bass and the brushes, for when there is something to listen for. */
  update(now: number, pace: number, hush: boolean): void {
    const eighth = 30 / pace;
    // After a while in another tab, go on from here.
    if (this.next < now) this.next = now + 0.05;
    for (; this.next < now + 0.25; this.next += eighth) this.step(this.next - now, eighth, hush);
  }

  private step(when: number, eighth: number, hush: boolean): void {
    const bar = Math.floor(this.beat / 8), n = this.beat++ % 8, chorus = Math.floor(bar / 32), [root, ...voicing] = FORM[bar % 32];
    const at = when + (n % 2 ? eighth * 0.3 : 0) + Math.random() * 0.012;
    // The last bar of every eight: the bass stops on one and the brushes turn round.
    const turn = bar % 8 === 7;
    if (n % 2 === 0 && !(turn && n > 1 && n < 6)) {
      const [to] = FORM[(bar + 1) % 32], tones = [root, root + 7, root + 12, root - 5, voicing[0] - 24].filter((t) => t > 32 && t < 53 && t !== this.bass);
      this.bass = n === 0 ? root : n === 6 ? to + any([-1, 1, 2]) : tones.reduce((a, b) => (Math.abs(b - this.bass) + Math.random() * 6 < Math.abs(a - this.bass) ? b : a));
      this.note('bass', this.bass, n === 0 ? 1 : 0.84, at);
    }
    if (n === 2 || n === 6) this.sound.play('casino-brush', { band: true, at, gain: 0.8 + Math.random() * 0.3 });
    else if (turn && n > 2) this.sound.play('casino-brush', { band: true, at, gain: 0.5, rate: 1.1 });
    if (n % 2 === 0 || (n === 3 || n === 7) && Math.random() < 0.6) this.sound.play('casino-ride', { band: true, at, gain: n % 4 === 2 ? 0.9 : 0.6 });
    if (hush) return;
    if (n === 0) { const was = this.comp; do this.comp = any(COMPS); while (this.comp === was); }
    if (this.comp.includes(n)) for (const [i, v] of voicing.entries()) this.note('vibe', v, 0.55, at + i * 0.008);
    // Four bars with something to say and four without. Every third time round nobody plays a tune at all.
    if (chorus % 3 === 2 || bar % 8 > 3) return;
    if (bar % 8 === 0 && n === 0) { this.lick = lick(); this.at = 2 + Math.floor(Math.random() * 5); }
    const i = this.lick.on.indexOf((bar % 2) * 8 + n);
    if (i < 0) return;
    this.at = Math.max(0, Math.min(SCALE.length - 1, this.at + this.lick.way[i] * (bar % 4 > 1 ? -1 : 1)));
    // Over the minor fourth and the sevenths a note of the chord is safer.
    const note = SCALE[this.at], clash = voicing.some((v) => Math.abs(v - note) % 12 === 1);
    this.note('vibe', clash ? voicing[i % 3] + 12 : note, 0.9, at);
  }
}
