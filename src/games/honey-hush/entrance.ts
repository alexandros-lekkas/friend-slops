import { game } from '../game';
import { caught, honey, winner } from './rules';
import { hands, legs, scene, winter } from './scene';

let snoring: { stop(fade?: number): void } | undefined;

export default game({
  title: 'Honey Hush', players: [1, 8], rules: honey, winner,
  color: '#e6b75d', style: { letters: '#f5e6c9', plate: '#3b2a24' }, music: 'sneaky',
  tension: (w) => w.state.phase === 'watch' ? 1 : w.state.phase === 'stir' ? 0.7 : Math.max(0, (w.clock - 70) / 30),
  sounds: ['sleepy-snore', 'heavy-thud', 'soft-thud', 'snowball-hit', 'fall-whistle', 'wood-knock', 'glass-clink', 'rubber-squeak', 'cloth-flap', 'crowd-groan'],
  mood: winter, scene, pose: (id, _count, runner) => legs(id, runner),
  arms: (w, id, time, person) => hands(w, id, time, { arms: person.arms.bind(person) }),
  inside: (x, z, pad) => z < 3.2 ? Math.abs(x) > 6.1 - pad || z < -5.6 + pad : Math.abs(x) > 8 - pad,
  scores: (w) => w.state.pockets.map((p) => p.bank),
  buttons: [{ label: 'Shove', key: 'KeyE', action: { k: 'shove' } }],
  prompt(w, me) {
    const { phase, pockets } = w.state, bag = pockets[me];
    if (caught(w, me)) return 'Busted!';
    if (phase === 'stir' || phase === 'watch') return 'Freeze!';
    if (phase === 'settle') return 'Wait…';
    return bag.big || bag.honey > 2 ? 'Take it home' : w.clock < 12 && !bag.honey ? 'Steal its honey' : '';
  },
  event(e, me, sound) {
    const mine = e.seat === me, play = sound.effect.bind(sound);
    if (e.k === 'snore') { snoring?.stop(0.1); snoring = play('snore', { gain: 0.9, rate: 0.62 }); }
    if (e.k === 'snort') play('sleepy-snore', { gain: 0.8, rate: 1.5 });
    if (e.k === 'heart') play('heart', { gain: 0.8 });
    if (e.k === 'stir') { snoring?.stop(0.08); play('sleepy-snore', { gain: 0.9, rate: 1.9 }); play('growl', { gain: 0.45, rate: 0.75, wait: 0.35 }); }
    if (e.k === 'watch') play('growl', { gain: 1, rate: 0.55 });
    if (e.k === 'doze') play('sleepy-snore', { gain: 0.7, rate: 0.7 });
    if (e.k === 'grab') { play('soft-thud', { gain: 1.2 }); play('rubber-squeak', { gain: 0.8, rate: 1.2, wait: 0.1 }); }
    if (e.k === 'roar') { play('growl', { gain: 1.3, rate: 0.8 }); play('cloth-flap', { gain: 1, rate: 0.7 }); }
    if (e.k === 'lick') for (const wait of [0, 0.36, 0.72]) play('rubber-squeak', { gain: 0.6, rate: 0.5, wait });
    if (e.k === 'fling') play('fall-whistle', { gain: 0.7, rate: 1.15 });
    if (e.k === 'plop') { play('snowball-hit', { gain: 1.4, rate: 0.7 }); play('heavy-thud', { gain: 0.6 }); if (mine) play('crowd-groan', { gain: 0.5, wait: 0.15 }); }
    if (e.k === 'shove') play('soft-thud', { gain: 1, rate: 1.3 });
    if (e.k === 'miss' && mine) play('cloth-flap', { gain: 0.7, rate: 1.4 });
    if (e.k === 'drop') { play('wood-knock', { gain: 0.9, wait: 0.35 }); play('glass-clink', { gain: 0.7, rate: 0.7, wait: 0.4 }); }
    if (e.k === 'big') play('pickup', { gain: 1.2, rate: 0.7 });
    if (e.k === 'scoop' && mine) play('pickup');
    if (e.k === 'bank') play('pickup', { gain: mine ? 1 : 0.35, rate: 1.4 });
  },
});
