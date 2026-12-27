import { day } from '../../render/light';
import { game } from '../game';
import { beam, keel, LENGTH } from './rules';
import { fjord } from './scenery';

export default game({
  title: 'Keel Over', players: [1, 8], rules: keel,
  color: '#da9e60', style: { letters: '#fff1d3', plate: '#294947' },
  mood: { ...day, direction: [11, 3.5, -45], sun: ['#ffce86', 3.1], sky: ['#c6d9e5', '#978873', 1.05],
    zenith: '#88a8bc', fog: ['#c8c7b9', 0.012], exposure: 1.12, saturation: 1.04 },
  scene: fjord, names: false, floor: (w, id) => w.players[id].grounded, scores: w => w.players.map(p => w.state.wins[p.id]),
  follow: () => ({ x: 0, y: 0, z: 0 }),
  view(camera, _w, _dt, stage) {
    if (stage) return false;
    const far = Math.max(11.4, 12 / camera.aspect);
    camera.position.set(0, far * 0.46, far);
    camera.lookAt(0, 0.65, -0.35);
    camera.fov = 52;
    camera.updateProjectionMatrix();
    return true;
  },
  arms(w, id, t, actor) {
    const s = w.state, p = w.players[id], age = w.clock - s.wind[id];
    const edge = Math.abs(p.x) > beam(w) - 0.7 || Math.abs(p.z) > LENGTH - 0.7;
    for (const side of [0, 1]) {
      const sign = side ? 1 : -1, wave = Math.sin(t * 9 + side * Math.PI);
      if (s.wet[id] && side && s.ready[id] - w.clock > 2.3) actor.arms(side, -2.3 + wave * 0.24, 0.35, -1.45);
      else if (s.wet[id]) actor.arms(side, -1.1 + wave * 0.75, sign * 0.55, side ? -1.4 : -0.4);
      else if (s.grip[id] > w.clock) actor.arms(side, -2.8, sign * 0.32, -0.2);
      else if (s.thrown[id] > w.clock) actor.arms(side, -1.2 + wave, sign * 1.45, -0.6);
      else if (age < 0.5) actor.arms(side, age < 0.16 ? 0.48 : -1.65, sign * 0.18, age < 0.16 ? -1.4 : -0.08);
      else if (edge) actor.arms(side, wave * 1.25, sign * 1.18, -0.4);
    }
  },
  winner(w) {
    const top = Math.max(...w.state.wins), tied = w.players.filter(p => w.state.wins[p.id] === top);
    return tied.length === 1 ? tied[0].id : 'Draw';
  },
  prompt(w, me) {
    const s = w.state;
    if (s.rest) return s.victor < 0 ? 'Round drawn!' : w.players[s.victor].name + ' stayed dry!';
    if (s.wet[me]) return w.clock >= s.ready[me] ? 'Rock the raft!' : 'Catch your breath';
    if (s.grip[me] > w.clock) return 'Hang on!';
    if (w.clock - s.since >= 35) return 'Rising tide!';
    if (s.surprise >= 0 && w.clock - s.surpriseAt < 2.5) return ['Incoming log!', 'Flying fish!', 'Gulls on deck!', 'Planks loose!'][s.surprise];
    return 'Last one dry wins';
  },
  buttons: [{ label: 'Shove / Rock', key: 'KeyE', action: { k: 'shove' } }],
  event: (e, _me, audio) => { audio.effect(e); },
});
