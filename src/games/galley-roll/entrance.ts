import { game } from '../game';
import { day } from '../../render/light';
import { chore, FALL, galley, goal, held, surge, type Event } from './rules';
import { hands, legs, level, scene, tell } from './scene';

const loud: Partial<Record<Event['k'], [name: string, gain: number, rate: number][]>> = {
  grab: [['cloth-flap', 0.5, 1.4]], chop: [['wood-knock', 1, 1.25]], cook: [['pan-sizzle', 0.9, 1], ['water-plop', 0.7, 0.9]], ready: [['steam-jet', 0.6, 1.2], ['bell', 0.45, 1.5]],
  throw: [['cloth-flap', 0.7, 1.1]], splat: [['snowball-hit', 1.1, 0.75], ['rubber-squeak', 0.6, 1.3]], peel: [['rubber-squeak', 0.7, 0.8]],
  serve: [['bubble-trail', 0.8, 0.8], ['toy-squeak', 0.7, 0.62]], pan: [['metal-clang', 0.9, 1.1], ['fall-whistle', 0.5, 1.5]], fall: [['fall-whistle', 0.55, 1.3], ['soft-thud', 1, 1]],
};
export default game({
  title: 'Galley Roll', players: [1, 8], rules: galley, scene, props: level,
  color: '#f2bf4b', style: { letters: '#fff1cf', plate: '#1d474d' }, music: 'storm',
  tension: (w) => { const big = surge(w.clock); return Math.max(big && big.t < 1.5 ? 1 : 0, (w.clock - 100) / 90); },
  sounds: ['cloth-flap', 'wood-knock', 'pan-sizzle', 'water-plop', 'steam-jet', 'snowball-hit', 'rubber-squeak', 'bubble-trail', 'toy-squeak', 'metal-clang', 'metal-rattle', 'fall-whistle', 'soft-thud', 'wood-creak', 'splash-big', 'wind-gust', 'heavy-thud'],
  mood: { ...day, sun: ['#cfeaf0', 1.5], sky: ['#c9dfe2', '#8a7a66', 1], fog: ['#4b7480', 0.008], zenith: '#1d3342', direction: [-14, 22, -30], lamps: [13, 1.6, 4], exposure: 1.3, saturation: 1.1, contrast: 1.05, bloom: 0.4, glow: 1, air: 0.004 },
  winner: (w) => w.state.delivered >= goal(w) ? 'Dinner survived!' : `${w.state.delivered} dinners of ${goal(w)}`,
  prompt: (w) => { const big = surge(w.clock); return big && big.t < 0.5 ? 'Hold on!' : ''; },
  pose: (id, _count, runner) => legs(id, runner),
  arms: (w, id, time, person) => hands(w, id, time, { arms: person.arms.bind(person) }),
  buttons: [
    { label: chore, key: 'KeyE', action: { type: 'work' }, ready: (w, me) => w.clock - w.state.fell[me] > FALL * 0.8 },
    { label: (w, me) => held(w, me) || w.state.food.some((f) => f.holder === me) ? 'Throw' : '', key: 'KeyF', action: { type: 'throw' } },
  ],
  inside: (x, z, pad) => Math.abs(x) > 5.75 - pad || z < -5 + pad || z > 5.7 - pad,
  event(e, me, sound, juice) {
    tell(e);
    const mine = e.seat === me;
    for (const [name, gain, rate] of loud[e.k] ?? []) sound.effect(name, { gain, rate, at: { x: e.x, y: 1, z: e.z } });
    if (e.k === 'no' && mine) sound.effect('toy-squeak', { gain: 0.6, rate: 0.45 });
    if (e.k === 'warn') { sound.effect('wood-creak', { gain: 1.2, rate: 0.6 }); sound.effect('wind-gust', { gain: 0.9 }); sound.effect('metal-rattle', { gain: 0.6, wait: 0.5 }); }
    if (e.k === 'wave') { sound.effect('splash-big', { gain: 1.2, rate: 0.8 }); sound.effect('heavy-thud', { gain: 1 }); sound.effect('metal-rattle', { gain: 0.9, rate: 0.9, wait: 0.15 }); juice.shake(0.09); }
    if ((e.k === 'fall' || e.k === 'pan' || e.k === 'splat') && mine) juice.kick(0.35);
  },
});
