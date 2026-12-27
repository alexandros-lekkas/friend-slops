import { game } from '../game';
import { honey, ROUND, winner } from './rules';
import { scene, winter } from './scene';

export default game({
  title: 'Honey Hush', players: [1, 8], rules: honey, winner,
  color: '#e6b75d', style: { letters: '#f5e6c9', plate: '#283641' }, music: 'silent',
  mood: winter, scene,
  inside: (x, z, pad) => Math.abs(x) > 6.5 - pad || z < -6.3 + pad || z > 9 - pad,
  scores: w => w.state.pockets.map(p => p.bank),
  buttons: [{ label: 'Pebble', key: 'KeyE', action: { k: 'pebble' } }],
  prompt(w, me) {
    const bag = w.state.pockets[me];
    const cue = w.clock - bag.flight < 1.15 ? 'Busted!' : w.state.phase === 'sleep' ? bag.honey ? 'Bring it home' : 'Take honey' : w.state.phase === 'settle' ? 'Wait…' : 'Freeze!';
    return `${cue} · ${bag.honey}/3 · ${bag.bank} home · ${Math.max(0, Math.ceil(ROUND - w.clock))}s`;
  },
  event(e, me, sound) {
    if (e.k === 'snore') sound.effect('snore', { gain: 0.7, rate: 0.6 });
    if (e.k === 'stir') sound.effect('growl', { gain: 0.45, rate: 0.7 });
    if (e.k === 'fling') sound.effect('throw', { gain: 1, rate: 0.7 });
    if (e.k === 'pebble') sound.effect('knock', { gain: 0.8, wait: 0.4 });
    if ((e.k === 'scoop' || e.k === 'bank') && e.seat === me) sound.effect('pickup', { rate: e.k === 'bank' ? 1.4 : 1 });
  },
});
