/** Speakers that only write down what they are given. */
import { BANK } from '../../../audio/bank';
import { Sound, type Play } from '../audio';

const param = (value = 0) => ({ value, setTargetAtTime(v: number) { this.value = v; }, cancelScheduledValues() {} });
class Node {
  gain = param(1); pan = param(); frequency = param(); Q = param(); playbackRate = param(1);
  to?: Node;
  onended?: () => void;
  stopped = Infinity;
  constructor(readonly ctx: Fake, o: { gain?: number } = {}) { this.gain.value = o.gain ?? 1; ctx.nodes.push(this); }
  connect(to: Node) { return (this.to = to); }
  disconnect() {}
  start() { this.ctx.begun.push(this); }
  stop(at = 0) { this.stopped = at; }
}
export class Fake {
  currentTime = 0; sampleRate = 10; state = 'suspended'; destination = {};
  nodes: Node[] = []; begun: Node[] = [];
  createBuffer = () => ({ getChannelData: () => new Float32Array(10) });
  createGain = () => new Node(this);
  createBiquadFilter = () => new Node(this);
  createBufferSource = () => new Node(this);
  createOscillator = () => new Node(this);
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}
export const GLOBALS = { AudioContext: Fake, ...Object.fromEntries(['GainNode', 'DelayNode', 'DynamicsCompressorNode', 'WaveShaperNode', 'BiquadFilterNode', 'StereoPannerNode', 'AudioBufferSourceNode'].map((n) => [n, Node])) };

const open: Sound[] = [];
/** After each test, or their bands play on. */
export const hushed = () => { for (const s of open.splice(0)) s.close(); };

/** The real sound of the casino on those speakers. The band is kept apart. */
export function listen(wake = true) {
  const sound = new Sound((name) => { if (!Object.hasOwn(BANK, name)) throw new Error(`No sound called ${name}`); return {} as AudioBuffer; });
  open.push(sound);
  const ctx = sound.ctx as unknown as Fake, heard: ({ name: string; now: number } & Play)[] = [], tunes: string[] = [];
  const play = sound.play.bind(sound);
  sound.play = (name, o = {}) => { const n = ctx.begun.length; play(name, o); if (ctx.begun.length > n) o.band ? tunes.push(name) : heard.push({ ...o, name, now: ctx.currentTime }); };
  if (wake) sound.wake();
  sound.levels(1, 1);
  /** What is loud now by the time it reaches the ear. */
  const volume = (n?: Node): number => (n?.gain ? n.gain.value * volume(n.to) : 1);
  return { sound, ctx, heard, tunes, names: () => heard.map((h) => h.name.replace('casino-', '')), volume };
}
