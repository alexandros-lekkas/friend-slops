import { game } from '../game';
import { parcel, obstacles, END } from './rules';
import { anger, arms, carriage, mood, props, spot } from './scene';

const RIDING = { gain: .5 };
export default game({
  title: 'Last Post Express', players: [1, 8], rules: parcel, mood, scene: carriage, props, arms,
  color: '#e0ac4e', style: { letters: '#ffeccb', plate: '#4a1f1d' }, music: 'race',
  tension: (w) => anger(w),
  sounds: ['spring-release', 'heavy-thud', 'cloth-rip', 'crowd-groan', 'metal-rattle', 'wood-tumble', 'steam-jet', 'soft-thud', 'fall-whistle'],
  winner: (w) => w.state.winner >= 0 ? w.state.winner : 'Last stop!',
  scores: (w) => w.players.map((p) => p.id === w.state.winner ? 100 : Math.max(0, (w.state.out.indexOf(p.id) + 1) * 10)),
  prompt(w, me) {
    const s = w.state;
    if (!s.started) return 'Bump a friend to pass it on';
    if (s.winner !== -1) return '';
    const left = Math.max(0, Math.ceil(s.deadline - w.clock));
    return `${me === s.holder ? 'Bump a friend!' : `${w.players[s.holder]?.name} has it!`}  ·  ${left}`;
  },
  inside: (x, z, pad) => Math.abs(x) > 4 - pad || Math.abs(z) > END - pad || obstacles.some((o) => o.kind === 'wall' && Math.abs(x - o.x) < o.w / 2 + pad && Math.abs(z - o.z) < o.d / 2 + pad),
  event(e, me, sound, juice) {
    const mine = e.seat === me, p = spot(e.seat), at = e.seat;
    if (e.kind === 'burst') {
      sound.effect('heavy-thud', { at, gain: 1.6, rate: .7 }); sound.effect('slam', { at, gain: 1.2, rate: .6 }); sound.effect('cloth-rip', { at, gain: .9, wait: .04 });
      sound.effect('metal-rattle', { gain: .6, wait: .15 }); sound.effect('fall-whistle', { at, gain: .5, rate: 1.5, wait: .2 }); sound.effect('soft-thud', { at, gain: 1, wait: .75 });
      if (mine) sound.effect('crowd-groan', { gain: .6, wait: .5 });
      juice.shake(mine ? .3 : .16); if (mine) juice.kick(.6);
    } else if (e.kind === 'pass') {
      sound.effect('spring-release', { at, gain: .9, rate: 1.2 }); sound.effect('soft-thud', { at, gain: 1 });
      juice.burst('dust', p.x, 0, p.z, .9); if (mine) { juice.kick(.45); juice.shake(.08); sound.effect('oof', { gain: .7 }); }
    } else if (e.kind === 'curve') { sound.effect('metal-rattle', RIDING); sound.effect('wood-tumble', { gain: .4, wait: .5 }); }
    else if (e.kind === 'whistle') { sound.effect('horn', { gain: .5, rate: 1.25 }); sound.effect('steam-jet', { gain: .4, wait: .2 }); }
    else sound.effect('spring-tick', { at, gain: mine ? 1 : .8, rate: 1.1 });
  },
});
