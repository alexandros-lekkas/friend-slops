/** What a face says, as numbers: no drawing in here. face.ts shows it, render/moods.ts decides who feels what. */

/**
 * Eyes: width and height against the drawing, `arch` from an oval (0) to a happy bow (1), upper and lower lid from 0 open to
 * 1 shut, `slant` of the lid (above 0 sad, below 0 cross), and where they slide to, in eyes. Brows: `brow` 0 gone to 1 there,
 * how far they go up, `tilt` (above 0 the inner ends go up), and `cock` lifts only the left one. Mouth, in units of half the
 * way between the eyes: half its width, how far it opens up and down, its corners (above 0 up), and `skew` for one corner.
 */
export const NAMES = ['wide', 'tall', 'arch', 'lid', 'low', 'slant', 'dx', 'dy', 'brow', 'raise', 'tilt', 'cock', 'mouth', 'up', 'down', 'smile', 'skew'] as const;
export type Look = Record<(typeof NAMES)[number], number>;
export const REST: Look = { wide: 1, tall: 1, arch: 0, lid: 0, low: 0, slant: 0, dx: 0, dy: 0, brow: 0, raise: 0, tilt: 0, cock: 0, mouth: 0, up: 0, down: 0, smile: 0, skew: 0 };
const face = (l: Partial<Look>): Look => ({ ...REST, ...l });

/** The eyes and lids say it. Brows help where they must, and only what is strong opens the mouth: at rest nobody has either. */
export const FEELINGS = {
  calm: face({}),
  joy: face({ arch: 1 }),
  /** A windfall. */
  glee: face({ arch: 1, wide: 1.06, dy: 0.08, mouth: 0.3, up: 0.02, down: 0.24, smile: 0.16 }),
  dread: face({ wide: 0.92, tall: 1.2, brow: 1, raise: 0.12, tilt: 0.66 }),
  smug: face({ lid: 0.54, low: 0.26 }),
  shock: face({ wide: 1.14, tall: 1.16, mouth: 0.13, up: 0.13, down: 0.17 }),
  sulk: face({ lid: 0.48, slant: -0.6, dy: -0.14 }),
  /** While the ball rolls. */
  tense: face({ lid: 0.2, low: 0.24 }),
  dazed: face({ lid: 0.62, low: 0.3, slant: 0.4 }),
} satisfies Record<string, Look>;
export type FeelingName = keyof typeof FEELINGS;

const { abs, exp, floor, max, min, sin } = Math;
/** Nobody blinks at these. */
const STARES: ReadonlySet<FeelingName> = new Set(['shock']);
const some = (n: number) => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); };

export interface Senses {
  /** What the face goes back to when nothing passing is felt. */
  mood: FeelingName;
  /** How loud they speak, 0 to 1. */
  loud: number;
  /** Where they look, -1 to 1 to their left and up, or nothing in particular. */
  gaze?: { x: number; y: number };
}

export class Feeling {
  readonly now: Look = { ...REST };
  name: FeelingName = 'calm';
  private passing?: FeelingName;
  private left = 0;
  private loud = 0;
  private blink = 0;
  private next: number;
  private turn = 0;

  /** `own` sets apart when people blink and where they glance. */
  constructor(private own: number) { this.next = 1 + some(own) * 3; }

  /** Something that goes over by itself. */
  feel(name: FeelingName, seconds: number): void {
    this.passing = name;
    this.left = seconds;
  }

  update(dt: number, time: number, { mood, loud, gaze }: Senses): Look {
    this.left -= dt;
    if (this.left <= 0) this.passing = undefined;
    const name = (this.name = this.passing ?? mood);
    const want: Look = { ...FEELINGS[name] };
    const t = time + this.own * 1.37;

    // Eyes go to things in jumps. With nothing to see they wander a little.
    const beat = floor(t * 0.7);
    const idle = some(beat) > 0.6 ? { x: some(beat + 7) - 0.5, y: 0.3 * (some(beat + 9) - 0.5) } : { x: 0, y: 0 };
    const to = gaze ?? idle;
    const free = 1 - 0.8 * want.arch;
    want.dx += to.x * 0.44 * free;
    want.dy += to.y * 0.34 * free;
    if (name === 'dread' || name === 'tense') { want.dx += 0.03 * sin(t * 31) * max(0, sin(t * 1.3)); want.smile += 0.07 * sin(t * 19) * max(0, sin(t * 2.1)); }
    if (name === 'dazed') { want.dx += 0.2 * sin(t * 5); want.dy += 0.12 * sin(t * 5 + 1.6); }

    // Lids fall quickly and come up slower. Now and then twice.
    if (time > this.next && this.blink <= 0) {
      this.blink = STARES.has(name) ? 0 : 0.2;
      this.turn++;
      this.next = time + (some(this.turn + this.own) > 0.84 ? 0.32 : 1.8 + some(this.turn * 3 + this.own) * 4.2);
    }
    this.blink = max(0, this.blink - dt);
    const shut = this.blink > 0 ? min(1, min((0.2 - this.blink) / 0.05, this.blink / 0.11)) : 0;

    // The mouth opens as loud as it is heard, over whatever else the face is doing.
    this.loud += (loud - this.loud) * (1 - exp(-(loud > this.loud ? 40 : 20) * dt));
    if (this.loud > 0.04) {
      const round = 0.5 + 0.5 * sin(t * 8.3) * sin(t * 5.1);
      want.mouth = max(want.mouth * 0.85, 0.24 + 0.13 * round);
      want.up = max(want.up * 0.5, 0.02) + this.loud * 0.12;
      want.down = max(want.down * 0.5, 0.02) + this.loud * (0.36 - 0.1 * round);
    }

    const { now } = this;
    // A mouth closes to a line as wide as it was and is gone. It never shrinks to a dot, nor does it grow out of one.
    const line = want.mouth === 0;
    if (line) { want.mouth = now.up + now.down > 0.004 ? now.mouth : 0; want.smile = now.smile; want.skew = now.skew; if (!want.mouth) now.mouth = 0; }
    else if (now.mouth === 0) { now.mouth = want.mouth; now.smile = want.smile; now.skew = want.skew; }
    const calm = name === 'calm';
    const quick = 1 - exp(-(calm ? 6 : 15) * dt);
    const fast = 1 - exp(-(this.loud > 0.04 ? 42 : line ? 14 : 18) * dt);
    const jump = 1 - exp(-26 * dt);
    for (const n of NAMES) {
      const rate = n === 'mouth' || n === 'up' || n === 'down' ? fast : n === 'dx' || n === 'dy' ? jump : quick;
      now[n] += (want[n] - now[n]) * rate;
      if (abs(now[n] - want[n]) < 0.002) now[n] = want[n];
    }
    return shut > 0 ? { ...now, lid: max(now.lid, shut), low: max(now.low, shut * shut) } : now;
  }
}

/** Small on the screen a face has to say more with less: everything it does grows, `k` 0 to 1. */
export function bold(l: Look, k: number): Look {
  if (k <= 0) return l;
  return { ...l, wide: 1 + (l.wide - 1) * (1 + 0.5 * k), tall: 1 + (l.tall - 1) * (1 + 0.5 * k), tilt: l.tilt * (1 + 0.25 * k), mouth: l.mouth * (1 + 0.45 * k), up: l.up * (1 + 0.8 * k), down: l.down * (1 + 0.7 * k) };
}

/** Speech, when all that is known is that somebody talks. */
export const babble = (t: number): number => 0.25 + 0.75 * abs(sin(t * 9.1) * sin(t * 5.7 + 1));
