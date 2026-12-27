/** The casino's own speakers. What sounds is made by the shared worker (src/audio/casino.ts); the end of the chain is shared as well. */
import { caption } from '../../captions';
import { desk, felt } from '../../audio/desk';
import { Band } from './band';
import { hear } from './games/sounds';
import type { Body } from '../party/types';
import type { Event, World } from './sim/world';
import { tableSounds } from './tablesound';

export interface Play {
  gain?: number;
  rate?: number;
  /** Seconds from now. */
  at?: number;
  /** How far the pitch strays each time, as a share. */
  vary?: number;
  /** Nothing much above this many hertz. */
  dull?: number;
  band?: boolean;
}
export type Pieces = (name: string) => AudioBuffer | undefined;
interface Way { into: AudioNode; move(x: number, z: number): void }

/** Right beside you, and where nothing is heard any more, in metres. */
const NEAR = 2.2, FAR = 22;
/** How loud a thing is that many metres away. */
export function reach(far: number): number {
  const edge = Math.min(1, Math.max(0, (FAR - far) / (FAR * 0.35)));
  return (NEAR / Math.max(NEAR, far)) ** 1.15 * edge * edge * (3 - 2 * edge);
}

export class Sound {
  readonly ctx = new AudioContext();
  readonly noise: AudioBuffer;
  private table: GainNode;
  private band: GainNode;
  private vibes: StereoPannerNode;
  private brushes: StereoPannerNode;
  private duck: GainNode;
  private below: GainNode;
  private master: GainNode;
  private live = new Map<AudioBufferSourceNode, GainNode>();
  private ear?: Body;
  /** Where whatever is played now comes from. */
  private here?: AudioNode;
  private trio = new Band(this);
  private tables = tableSounds(this);
  private room = 1;

