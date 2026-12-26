/** The sounds that follow something moving: the roulette ball, the horses and the money wheel. */
import type { Sound } from './audio';
import type { Body } from './party/types';
import type { World } from './sim/world';
import { PLACES, TRACK, type Kind } from './sim/room';
import { HORSES, RACE, horseAt } from './games/horses/rules';
import { ballAt } from './games/roulette/ball';
import { MONEY_SPIN, MONEY_WHEEL } from './games/wheel/rules';

const seat = (kind: Kind) => PLACES.findIndex((p) => p.kind === kind);

/** Pegs the money wheel has passed after u of its spin. */
export const wheelPegs = (u: number) => Math.floor((1 - (1 - u) ** 3) * 5 * MONEY_WHEEL.length);

/** One place in the room. It fades with distance and comes from its side. */
class Spot {
  readonly into: GainNode;
  private pan: StereoPannerNode;
  constructor(private sound: Sound) {
    this.into = sound.ctx.createGain();
    this.into.gain.value = 0;
    this.pan = sound.ctx.createStereoPanner();
    this.into.connect(this.pan).connect(sound.out);
  }
  move(ear: Body | undefined, x: number, z: number): void {
    const now = this.sound.ctx.currentTime;
    const dx = x - (ear?.x ?? x), dz = z - (ear?.z ?? z);
    const far = Math.hypot(dx, dz);
    this.into.gain.setTargetAtTime(far > 16 ? 0 : 1 / (1 + (far * 0.35) ** 1.5), now, 0.05);
    this.pan.pan.setTargetAtTime(!ear || far < 0.5 ? 0 : (0.7 * (-dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw))) / far, now, 0.05);
  }
}

export function tableSounds(sound: Sound): (w?: World, ear?: Body) => void {
  const at = { roulette: seat('roulette'), horses: seat('horses'), wheel: seat('wheel') };
  const spots = { roulette: new Spot(sound), horses: new Spot(sound), wheel: new Spot(sound) };
  const passed = { roulette: 0, horses: 0, wheel: 0 };
  let roll: { gain: GainNode; tone: BiquadFilterNode } | undefined;
  /** True when the count went up since the last frame. A new round starts counting quietly. */
  const next = (k: Kind & keyof typeof passed, n: number) => {
    const went = n > passed[k];
    passed[k] = n;
    return went;
  };
  const rolling = () => {
    if (roll) return roll;
    const { ctx } = sound;
    const src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = sound.noise;
    src.loop = true;
    tone.type = 'bandpass';
    tone.Q.value = 2.5;
    gain.gain.value = 0;
    src.connect(tone).connect(gain).connect(spots.roulette.into);
    src.start();
    return (roll = { gain, tone });
  };

  return (w, ear) => {
    if (!w) return;
    const now = sound.ctx.currentTime;

    const r = w.tables[at.roulette], place = PLACES[at.roulette];
    const ball = r.phase === 'run' ? ballAt(r.since, r.result[0], w.clock) : undefined;
    if (ball && ball.fall < 1) {
      spots.roulette.move(ear, place.x - 1.22, place.z);
      const { gain, tone } = rolling();
      // It hums round the rim, lower and lower, then drops and knocks from pocket to pocket.
      tone.frequency.setTargetAtTime(500 + ball.speed * 1500, now, 0.05);
      gain.gain.setTargetAtTime((0.2 + ball.speed * 0.55) * Math.max(0, 1 - ball.fall / 0.5), now, 0.05);
      if (next('roulette', ball.knocks)) sound.tone(1700 + Math.random() * 500, 0.04, 0.16 + 0.16 * ball.fall, { type: 'triangle', into: spots.roulette.into });
    } else {
      roll?.gain.gain.setTargetAtTime(0, now, 0.03);
      if (passed.roulette && r.phase !== 'open') {
        sound.tone(620, 0.1, 0.4, { type: 'triangle', to: 380, into: spots.roulette.into });
        sound.hiss(0.05, 0.4, 2600, { into: spots.roulette.into });
      }
      passed.roulette = 0;
    }

    const h = w.tables[at.horses], t = w.clock - h.since;
    if (h.phase === 'run' && t < RACE) {
      const lead = Math.max(...HORSES.map((_, i) => horseAt(i, h.result[0], h.result[1 + i], t)));
      spots.horses.move(ear, TRACK.x, TRACK.z + 4.9 - lead * 9.6);
      // Three hooves and a breath, at the pace of the legs. Louder down the last stretch.
      const pace = (w.clock * 11) / (Math.PI * 2) * 4;
      if (next('horses', Math.floor(pace)) && Math.floor(pace) % 4) {
        const loud = 0.5 + 0.7 * Math.max(0, t / RACE - 0.6);
        sound.tone([0, 130, 105, 150][Math.floor(pace) % 4], 0.07, loud * 0.6, { to: 60, into: spots.horses.into });
        sound.hiss(0.05, loud * 0.5, 520, { type: 'lowpass', into: spots.horses.into });
      }
    }

    const m = w.tables[at.wheel], u = m.phase === 'run' ? (w.clock - m.since) / MONEY_SPIN : 1;
    if (u >= 0 && u < 1) {
      spots.wheel.move(ear, PLACES[at.wheel].x, PLACES[at.wheel].z);
      if (next('wheel', wheelPegs(u))) sound.tone(1600, 0.025, 0.28, { type: 'triangle', into: spots.wheel.into });
    } else passed.wheel = 0;
  };
}
