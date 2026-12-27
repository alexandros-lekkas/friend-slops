import { game } from '../game';
import { night } from '../../render/light';
import { closing, heist, target } from './rules';
import { hall } from './hall';

export default game({
  title: 'The Golden Goose', players: [1, 8], rules: heist,
  color: '#ffc563', style: { letters: '#fff0cb', plate: '#251c39' }, music: 'menu',
  mood: { ...night, zenith: false, sun: ['#b6d5ff', 1.6], sky: ['#aac3f8', '#745564', 0.9],
    direction: [-4, 8, -5], lamps: [11, 1.6, 4], fog: ['#333555', 0.026], bloom: 1.2 },
  inside: (x, z, pad) => Math.abs(x) + pad > 10.9 || z - pad < -18.9 || z + pad > 6.9,
  scores: w => w.players.map(p => w.state.bags[p.id].safe),
  winner(w) {
    const best = Math.max(...w.players.map(p => w.state.bags[p.id].safe));
    const leaders = w.players.filter(p => w.state.bags[p.id].safe === best);
    return !best ? 'Empty bags!' : leaders.length === 1 ? leaders[0].id : 'Draw!';
  },
  buttons: [{ label: 'Grab', key: 'KeyE', action: { k: 'take' } }],
  event(e, me, sound) { if (me === e.id) sound.effect(e.sound); },
  prompt(w, me) {
    const b = w.state.bags[me], aim = target(w, w.players[me]);
    const tip = w.clock < b.until ? b.note : w.state.lift.includes(me) ?
      (w.state.lift.length === 2 ? 'Both to exit!' : 'Need a hand!') :
      aim?.label ?? (b.loot ? 'To exit!' : 'Grab jewels');
    return Math.ceil(closing - w.clock) + 's · Bag ' + b.loot + ' · Safe ' + b.safe + ' · ' + tip;
  },
  scene: hall,
});
