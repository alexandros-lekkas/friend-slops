import { goldenHour } from '../../render/light';
import { game } from '../game';
import { garden } from './garden';
import { glazing } from './glass';
import { antics, roofCamera } from './fall';
import { floor, LAND, RELOAD } from './rules';

let seat = 0;
export default game({
  title: 'Under Glass',
  color: '#dcb674', style: { letters: '#f1e6c8', plate: '#21483f' },
  players: [1, 8], rules: floor,
  mood: { ...goldenHour, fog: ['#f4cc9e', 0.009], exposure: 1.06 },
  follow(w, me) { seat = me; return w.players[me]; },
  view(cam, w, dt, stage) {
    if (stage || !w.players[seat]) return false;
    roofCamera(cam, w, seat, dt);
    return true;
  },
  winner: ({ state: s, players }) => {
    if (s.winner >= 0) return s.winner;
    return players.some(p => p.here && !s.fell[p.id]) ? 'Shared the roof!' : 'All in the ferns!';
  },
  buttons: [{ label: 'Stomp / Toss', key: 'KeyE', action: { k: 'stomp' } }],
  prompt: ({ state: s, players }, me) => {
    if (!s.tick) return '';
    const count = players.filter(p => p.here && !s.fell[p.id]).length;
    if (s.fell[me]) {
      if (s.tick - s.fell[me] < LAND) return '';
      const wait = s.thrown[me] + RELOAD - s.tick;
      return s.thrown[me] && wait > 0 ? 'Tomato in ' + Math.ceil(wait / 60) + 's' : 'Throw a tomato!';
    }
    if (s.tick < 260) return 'Run. Jump. Stomp.';
    return count + ' still standing';
  },
  event(e, me, sound) {
    const sounds = { stomp: 'knock', tick: 'spring-tick', snap: 'knock', crack: 'crack', fall: 'crack', leaves: 'rustle', splat: 'plop', toss: 'jump' } as const;
    if (e.id === me || e.kind === 'stomp' || e.kind === 'splat') sound.effect(sounds[e.kind]);
  },
  scene(scene) {
    garden(scene);
    const draw = glazing(scene), animate = antics(scene);
    return (w, _dt, _seconds, me, people) => {
      const { state, players } = w;
      animate(w, people);
      const below = (players[me]?.y ?? 0) < -1;
      draw(state.tick, state.breaks, state.stomp, state.aim, below);
    };
  },
});
