import { day } from '../../render/light';
import { game } from '../game';
import { keel } from './rules';
import { fjord } from './scenery';

export default game({
  title: 'Keel Over', players: [1, 8], rules: keel,
  color: '#da9e60', style: { letters: '#fff1d3', plate: '#294947' },
  mood: { ...day, direction: [-9, 16, -42], sun: ['#ffd39b', 2.55], sky: ['#d6dfe2', '#ae987f', 1.12],
    zenith: '#88a8bc', fog: ['#dfcbb2', 0.021], exposure: 1.12, saturation: 1.04 },
  scene: fjord, scores: w => w.players.map(p => w.state.wins[p.id]),
  winner(w) {
    const top = Math.max(...w.state.wins), tied = w.players.filter(p => w.state.wins[p.id] === top);
    return tied.length === 1 ? tied[0].id : 'Draw';
  },
  prompt(w, me) {
    const s = w.state;
    if (s.rest) return s.victor < 0 ? 'Everyone went over!' : w.players[s.victor].name + ' stayed dry!';
    const hint = s.wet[me] ? 'Overboard!' : w.clock - s.since > 30 ? 'Rising tide!' : 'Last one dry wins';
    return 'Round ' + s.round + ' / 3 · ' + hint;
  },
  buttons: [{ label: 'Shove', key: 'KeyE', action: { k: 'shove' } }],
  event: (e, _me, audio) => { audio.effect(e); },
});
