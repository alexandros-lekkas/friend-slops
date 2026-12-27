import { game } from '../game';
import { NAMES } from './props';
import { bases, duration, snow, team } from './rules';
import { snowfield } from './field';
import { blueHour, village } from './village';
import './snow.css';

export default game({
  title: 'Snowcap Scramble',
  players: [1, 8],
  rules: snow,
  mood: blueHour,
  color: '#a4dbf0',
  style: { letters: '#eff8ff', plate: '#172f49' },
  music: 'plaza',
  scene(scene) {
    village(scene);
    return snowfield(scene);
  },
  inside: (x, z, pad) => Math.abs(x) + pad > 12.2 || Math.abs(z) + pad > 16.7,
  winner: ({ state: { score: [ember, pine] } }) =>
    ember === pine ? `Tied at ${ember}` : ember > pine ? `Ember wins ${ember}–${pine}` : `Pine wins ${pine}–${ember}`,
  prompt({ clock, state, players }, me) {
    const t = team(me), other = 1 - t, coat = state.coats[me];
    const left = Math.max(0, Math.ceil(duration - clock));
    const way = state.owner[other] === me ? 'Bring the hat to your snowman'
      : coat.ice ? 'Frozen · A friend can free you'
      : state.owner[t] >= 0 ? 'Win back your hat'
      : state.owner[other] >= 0 ? 'Help your hat carrier'
      : `Steal ${NAMES[other]}’s hat`;
    const p = players[me], atHome = Math.hypot(p.x - bases[t].x, p.z - bases[t].z) < 1.75;
    return `Ember ${state.score[0]}  ·  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}  ·  ${state.score[1]} Pine\n${NAMES[t]} ${'●'.repeat(3 - coat.hits)}${'○'.repeat(coat.hits)} · ${atHome && state.owner[other] < 0 && state.owner[t] < 0 ? 'Your snowman' : way}`;
  },
  buttons: [
    { label: 'Throw', key: 'KeyE', action: { k: 'throw' } },
    { label: 'Roll', key: 'KeyF', action: { k: 'roll' } },
    { label: 'Build', key: 'KeyG', action: { k: 'wall' } },
  ],
  event(e, _me, sound) {
    sound.effect({
      throw: 'jump', hit: 'knock', free: 'land', steal: 'click', score: 'bell', pack: 'step-sand',
    }[e]);
  },
});
