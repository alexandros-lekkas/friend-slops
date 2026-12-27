/** Every sound, made in code. */
import type { Event, World } from './sim/world';
import * as effects from './games/sounds';
import { PLACES } from './sim/room';
import type { Body } from '../party/types';
import { flight } from './flight';
import { tableSounds } from './tablesound';

const sounds: Partial<Record<Event['k'], (sound: Sound, volume: number) => void>> = effects;


export class Sound {
  readonly ctx = new AudioContext();
  readonly out = this.ctx.createGain();
  /** Everything that is not a friend's voice goes through here. */
  private master = this.ctx.createGain();
  private band = this.ctx.createGain();
  private duck = this.ctx.createGain();
  readonly noise: AudioBuffer;
  private tableLoop = effects.tableLoop(this);
  private tables = tableSounds(this);
  private next = 0;
  private beat = 0;

  constructor() {
    const squash = this.ctx.createDynamicsCompressor();
    this.out.connect(squash).connect(this.master).connect(this.ctx.destination);
    this.band.connect(this.duck).connect(squash);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  get volume(): number { return this.out.gain.value; }
  set volume(v: number) { this.out.gain.value = v; }
  set music(v: number) { this.band.gain.value = v * 0.16; }

  get muted(): boolean { return this.master.gain.value === 0; }
  set muted(on: boolean) { this.master.gain.value = on ? 0 : 1; }

  tone(f: number, long: number, loud: number, o: { type?: OscillatorType; to?: number; at?: number; into?: AudioNode; soft?: number } = {}): void {
    const t = this.ctx.currentTime + (o.at ?? 0);
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + long);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + (o.soft ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    osc.connect(g).connect(o.into ?? this.out);
    osc.start(t);
    osc.stop(t + long + 0.02);
  }
  hiss(long: number, loud: number, f: number, o: { type?: BiquadFilterType; at?: number; into?: AudioNode; to?: number } = {}): void {
    const t = this.ctx.currentTime + (o.at ?? 0);
    const src = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    filter.type = o.type ?? 'bandpass';
    filter.frequency.setValueAtTime(f, t);
    if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + long);
    g.gain.setValueAtTime(loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    src.connect(filter).connect(g).connect(o.into ?? this.out);
    src.start(t, Math.random());
    src.stop(t + long);
  }

  click(): void { this.tone(1500, 0.04, 0.1, { type: 'triangle' }); }

  event(e: Event, w: World, poses: Body[], me: number): void {
    const ear = poses[me];
    const from = 'p' in e ? poses[e.p] : undefined;
    const far = ear && from ? Math.hypot(from.x - ear.x, from.z - ear.z) : 0;
    const v = Math.max(0.06, 1 / (1 + far * 0.35));
    switch (e.k) {
      case 'bet': for (let i = 0; i < 3; i++) { this.tone(2600 + Math.random() * 900, 0.05, 0.1 * v, { type: 'triangle', at: i * 0.045 }); this.hiss(0.03, 0.12 * v, 5200, { at: i * 0.045 }); }
        effects.onBet[PLACES[e.s].kind]?.(this, v);
        break;
      case 'net': {
        const net = e.pay - e.stake;
        const big = net > Math.max(100, w.players[e.p].cash) * 0.25;
        if (net > 0) (big ? [523, 659, 784, 1047, 1319, 1568] : [659, 988]).forEach((f, i) => { this.tone(f, 0.35, 0.13 * v, { type: 'triangle', at: i * 0.08 }); this.tone(f * 2, 0.2, 0.05 * v, { at: i * 0.08 }); });
        if (big) {
          for (let i = 0; i < 16; i++) this.tone(2000 + Math.random() * 1800, 0.08, 0.06 * v, { type: 'triangle', at: 0.3 + Math.random() * 0.9 });
          this.hush(1.4);
        }
        if (net < 0) { this.tone(230, 0.28, 0.15 * v, { type: 'triangle', to: 150 }); this.tone(170, 0.45, 0.15 * v, { type: 'triangle', to: 85, at: 0.2 }); }
        break;
      }
      case 'card': this.hiss(0.09, 0.28 * v, 2600, { to: 900 }); break;
      case 'grab': this.tone(700, 0.18, 0.16 * v, { type: 'triangle', to: 1500 }); break;
      case 'bomb': case 'burst': this.hiss(0.9, 0.75 * (e.k === 'bomb' ? v : 0.6), 900, { type: 'lowpass', to: 70 }); this.tone(130, 0.7, 0.45 * (e.k === 'bomb' ? v : 0.6), { to: 32 }); break;
      case 'shove': case 'throw': case 'punch':
        this.hiss(0.15, 0.2 * v, 900, { to: 2600 });
        if (e.k === 'punch' || ('hit' in e && e.hit >= 0)) {
          const at = e.k === 'throw' ? flight(e, w.clock) : 0.05;
          this.tone(190, 0.18, 0.5 * v, { to: 55, at });
          this.hiss(0.08, 0.45 * v, 1500, { at });
          this.tone(520, 0.35, 0.12 * v, { type: 'sawtooth', to: 260, at: at + 0.07, soft: 0.05 });
        }
        break;
      case 'golden': for (let i = 0; i < 14; i++) this.tone([784, 988, 1175, 1568][i % 4], 0.22, 0.1, { type: 'triangle', at: i * 0.07 }); break;
      case 'morning': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 0.13, { type: 'triangle', at: i * 0.13 })); break;
      case 'bell': for (let i = 0; i < 3; i++) for (const h of [1, 2.01, 2.8, 5.2]) this.tone(262 * h, 1.7, 0.13 / h, { at: i * 0.75 }); break;
      case 'night': case 'over': (!w.players.some((p) => p.here && p.short) ? [523, 659, 784, 1047] : [392, 370, 349, 220]).forEach((f, i) => this.tone(f, 0.6, 0.18, { type: 'triangle', at: i * 0.22 })); break;
      default: sounds[e.k]?.(this, v);
    }
  }
  /** The band steps back for a moment. */
  private hush(seconds: number): void {
    const t = this.ctx.currentTime, g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.3, t, 0.05);
    g.setTargetAtTime(1, t + seconds, 0.4);
  }
  step(loud: number): void { this.hiss(0.06, 0.07 * loud, 260, { type: 'lowpass' }); }

  frame(w: World | undefined, ear?: Body): void {
    if (this.ctx.state !== 'running') return;
    this.tableLoop(w, ear);
    this.tables(w, ear);
    this.play(w);
  }

  /** A lazy lounge trio. Faster when time runs out. */
  private play(w?: World): void {
    const left = w?.phase === 'day' ? w.until - w.clock : 99;
    const eighth = 60 / (left < 30 ? 168 : w && w.clock < w.golden ? 140 : 108) / 2;
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.25) {
      const at = this.next - this.ctx.currentTime;
      const chords = [[45, 60, 64, 67, 71], [50, 60, 65, 69, 72], [43, 59, 62, 65, 69], [48, 59, 64, 67, 71], [41, 60, 64, 69, 72], [47, 57, 62, 65, 69], [40, 59, 62, 68, 74], [45, 60, 64, 67, 71]];
      const bar = Math.floor(this.beat / 8) % chords.length, n = this.beat % 8;
      const f = (note: number) => 440 * 2 ** ((note - 69) / 12);
      const chord = chords[bar], nextRoot = chords[(bar + 1) % chords.length][0];
      const lag = n % 2 ? eighth * 0.28 : 0;
      if (n % 2 === 0) { const walk = [chord[0], chord[0] + 7, chord[0] + 12, nextRoot + (nextRoot > chord[0] ? -1 : 1)][n / 2]; this.tone(f(walk), eighth * 2.1, 0.75, { type: 'triangle', at, into: this.band }); }
      if ([1, 4, 7].includes(n) && (bar + n) % 5) for (const note of chord.slice(1)) { this.tone(f(note), 0.8, 0.14, { at: at + lag, into: this.band, soft: 0.01 }); this.tone(f(note) * 2, 0.3, 0.035, { at: at + lag, into: this.band }); }
      this.hiss(n === 2 || n === 6 ? 0.13 : 0.05, n % 2 ? 0.12 : 0.17, 7500, { type: 'highpass', at: at + lag, into: this.band });
      const lead = (this.beat * 7 + bar * 3) % 11;
      if (lead < 3 && Math.floor(this.beat / 64) % 2) this.tone(f(chord[1 + (this.beat % 4)] + 12), 0.4, 0.17, { type: 'triangle', at: at + lag, into: this.band, soft: 0.02 });
      this.next += eighth;
      this.beat++;
    }
  }
}
