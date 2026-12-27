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
// Two-bar phrases for the right mallet. Zero gives the previous strike room to ring.
const CALL = [0, 69, 0, 0, 73, 71, 0, 66, 0, 0, 69, 0, 0, 66, 63, 0];
const ANSWER = [67, 0, 71, 0, 74, 0, 0, 0, 0, 73, 0, 69, 0, 0, 67, 0];
const BRIDGE = [0, 71, 0, 0, 74, 0, 78, 0, 0, 76, 0, 0, 74, 70, 0, 0];
const RETURN = [0, 69, 0, 0, 73, 71, 0, 67, 66, 0, 0, 0, 0, 0, 0, 0];
const TAG = [71, 0, 0, 66, 69, 0, 0, 0, 68, 0, 0, 0, 0, 71, 0, 0];
const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const nearest = (bars: readonly number[], n: number) => bars.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));

export class Band {
  private next = 0;
  private beat = 0;
  private bass = 38;
  private comp = 0;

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
    if (hush) return;
    if (n % 2 === 0 || (n === 3 || n === 7) && Math.random() < 0.6) this.sound.play('casino-ride', { band: true, at, gain: n % 4 === 2 ? 0.9 : 0.6 });
    if (n === 0) this.comp = (this.comp + 1 + Math.floor(Math.random() * (COMPS.length - 1))) % COMPS.length;
    const phrase = this.phrase(bar % 32, chorus);
    const melody = phrase?.[(bar % 2) * 8 + n];
    if (COMPS[this.comp].includes(n)) {
      for (const [i, v] of voicing.entries()) if (v !== melody) this.note('vibe', v, melody ? 0.34 : 0.46, at + 0.01 + i * 0.008);
    }
    if (melody) this.note('vibe', melody, n % 2 ? 0.88 : 1, at + 0.016);
  }

  private phrase(bar: number, chorus: number): number[] | undefined {
    // On later choruses leave the answer to the bass, or add a tag in the turnaround.
    const section = Math.floor(bar / 8), pair = Math.floor(bar % 8 / 2);
    if (pair === 0) return section === 2 ? BRIDGE : CALL;
    if (bar >= 30) return RETURN;
    if (pair === 1 && section !== 2 && (chorus + section) % 3 !== 2) return ANSWER;
    if (pair === 2 && section % 2 && chorus % 2) return TAG;
  }
}
