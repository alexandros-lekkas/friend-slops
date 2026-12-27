import { Emote, EMOTE_TIME } from '../../../sim/emotes';
import type { Frame } from '../../../render/dress';
import { Acting } from '../../../render/emotes';
import { PoseWriter, C } from '../../../render/motion';
import type { Friend } from '../../../render/company';
import type { FeelingName } from './feelings';
import { C as Table, type Row } from './row';

/** Same bones as outside. The table rig omits the weapon and adds fingers after the elbows. */
export class Gestures extends PoseWriter {
  private acting: Acting;
  emote = 0;
  private remaining = 0;
  private weight = 0;
  private actor?: Friend;

  constructor(f: Frame, key: string) {
    super(f);
    this.acting = new Acting(f, key, false);
  }

  floor(): number { return 0; }

  play(n: number): void {
    if (!EMOTE_TIME[n] || n === Emote.own) return;
    this.emote = this.emote === n && EMOTE_TIME[n] === Infinity ? 0 : n;
    this.remaining = EMOTE_TIME[n];
  }

  get feeling(): FeelingName | undefined {
    switch (this.emote) {
      case Emote.laugh: return 'glee';
      case Emote.facepalm: return 'sulk';
      case Emote.shiver: return 'dread';
      case Emote.hug: case Emote.ride: case Emote.five: case Emote.clap: case Emote.wave: return 'joy';
    }
  }

  place(p: Friend, company: Friend[], dt: number): Friend {
    if ((this.remaining -= dt) <= 0 || p.speed > 0.6) this.emote = 0;
    this.actor = this.acting.duet.step({ ...p, emote: this.emote }, company, dt);
    return this.actor;
  }

  overlay(w: Row, dt: number, now: number, free: boolean): void {
    if (!this.actor) return;
    if (!free) this.emote = 0;
    const p = { ...this.actor, emote: this.emote, lantern: false };
    this.acting.follow(p, dt);
    this.weight += ((this.emote ? 1 : 0) - this.weight) * (1 - Math.exp(-13 * dt));
    if (this.weight < 0.001) return;
    if (this.emote) {
      this.want.set(w.subarray(0, Table.ankle));
      this.want.set(w.subarray(Table.ankle, Table.grip), C.fx);
      this.acting.pose(this, p, now);
    }
    for (let i = 0; i < Table.grip; i++) w[i] += (this.want[i < Table.ankle ? i : i + 3] - w[i]) * this.weight;
    for (const side of [0, 1]) w[Table.grip + side] *= 1 - this.weight;
  }
}
