import { day } from '../../render/light';
import { game } from '../game';
import { garden } from './garden';
import { glazing } from './glass';
import { floor } from './rules';

export default game({
  title: 'Under Glass',
  color: '#dcb674', style: { letters: '#f1e6c8', plate: '#21483f' },
  players: [1, 8], rules: floor,
  mood: { ...day, sun: ['#ffe0aa', 3.5], direction: [-35, 28, -23], fog: ['#e4d7bc', 0.0075], zenith: '#65aab5', exposure: 1.16 },
  winner: ({ state: s, players }) => {
    if (s.winner >= 0) return s.winner;
    return players.some(p => p.here && !s.fell[p.id]) ? 'Shared the roof!' : 'All in the ferns!';
  },
  buttons: [{ label: 'Stomp', key: 'KeyE', action: { k: 'stomp' } }],
  prompt: ({ state: s, players }, me) => {
    if (!s.tick) return '';
    const count = players.filter(p => p.here && !s.fell[p.id]).length;
    if (s.fell[me]) return 'In the ferns · ' + count + ' still standing';
    if (s.tick < 260) return 'Keep moving. Stomp a nearby friend!';
    return count + ' still standing';
  },
  event(e, me, sound) {
    if (e.kind === 'stomp') sound.effect('knock');
    if (e.id === me) sound.effect(e.kind === 'fall' ? 'rustle' : 'crack');
  },
  scene(scene) {
    const grid = garden(scene);
    const draw = glazing(scene);
    return ({ state, players }, _dt, _seconds, me) => {
      const below = (players[me]?.y ?? 0) < -1;
      grid.visible = !below;
      draw(state.tick, state.breaks, state.stomp, state.aim, below);
    };
  },
});
