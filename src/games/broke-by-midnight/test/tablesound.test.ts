import { expect, it } from 'vitest';
import type { Sound } from '../audio';
import { freshWorld } from '../sim/world';
import { tableSounds } from '../tablesound';
import { at } from './helpers';

function listen() {
  const param = () => ({ value: 0, setTargetAtTime() {} });
  const node = () => { const n: any = { gain: param(), pan: param(), frequency: param(), Q: param(), start() {}, connect: (to: unknown) => to }; return n; };
  const ctx = { currentTime: 0, createGain: node, createStereoPanner: node, createBufferSource: node, createBiquadFilter: node };
  const heard: number[] = [];
  let clock = 0;
  const sound = { ctx, out: node(), noise: {}, tone: () => heard.push(clock), hiss() {} } as unknown as Sound;
  const play = tableSounds(sound), w = freshWorld();
  return { w, heard, run(seconds: number) { for (const end = clock + seconds; clock < end; clock += 1 / 60) { w.clock = clock; play(w); } } };
}

for (const [kind, seconds, result] of [['wheel', 4, [3]], ['horses', 8, [0, 0.5, 0.2, 0.7, 0.1, 0.9]], ['roulette', 6, [17]]] as const) {
  it(`is heard at ${kind} only while something moves`, () => {
    const { w, heard, run } = listen();
    run(2);
    expect(heard).toHaveLength(0);
    const t = w.tables[at(kind)];
    Object.assign(t, { phase: 'run', since: w.clock, result: [...result] });
    run(seconds);
    expect(heard.length).toBeGreaterThan(10);
    Object.assign(t, { phase: 'done' });
    run(0.1);
    const n = heard.length;
    run(3);
    expect(heard).toHaveLength(n);
  });
}