  constructor(private pieces: Pieces = () => undefined, private small = false) {
    const { ctx } = this;
    const { into, below, out } = desk(ctx, small);
    const gain = (v = 1) => new GainNode(ctx, { gain: v });
    this.master = gain(0);
    this.table = gain(0);
    this.band = gain(0);
    this.duck = gain();
    this.below = below;
    out.connect(this.master).connect(ctx.destination);
    this.table.connect(into);
    this.band.connect(this.duck).connect(into);
    this.vibes = new StereoPannerNode(ctx, { pan: -0.36 });
    this.brushes = new StereoPannerNode(ctx, { pan: 0.27 });
    this.brushes.connect(this.band);
    if (!small) {
      // A single dark reflection from the wall opposite the mallets.
      this.vibes.connect(new DelayNode(ctx, { delayTime: 0.048 }))
        .connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600, Q: 0.6 }))
        .connect(new StereoPannerNode(ctx, { pan: 0.72 })).connect(gain(0.16)).connect(this.band);
    }
    this.vibes.connect(this.band);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  private to(p: AudioParam, v: number, seconds: number): void { p.setTargetAtTime(v, this.ctx.currentTime, seconds / 3); }
  /** Nothing may be started on a stopped clock, or it would all come out at once later. */
  get running(): boolean { return this.ctx.state === 'running'; }

  /** What people chose, each from 0 to 1. */
  levels(effects: number, music: number): void {
    this.to(this.table.gain, felt(effects), 0.09);
    // As loud as the music of the island, so that steps and cards stay above it.
    this.to(this.band.gain, 1.15 * felt(music), 0.09);
  }
  /** Browsers allow sound only from a touch or a key, and may take it away again. */
  wake(): void {
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') void this.ctx.resume().catch(() => undefined);
    this.to(this.master.gain, 1, 0.2);
  }
  /** Out of sight. The clock stops, so nothing is left over for later. */
  rest(): void {
    if (this.ctx.state === 'running') void this.ctx.suspend().catch(() => undefined);
  }
  /** Voice chat: everything steps back while a friend speaks, and the band a little more. 1 is normal. */
  dip(to: number): void {
    const long = to < this.room ? 0.15 : 0.6;
    this.room = to;
    this.to(this.below.gain, to, long);
    this.to(this.duck.gain, this.quiet, long);
  }
  private get quiet(): number { return this.room < 0.8 ? 0.75 : 1; }

  /** Lets go of everything that was started for this round, the band's notes as well. */
  clear(seconds = 0.12): void {
    const { currentTime: now } = this.ctx;
    for (const [src, g] of this.live) { this.to(g.gain, 0, seconds * 0.7); src.stop(now + seconds); }
    this.live.clear();
  }
  /** Leaving: a short way down, then the clock is given back. */
  close(): void {
    clearInterval(this.beat);
    this.to(this.master.gain, 0, 0.09);
    this.clear();
    setTimeout(() => { if (this.ctx.state !== 'closed') void this.ctx.close(); }, 200);
  }

  private signSpot = { gain: 1, pan: 0 };

  play(name: string, { gain = 1, rate = 1, at = 0, vary = 0.05, dull = 0, band = false }: Play = {}): void {
    if (!band && gain * this.signSpot.gain >= 0.02) caption(`casino-${name}`, this.signSpot.pan);
    if (!this.running || gain < 0.01) return;
    // A full room of eight must not choke a phone.
    if (!band && this.live.size > (this.small ? 26 : 48)) return;
    const buffer = this.pieces(name);
    if (!buffer) return;
    const { ctx } = this, start = ctx.currentTime + at;
    const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate * (1 + (Math.random() * 2 - 1) * vary) });
    const g = new GainNode(ctx, { gain: gain * (band ? 1 : 0.9 + Math.random() * 0.2) });
    const low = dull ? new BiquadFilterNode(ctx, { type: 'lowpass', frequency: dull, Q: 0.4 }) : undefined;
    let into = this.here ?? this.table;
    if (band) {
      into = this.band;
      if (name.startsWith('casino-vibe-')) into = this.vibes;
      if (name === 'casino-brush' || name === 'casino-ride') into = this.brushes;
    }
    (low ? src.connect(low) : src).connect(g).connect(into);
    this.live.set(src, g);
    src.onended = () => { this.live.delete(src); g.disconnect(); };
    src.start(start);
  }

  /** A place in the room for something that goes on and may move. */
  way(): Way {
    const { ctx } = this;
    const into = new GainNode(ctx, { gain: 0 }), low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 15000, Q: 0.4 }), pan = new StereoPannerNode(ctx);
    into.connect(low).connect(pan).connect(this.table);
    return { into, move: (x, z) => { const h = this.from(x, z); this.to(into.gain, h.gain, 0.15); this.to(low.frequency, h.tune, 0.15); this.to(pan.pan, h.pan, 0.15); } };
  }
  private from(x: number, z: number): { gain: number; tune: number; pan: number } {
    const { ear } = this;
    if (!ear) return { gain: 1, tune: 15000, pan: 0 };
    const dx = x - ear.x, dz = z - ear.z, far = Math.hypot(dx, dz);
    const side = far < 0.4 ? 0 : (-dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / far;
    return { gain: reach(far), tune: 15000 / (1 + (far / 9) ** 1.9), pan: 0.7 * side * Math.min(1, far / 3) };
  }
  /** All that `does` plays comes from one spot in the room. */
  at(x: number, z: number, does: () => void): void {
    const h = this.from(x, z);
    if (h.gain < 0.02) return;
    const previous = this.signSpot;
    this.signSpot = h;
    if (!this.running) { try { does(); } finally { this.signSpot = previous; } return; }
    const { ctx } = this;
    const into = new GainNode(ctx, { gain: h.gain });
    into.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: h.tune, Q: 0.4 })).connect(new StereoPannerNode(ctx, { pan: h.pan })).connect(this.table);
    const was = this.here;
    this.here = into;
    try { does(); } finally { this.here = was; this.signSpot = previous; }
  }

  /** The same button as on every menu inside a game. */
  click(): void {
    // A button that also acts is still one press.
    if (this.ctx.currentTime - this.pressed < 0.05) return;
    this.pressed = this.ctx.currentTime;
    this.play('click', { vary: 0.02 });
  }
  private pressed = -1;

  event(e: Event, w: World, poses: Body[], me: number): void {
    this.ear = poses[me];
    hear(this, e, w, poses, me);
  }

  /** The band steps back for a moment. */
  hush(seconds: number): void {
    const t = this.ctx.currentTime, g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.3 * this.quiet, t, 0.05);
    g.setTargetAtTime(this.quiet, t + seconds, 0.4);
  }

  private tempo: [pace: number, hush: boolean] = [112, false];
  /** Also while the pictures stutter: the band must not trip over a slow one. */
  private beat = setInterval(() => this.keep(), 120);
  private keep(): void { if (this.running) this.trio.update(this.ctx.currentTime, ...this.tempo); }

  frame(w?: World, poses: Body[] = [], me = 0): void {
    if (!this.running) return;
    this.ear = poses[me];
    this.tables(w, poses, me);
    const left = w?.phase === 'day' ? w.until - w.clock : 99;
    // The faster it gets the less is played, so that the clock and the shark can be heard.
    this.tempo = [left < 30 ? 150 : w && w.phase === 'day' && w.clock < w.golden ? 132 : 112, left < 30 || w?.phase === 'last' || w?.phase === 'final'];
    this.keep();
  }
}
