// Each line is played from the shot's in point. No samples or browser clock.
const rate = 48000, tau = 2*Math.PI;
const hz = key => 440 * 2 ** ((key-69)/12);
export function music(shots) {
  const mix = new Float32Array(2*rate*shots.reduce((n,s) => n+s.seconds,0));
  let seed = 45, at = 0;
  const noise = () => (seed = Math.imul(seed,1664525) + 1013904223 | 0) / 2147483648;
  function play(start, length, pan, level, voice) {
    const first = Math.round((at + start)*rate);
    for (let i = 0; i < length*rate; i++) {
      const t = i/rate, j = (first+i)*2;
      const x = level*voice(t)*Math.min(1, t*800,(length-t)*80);
      mix[j] += x*Math.sqrt(1-pan);
      mix[j+1] += x*Math.sqrt(1+pan);
    }
  }
  const {sin,exp} = Math;
  function key(s,m,p=0,v=.16) {
    const f = tau*hz(m);
    play(s,.55,p,v,t => (sin(f*t) + .37*sin(2.01*f*t)*exp(-16*t) + .21*sin(4.12*f*t)*exp(-34*t))*exp(-8*t));
  }
  function tread(s,p=0,v=.26,f=85) {
    play(s,.29,p,v,t => exp(-21*t)*(sin(tau*f*t+3.3*(1-exp(-74*t))) + .55*noise()*exp(-50*t)));
  }
  function pip(s) {
    play(s,.26,.16,.22,t => sin(tau*(780*t + 980*t*t) + .15*sin(125*t))*exp(-12*t));
    key(s+.095,88,-.14,.1);
  }
  function pulse(n, bass, tune, step) {
    for (let b=0;b*step<n;b++) {
      const s=b*step;
      if (b%2===0) key(s,bass[(b/2)%bass.length],0,.25);
      const note=tune[b%tune.length];
      if (note) key(s,note,b%2 ? .3 : -.3);
      if (b%2) play(s,.08,-.12,.054,t=>noise()*exp(-48*t));
    }
  }
  for (const shot of shots) {
    at = shot.at;
    const n = shot.seconds;
    switch (shot.id) {
      case 'jump':
        tread(.2,0,.5,73);
        pip(.7);
        [62,66,73].forEach((m,i) => key(1.25+i*.25,m));
        break;
      case 'rush':
        pulse(n,[38,45,47],[66,69,76,0,0,73],.25);
        for (let i=0;i<3;i++) tread(n-(n<2 ? 1.2-.18*i : 1.6-.25*i),i%2?.5:-.5);
        pip(n-.35);
        break;
      case 'gate':
        pulse(n-1,[43,50,45,49],[71,0,74,81,78,0,76,73],.25);
        [1.08,.84,.64].forEach((offset,i) => tread(n-offset,(i-1)*.3,.34,124-18*i));
        pip(n-.37);
        break;
      case 'boat':
        pulse(n,[35,42,38,45],[66,69,76,0,73,0,69,0],.125);
        for(let s=0;s<n;s+=.25) tread(s,.1,.22,152);
        break;
      case 'mask':
        pulse(n,[35,34,33,32],[59,0,66,0,70,69,66,0],.125);
        for(let s=0;s<n;s+=.5) tread(s,0,.41,67);
        break;
      case 'late':
        tread(0,0,.44,61);
        pip(n*.4);
        [74,69,71,78,76].forEach((m,i)=>key(n*.52+i*.21,m));
        tread(n-.2,-.24,.18,362);
        break;
      case 'wait':
        key(0,38,0,.28);
        break;
      case 'together':
        [57,66,69,74].forEach((m,i)=>key(.12+i*.06,m,(i-2)*.17));
        tread(.9,0,.53,68);
        key(.9,38,0,.31);
        pip(1.4);
    }
  }
  for(let i=0;i<mix.length;i++) mix[i]=.87*Math.tanh(mix[i]*1.72);
  return Buffer.from(mix.buffer);
}
