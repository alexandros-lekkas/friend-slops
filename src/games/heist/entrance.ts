import { game } from '../game';
import { night } from '../../render/light';
import { closing, heist } from './rules';
import { hall } from './hall';

export default game({
  title: 'The Golden Goose', players: [1, 8], rules: heist,
  color: '#ffc563', style: { letters: '#fff0cb', plate: '#251c39' }, music: 'menu',
  mood: { ...night, zenith: false, sun: ['#d8e4ec', 2.3], sky: ['#bbcbd2', '#6f594e', 1.45],
    direction: [-4, 8, -5], lamps: [13, 1.5, 6], fog: ['#30313a', 0.001], bloom: 0.85,
    exposure: 1.35 },
  view(camera) {
    const h = Math.max(23, 18 / camera.aspect);
    camera.fov = 49;
    camera.position.set(0, h, -6 + h * 0.92);
    camera.lookAt(0, 0.5, -6);
    camera.updateProjectionMatrix();
    return true;
  },
  scores: w => w.players.map(p => w.state.bags[p.id].safe),
  winner(w) {
    const best = Math.max(...w.players.map(p => w.state.bags[p.id].safe));
    const leaders = w.players.filter(p => w.state.bags[p.id].safe === best);
    return !best ? 'Empty bags!' : leaders.length === 1 ? leaders[0].id : 'Draw!';
  },
  buttons: [{ label: 'Grab', key: 'KeyE', action: { k: 'take' } }],
  event(e, me, sound) { if (me === e.id) sound.effect(e.sound); },
  prompt(w, me) {
    const b = w.state.bags[me], left = Math.ceil(closing - w.clock);
    const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    const carried = '◇'.repeat(Math.min(8, Math.ceil(b.loot / 3)));
    const banked = '◆'.repeat(Math.min(8, Math.ceil(b.safe / 3)));
    return `${time}   ${banked || '·'} ${carried}`;
  },
  scene: hall,
});
