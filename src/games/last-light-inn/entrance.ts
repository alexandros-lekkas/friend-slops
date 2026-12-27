import { game } from '../game';
import { night } from '../../render/light';
import { hotel } from './scene';
import { inn, LENGTH } from './rules';
import { keyOf } from '../../settings';

export default game({
  title: 'Last Light Inn', players: [1, 8], rules: inn,
  mood: { ...night, direction: [-.6, .9, .75], sun: ['#a9bed1', 1.1], sky: ['#6b8094', '#373b45', .68], fog: ['#253c4b', .009], lamps: [8, 1.7, 6], exposure: 1.7, air: .04, bloom: .55 },
  color: '#c3a667', style: { letters: '#ede2c4', plate: '#2d4249' }, music: 'menu',
  winner: (w) => w.state.winner === 'friends' ? 'Room service wins!' : w.state.winner === 'ghost' ? 'The ghost gets a lie-in!' : 'The ghost checked out · Draw',
  scores: (w) => w.state.points,
  // The ghost has a bedsheet of its own. The ordinary body and name must never show through it.
  visible: (w, id) => !w.state.started || id !== w.state.ghost,
  prompt: (w, me) => `${me === w.state.ghost ? 'Ghost · Keep it dark' : !w.state.lanterns[me]?.held ? 'Pick up your lantern' : w.state.hold > 0 ? `Keep them lit · ${Math.ceil(5 - w.state.hold)}s` : 'Light every lamp'} · ${w.state.lit.filter(Boolean).length}/12 · ${Math.max(0, Math.ceil(LENGTH - w.clock))}s`,
  buttons: [{ label: 'Lamp', key: 'KeyE', action: { k: 'lamp' } }, { label: 'Boo', key: 'KeyF', action: { k: 'boo' } }, { label: 'Door', key: 'KeyG', action: { k: 'door' } }],
  scene: (scene, signal) => {
    const draw = hotel(scene);
    const jump = document.querySelector<HTMLElement>('#thumbs .jump > span');
    if (jump) {
      const original = jump.innerHTML;
      jump.textContent = '↑';
      signal.addEventListener('abort', () => { jump.innerHTML = original; }, { once: true });
    }
    let last = '';
    return (w, dt, time, me, people) => {
      draw(w, dt, time, me, people);
      // The kit has fixed action labels; this game's roles need different controls.
      const ghost = me === w.state.ghost, held = w.state.lanterns[me]?.held;
      const pad = document.body.dataset.pad !== undefined, touch = matchMedia('(pointer: coarse)').matches;
      const labels = [ghost ? 'Snuff' : held ? 'Light' : 'Pick up', 'Boo', 'Slam'];
      const state = `${ghost}/${held}/${pad}/${touch}`;
      if (state === last) return;
      const buttons = document.querySelectorAll<HTMLButtonElement>('.gate-play > button.move');
      if (buttons.length !== 3) return;
      last = state;
      buttons.forEach((button, i) => {
        button.hidden = i > 0 && !ghost;
        const key = pad ? ['X', 'Y', 'B'][i] : keyOf(['KeyE', 'KeyF', 'KeyG'][i] as 'KeyE' | 'KeyF' | 'KeyG').replace('Key', '');
        button.textContent = labels[i] + (touch ? '' : ` · ${key}`);
      });
    };
  },
  event: (e, _me, sound) => sound.effect(e.k === 'boo' ? 'boo' : e.k === 'door' ? 'hands-big' : e.k === 'snuff' ? 'hands-planks' : 'bell'),
});
