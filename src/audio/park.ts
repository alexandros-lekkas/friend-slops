import { SOUNDMAP } from '../plaza/soundmap';
import { clamp01 } from './dsp';
import type { Mixer, Options, Playing } from './mixer';

/** Use the footfalls of the animated body. A late picture, or a change of clothes, cannot leave a queue of steps. */
interface Walker {
  peer: string; room: number; x: number; z: number; speed: number; grounded: boolean;
  actor: { person: { steps: number } };
}
interface Feet { steps: number; grounded: boolean; last: number; seen: number }
const layers = {
  fountain: ['fountain'], jungle: ['jungle', 'drums'], midnight: ['midnight', 'clock'], hammer: ['hammer'],
};
const side = (dx: number, dz: number, yaw: number) =>
  0.68 * (dz * Math.sin(yaw) - dx * Math.cos(yaw)) / Math.max(3, Math.hypot(dx, dz));

export class Park {
  private feet = new Map<string, Feet>();
  private shots = new Set<Playing>();
  private loops = new Map<string, Playing>();
  private frame = 0;
  private next = 0;
  private bird = 0;
  private flags = 0;
  private changed = -1;
  /** Make room for a band on the other side of a gate. */
  music = 1;

  constructor(private mix: Mixer, private band: { plazaStart: number }, private map = SOUNDMAP) {}

  stop(): void {
    if (!this.frame) return;
    for (const v of this.loops.values()) v.stop(0.22);
    for (const v of this.shots) v.stop(0.08);
    this.loops.clear();
    this.shots.clear();
    this.feet.clear();
    this.frame = this.next = 0;
    this.changed = -1;
    this.music = 1;
  }

  private play(name: string, opts: Options = {}): void {
    const v = this.mix.play(name, opts);
    if (v) this.shots.add(v);
  }

  update(list: readonly Walker[], me: number, yaw: number, title: boolean): void {
    const mine = list[me];
    if (!this.mix.live || !mine || mine.room) return this.stop();
    const { now } = this.mix;
    this.frame++;
    if (this.frame === 1) {
      this.bird = now + 1.2;
      this.flags = now + 3.6;
    }
    if (now >= this.next) {
      this.next = now + 0.08;
      for (const v of this.shots) if (v.over) this.shots.delete(v);
      this.air(mine, yaw);
    }
    if (title) { this.feet.clear(); return; }

    let joined = false, left = false;
    for (const w of list) {
      if (w.room) continue;
      const steps = w.actor.person.steps, old = this.feet.get(w.peer);
      if (!old) {
        if (w !== mine) joined = true;
        this.feet.set(w.peer, { steps, grounded: w.grounded, last: -1, seen: this.frame });
        continue;
      }
      old.seen = this.frame;
      if (old.steps === steps && old.grounded === w.grounded) continue;
      const jump = old.grounded !== w.grounded;
      const step = steps > old.steps && w.grounded && w.speed > 0.45 && now - old.last > 0.13;
      old.steps = steps;
      old.grounded = w.grounded;
      if (!jump && !step) continue;
      old.last = now;
      const dx = w.x - mine.x, dz = w.z - mine.z;
      const gain = w === mine ? 1 : 0.4 * clamp01(1 - Math.hypot(dx, dz) / 10);
      if (!gain) continue;
      // Keep the nearest two moving friends. Everybody can jump together without drowning out the band.
      if (w !== mine && list.length > 3) {
        const d = dx * dx + dz * dz;
        let nearer = 0;
        for (const other of list) {
          if (other === mine || other === w || other.room || (other.grounded && other.speed < 0.45)) continue;
          const away = (other.x - mine.x) ** 2 + (other.z - mine.z) ** 2;
          if (away < d || (away === d && other.peer < w.peer)) nearer++;
        }
        if (nearer >= 2) continue;
      }
      const pan = w === mine ? (steps % 2 ? 0.08 : -0.08) : side(dx, dz, yaw);
      if (jump) this.play(w.grounded ? 'plaza-land' : 'plaza-hop', { gain, pan, rate: 0.94 + Math.random() * 0.12 });
      if (!w.grounded) continue;
      const surface = this.map.surface(w.x, w.z);
      const strength = jump ? 1.04 : (steps % 2 ? 0.63 : 0.87) * (w.speed > 5 ? 1.1 : 1);
      this.play(surface === 'stone' ? 'step-stone' : `plaza-step-${surface}`, { gain: gain * strength * (surface === 'water' ? 0.75 : 1), pan, rate: (jump ? 0.86 : 1.04) + Math.random() * 0.12 });
    }
    for (const [id, feet] of this.feet) if (feet.seen !== this.frame) {
      this.feet.delete(id);
      left = true;
    }
    // One sound even if a whole group arrives together. No roll call on first entering.
    if ((joined || left) && this.frame > 1 && now - this.changed > 0.35) {
      this.play(joined ? 'plaza-join' : 'plaza-leave');
      this.changed = now;
    }
  }

  private air(me: Walker, yaw: number): void {
    const { now } = this.mix;
    if (now >= this.bird) {
      this.play('plaza-bird', { pan: Math.random() * 1.4 - 0.7, rate: 0.85 + Math.random() * 0.35 });
      this.bird = now + 5 + Math.random() * 8;
      this.flags = Math.max(this.flags, now + 1.6);
    }
    if (now >= this.flags) {
      this.play('plaza-flags', { pan: Math.random() - 0.5, rate: 0.8 + Math.random() * 0.4 });
      this.flags = now + 6 + Math.random() * 7;
      this.bird = Math.max(this.bird, now + 2);
    }
    this.loop('fair', 1, -0.12, now);
    this.music = 1;
    // One copy of each sound, even for a stream with many bends or a row of building sites.
    const hear = new Map<string, { gain: number; pan: number }>();
    for (const { sound, at, near, far } of this.map.sources) {
      const dx = at[0] - me.x, dz = at[1] - me.z;
      const t = clamp01((far - Math.hypot(dx, dz)) / (far - near));
      const gain = t * t * (3 - 2 * t);
      if (gain > (hear.get(sound)?.gain ?? 0.01)) hear.set(sound, { gain, pan: side(dx, dz, yaw) });
    }
    for (const sound of Object.keys(layers) as (keyof typeof layers)[]) {
      const { gain = 0, pan = 0 } = hear.get(sound) ?? {};
      for (const name of layers[sound]) {
        const band = name === 'drums' || name === 'midnight';
        this.loop(name, gain, pan, band ? now - this.band.plazaStart + 8 : now, band);
        if (band) this.music = Math.min(this.music, 1 - (name === 'drums' ? 0.36 : 0.46) * gain);
      }
    }
  }

  private loop(name: string, gain: number, pan: number, from: number, band = false): void {
    const voice = this.loops.get(name);
    if (!gain) {
      voice?.stop(0.32);
      this.loops.delete(name);
    } else if (!voice || voice.over) {
      const v = this.mix.play('plaza-' + name, { gain, pan, from, fadeIn: 0.45, bus: band ? 'music' : 'body' });
      if (v) this.loops.set(name, v);
    } else {
      voice.fade(gain, 0.25);
      voice.balance(pan);
    }
  }
}
