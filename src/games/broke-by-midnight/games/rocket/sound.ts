import type { Sound } from '../../audio';
import type { World } from '../../sim/world';
import type { Body } from '../../../party/types';
import { PLACES } from '../../sim/room';
import { rocketAt } from './rules';

export function rocketEngine(sound: Sound) {
  let engine: { osc: OscillatorNode; gain: GainNode; hiss: GainNode } | undefined;
  const s = PLACES.findIndex((p) => p.kind === 'rocket');
  return (w?: World, ear?: Body) => {
    const t = w?.tables[s];
    const on = t?.phase === 'run';
    if (on && !engine) {
      const osc = sound.ctx.createOscillator(), gain = sound.ctx.createGain(), hiss = sound.ctx.createGain();
      const src = sound.ctx.createBufferSource(), low = sound.ctx.createBiquadFilter();
      src.buffer = sound.noise; src.loop = true; low.type = 'lowpass'; low.frequency.value = 700;
      osc.type = 'sawtooth';
      gain.gain.value = hiss.gain.value = 0;
      const soft = sound.ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 900;
      osc.connect(soft).connect(gain).connect(sound.out);
      src.connect(low).connect(hiss).connect(sound.out);
      osc.start(); src.start();
      engine = { osc, gain, hiss };
    }
    if (engine) {
      const far = ear ? Math.hypot(ear.x - PLACES[s].x, ear.z - PLACES[s].z) : 9;
      const v = on ? 1 / (1 + far * 0.4) : 0;
      if (on) engine.osc.frequency.setTargetAtTime(70 + 90 * Math.log(rocketAt(w!.clock - t.since)) * 1.6, sound.ctx.currentTime, 0.05);
      engine.gain.gain.setTargetAtTime(v * 0.14, sound.ctx.currentTime, 0.04);
      engine.hiss.gain.setTargetAtTime(v * 0.4, sound.ctx.currentTime, 0.04);
    }
  };
}
