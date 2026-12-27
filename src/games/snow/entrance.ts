import { game } from '../game';
import { Snowfx } from './effects';
import { snowfield } from './field';
import { NAMES } from './props';
import { duration, snow, type News, type Rink } from './rules';
import { blueHour, chimneys, village } from './village';
import './snow.css';

let field: ReturnType<typeof snowfield> | undefined, seen: Rink | undefined;
const effects = ['snow-crunch', 'snowball-hit', 'soft-thud', 'heavy-thud', 'ice-split', 'steam-jet', 'cloth-flap', 'fall-whistle', 'crowd-cheer', 'crowd-groan', 'glass-clink', 'rubber-bounce'];

export default game({
  title: 'Snowcap Scramble',
  players: [1, 8],
  rules: snow,
  mood: blueHour,
  color: '#a4dbf0',
  style: { letters: '#eff8ff', plate: '#172f49' },
  music: 'cosy-snow',
  tension: ({ clock, state }, me) => Math.min(1, Math.max(0, (clock - duration + 25) / 15) + (state.hats.some(h => h.by === me) ? 0.6 : 0)),
  sounds: effects,
  scene(scene) {
    const flicker = village(scene), all = field = snowfield(scene, new Snowfx(scene, chimneys));
    return (w, dt, seconds, me, people) => {
      seen = w;
      flicker(seconds);
      all.draw(w, dt, seconds, me, people);
    };
  },
  props: () => field!.props(),
  pose: (id, _count, runner) => field!.pose(id, runner),
  arms: (w, id, time, person) => field!.arms(w, id, time, person),
  inside: (x, z, pad) => Math.abs(x) + pad > 12.2 || Math.abs(z) + pad > 16.7,
  winner: ({ state: { score: [red, green] } }) =>
    red === green ? `Tied at ${red}` : `${NAMES[red > green ? 0 : 1]} wins ${Math.max(red, green)}–${Math.min(red, green)}`,
  // The two colours behind it are in the CSS.
  prompt({ clock, state: { score } }) {
    const left = Math.max(0, Math.ceil(duration - clock));
    return `${score[0]}  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}  ${score[1]}`;
  },
  buttons: [
    { label: 'Throw', key: 'KeyE', action: { k: 'throw' } },
    { label: 'Roll', key: 'KeyF', action: { k: 'roll' } },
    { label: 'Build', key: 'KeyG', action: { k: 'wall' } },
    // The mouse throws as well.
    { label: '', key: 'Click', action: { k: 'throw' } },
  ],
  event(e: News, me, sound) {
    field?.tell(e);
    const p = seen?.players[me], far = p ? Math.hypot(e.x - p.x, e.z - p.z) : 0, mine = e.id === me;
    const near = Math.max(0.12, 1 - far / 20), ours = e.id % 2 === me % 2;
    const play = (name: string, gain = 1, rate = 1) => sound.effect(name, { gain: gain * near, rate });
    if (e.k === 'throw') play('cloth-flap', 0.5, 1.5);
    if (e.k === 'roll') play('snow-crunch', 1, 0.7);
    if (e.k === 'puff') play('snowball-hit', 0.4, 1.1);
    if (e.k === 'pack') play('snow-crunch', 0.8, 1.15);
    if (e.k === 'hit') play('snowball-hit', mine ? 1.2 : 0.8);
    if (e.k === 'freeze') play('ice-split', mine ? 1 : 0.6, 1.2);
    if (e.k === 'free') play('glass-clink', 0.8, 1.2);
    if (e.k === 'scoop') play('rubber-bounce', 1, 0.8);
    if (e.k === 'burst') play('heavy-thud', 1), play('snowball-hit', 1, 0.7);
    if (e.k === 'melt') play('steam-jet', 0.7);
    if (e.k === 'drop') play('fall-whistle', 0.6, 1.4);
    if (e.k === 'steal') sound.effect(ours ? 'bell' : 'crowd-groan', { gain: 0.6 });
    if (e.k === 'back' && e.id >= 0) sound.effect('bell', { gain: 0.4, rate: 0.8 });
    if (e.k === 'score') sound.effect(ours ? 'crowd-cheer' : 'crowd-groan', { gain: 1 });
  },
});
