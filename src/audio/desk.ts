/** The end of every game's way to the speakers, so that all are held to the same ceiling and step back for a friend alike. */
import { db } from './dsp';

/** A slider as it feels: half of it sounds about half as loud. */
export const felt = (slider: number): number => slider ** 1.7;

export function desk(ctx: BaseAudioContext, light: boolean): { into: AudioNode; below: GainNode; out: AudioNode } {
  // The browser's compressor turns itself up to make good what it takes away. `trim` undoes that.
  const into = new DynamicsCompressorNode(ctx, { threshold: -14, knee: 8, ratio: 14, attack: 0.002, release: 0.16 });
  const trim = new GainNode(ctx, { gain: db(-3) });
  // Behind the limiter: before it, a blow that is held down anyway would hardly have become quieter.
  const below = new GainNode(ctx);
  const out = new WaveShaperNode(ctx, { curve: ceiling(), oversample: light ? 'none' : '2x' });
  into.connect(trim).connect(below).connect(out);
  return { into, below, out };
}

/** Leaves everything below about -4 dB alone and bends the rest so it can never pass -1 dB. */
function ceiling(): Float32Array<ArrayBuffer> {
  const n = 4097;
  const curve = new Float32Array(n);
  const [knee, top] = [0.62, 0.89];
  for (let i = 0; i < n; i++) {
    const v = (i / (n - 1)) * 2 - 1;
    const m = Math.abs(v);
    curve[i] = m <= knee ? v : Math.sign(v) * (knee + (top - knee) * Math.tanh((m - knee) / (top - knee)));
  }
  return curve;
}
