import { game } from '../game';
import { parcel, obstacles } from './rules';
import { carriage } from './scene';

export default game({
  title: 'Last Post Express', players: [1, 8], rules: parcel,
  color: '#d1ab68', style: { letters: '#f8e9c8', plate: '#203d3c' }, music: 'silent',
  mood: { sun: ['#9db7dc', .8], sky: ['#627995', '#58412c', .8], fog: ['#111e30', .012], exposure: 1.55, zenith: false, lamps: [12, 1.5, 6], glow: 1.3, bloom: .6 },
  winner: (w) => w.state.winner >= 0 ? w.state.winner : 'Last stop!',
  scores: (w) => w.players.map((p) => p.id === w.state.winner ? 100 : Math.max(0, (w.state.out.indexOf(p.id) + 1) * 10)),
  prompt(w, me) {
    if (!w.state.started) return 'Bump a friend. Pass the parcel.';
    if (w.state.winner !== -1) return 'Last stop!';
    const seconds = Math.max(0, Math.ceil(w.state.deadline - w.clock));
    if (w.state.out.includes(me)) return `Sooted!  ·  ${w.players.filter((p) => p.here && !w.state.out.includes(p.id)).length} aboard`;
    return `${me === w.state.holder ? 'Bump a friend!' : 'Keep clear!'}  ·  ${seconds}s`;
  },
  inside: (x, z, pad) => Math.abs(x) > 4 - pad || Math.abs(z) > 15 - pad || obstacles.some((o) => o.kind === 'wall' && Math.abs(x - o.x) < o.w / 2 + pad && Math.abs(z - o.z) < o.d / 2 + pad),
  event(e, me, sound) {
    if (e.kind === 'burst') sound.effect('punch', { gain: .8, rate: .5 });
    else if (e.kind === 'pass') sound.effect('click', { gain: .65, rate: .7 });
    else if (e.seat === me) sound.effect('click', { gain: .2, rate: 1.4 });
  },
  scene: carriage,
});
