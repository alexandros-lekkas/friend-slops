// Each line is played from the shot's in point. No samples or browser clock.
const rate = 48000,
  tau = 2 * Math.PI;
const hz = (key) => 440 * 2 ** ((key - 69) / 12);
export function music(shots) {
  const mix = new Float32Array(2 * rate * shots.reduce((n, s) => n + s.seconds, 0));
  let seed = 45,
    at = 0;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) / 2147483648;
  function play(start, length, pan, level, voice) {
    const first = Math.round((at + start) * rate);
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate,
        j = (first + i) * 2;
      const x = level * voice(t) * Math.min(1, t * 800, (length - t) * 80);
      mix[j] += x * Math.sqrt(1 - pan);
      mix[j + 1] += x * Math.sqrt(1 + pan);
    }
  }
  const { sin, exp } = Math;
  function key(s, m, p = 0, v = 0.16) {
    const f = tau * hz(m);
    play(s, 0.55, p, v, (t) => (sin(f * t) + 0.37 * sin(2.01 * f * t) * exp(-16 * t) + 0.21 * sin(4.12 * f * t) * exp(-34 * t)) * exp(-8 * t));
  }
  function tread(s, p = 0, v = 0.26, f = 85) {
    play(s, 0.29, p, v, (t) => exp(-21 * t) * (sin(tau * f * t + 3.3 * (1 - exp(-74 * t))) + 0.55 * noise() * exp(-50 * t)));
  }
  function pip(s) {
    play(s, 0.26, 0.16, 0.22, (t) => sin(tau * (780 * t + 980 * t * t) + 0.15 * sin(125 * t)) * exp(-12 * t));
    key(s + 0.095, 88, -0.14, 0.1);
  }
  function pulse(n, bass, tune, step) {
    for (let b = 0; b * step < n; b++) {
      const s = b * step;
      if (b % 2 === 0) key(s, bass[(b / 2) % bass.length], 0, 0.25);
      const note = tune[b % tune.length];
      if (note) key(s, note, b % 2 ? 0.3 : -0.3);
      if (b % 2) play(s, 0.08, -0.12, 0.054, (t) => noise() * exp(-48 * t));
    }
  }
  for (const shot of shots) {
    at = shot.at;
    const n = shot.seconds;
    switch (shot.id) {
      case 'jump':
        tread(0.11, 0, 0.5, 73);
        pip(0.62);
        [62, 66, 73].forEach((m, i) => key(1.25 + i * 0.25, m));
        break;
      case 'gate':
        pulse(n - 1, [43, 50, 45, 49], [71, 0, 74, 81, 78, 0, 76, 73], 0.25);
        [1.08, 0.84, 0.64].forEach((offset, i) => tread(n - offset, (i - 1) * 0.3, 0.34, 124 - 18 * i));
        pip(n - 0.37);
        break;
      case 'boat':
        pulse(n, [35, 42, 38, 45], [66, 69, 76, 0, 73, 0, 69, 0], 0.125);
        for (let s = 0; s < n; s += 0.25) tread(s, 0.1, 0.22, 152);
        tread(n - 0.17, -0.28, 0.38, 93);
        break;
      case 'mask':
        pulse(n, [35, 34, 33, 32], [59, 0, 66, 0, 70, 69, 66, 0], 0.125);
        for (let s = 0; s < n; s += 0.5) tread(s, 0, 0.41, 67);
        break;
      case 'late':
        tread(0, 0, 0.44, 61);
        pip(n * 0.27);
        [74, 69, 71, 78, 76].forEach((m, i) => key(n * 0.46 + i * 0.25, m));
        tread(n - 0.2, -0.24, 0.18, 362);
        break;
      case 'wait':
        key(0, 38, 0, 0.28);
        break;
      case 'together':
        [57, 66, 69, 74].forEach((m, i) => key(0.12 + i * 0.06, m, (i - 2) * 0.17));
        tread(0.9, 0, 0.53, 68);
        key(0.9, 38, 0, 0.31);
        pip(n > 3 ? 2.46 : 2.02);
    }
  }
  for (let i = 0; i < mix.length; i++) mix[i] = 0.69 * Math.tanh(mix[i] * 1.72);
  return Buffer.from(mix.buffer);
}
