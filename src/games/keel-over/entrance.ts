import { settings } from '../../settings';
import { day } from '../../render/light';
import { game } from '../game';
import { deck, keel } from './rules';
import { fjord } from './scenery';

export default game({
  title: 'Keel Over', players: [1, 8], rules: keel,
  color: '#da9e60', style: { letters: '#fff1d3', plate: '#294947' },
  mood: { ...day, direction: [-25, 15, -42], sun: ['#ffd39b', 2.55], sky: ['#d6dfe2', '#ae987f', 1.12],
    zenith: '#88a8bc', fog: ['#a6bfbe', 0.0105], exposure: 1.12, saturation: 1.04 },
  floor: deck, scene: fjord, scores: w => w.players.map(p => w.state.wins[p.id]),
  view(camera, w, me, p, controls) {
    const watching = w.state.wet[me];
    const x = watching ? 0 : p.x * 0.72, z = watching ? 0 : p.z * 0.72;
    const y = watching ? 0 : p.y * 0.5;
    const far = (watching ? 9 : 6.6) + Math.max(0, 1 / camera.aspect - 1) * 2.3;
    const pitch = Math.min(1.2, Math.max(0.17, controls.pitch + 0.29));
    const back = far * Math.cos(pitch);
    camera.position.set(x - Math.sin(controls.yaw) * back, y + 1 + far * Math.sin(pitch), z - Math.cos(controls.yaw) * back);
    camera.lookAt(x, y + 1, z);
    camera.fov = settings.fov - 14;
    camera.updateProjectionMatrix();
  },
  winner(w) {
    const top = Math.max(...w.state.wins), tied = w.players.filter(p => w.state.wins[p.id] === top);
    return tied.length === 1 ? tied[0].id : 'Draw';
  },
  prompt(w, me) {
    const s = w.state;
    if (s.rest) return s.victor < 0 ? 'Everyone went over!' : w.players[s.victor].name + ' stayed dry!';
    const hint = s.wet[me] ? 'Overboard!' : w.clock - s.since > 40 ? 'Rising tide!' : 'Last one dry wins';
    return 'Round ' + s.round + ' / 3 · ' + hint;
  },
  buttons: [{ label: 'Shove', key: 'KeyE', action: { k: 'shove' } }],
  event: (e, _me, audio) => { audio.effect(e); },
});
