import { game } from '../game';
import { night } from '../../render/light';
import { fright, hotel, roomAt } from './scene';
import { canBoo, inn, LENGTH, nearby, type World } from './rules';
import { keyOf } from '../../settings';

let world: World | undefined, seat = 0;
export default game({
  title: 'Last Light Inn', players: [1, 8], rules: inn,
  mood: { ...night, direction: [-.6, .9, .75], sun: ['#a9bed1', 1.15], sky: ['#6b8094', '#373b45', .8], fog: ['#253c4b', .003], lamps: [12, 1.7, 4], exposure: 1.6, air: .04, bloom: .45 },
  color: '#c3a667', style: { letters: '#ede2c4', plate: '#2d4249' }, music: 'menu',
  winner: w => w.state.winner === 'friends' ? 'Room service wins!' : w.state.winner === 'ghost' ? 'The ghost gets a lie-in!' : 'The ghost checked out · Draw',
  scores: w => w.state.points,
  visible: (w, id) => !w.state.started || id !== w.state.ghost,
  floor: true, freeCursor: true,
  view(camera, w, dt, stage) {
    world = w;
    const portrait = camera.aspect < 1, p = w.players[seat], at = p && roomAt(p.x, p.z);
    const x = portrait && !stage && at ? at.x : 0, y = portrait && !stage && at ? Math.max(2.6, at.y + 1.8) : 5.5;
    const distance = portrait && !stage ? 17 : Math.max(7.5, 12.8 / camera.aspect) / Math.tan(25 * Math.PI / 180);
    camera.fov = 50;
    const blend = Math.min(1, dt * 8);
    // No transition from the old orbit: the first picture must already show the whole house.
    if (camera.userData.inn !== portrait || stage) { camera.position.set(x, y + .8, distance); camera.userData.inn = portrait; }
    else { camera.position.x += (x - camera.position.x) * blend; camera.position.y += (y + .8 - camera.position.y) * blend; camera.position.z += (distance - camera.position.z) * blend; }
    camera.lookAt(camera.position.x, camera.position.y - .8, 0); camera.updateProjectionMatrix(); return true;
  },
  follow(w, me) { seat = me; const p = w.players[me]; return p && roomAt(p.x, p.z); },
  pose(id, _count, p) {
    const at = roomAt(p.x, p.z), hop = world ? fright(world, id) : 0;
    p.x = at.x; p.y = at.y + Math.sin(hop * Math.PI) * .85; p.z = at.z + .25;
    // Let a front-facing scare read even while the feet flee sideways.
    if (hop > .4) p.yaw = 0;
  },
  stopped: () => { world = undefined; },
  prompt: w => `${Math.max(0, Math.ceil(LENGTH - w.clock))}s`,
  buttons: [{ label: 'Light', key: 'KeyE', action: { k: 'use' } }, { label: 'Boo', key: 'KeyF', action: { k: 'boo' } }],
  scene: (scene) => {
    const draw = hotel(scene);
    let last = '';
    return (w, dt, time, me, people) => {
      world = w; seat = me; draw(w, dt, time, me, people);
      const ghost = me === w.state.ghost, held = w.state.lanterns[me]?.held, use = nearby(w, me);
      const pad = document.body.dataset.pad !== undefined, touch = matchMedia('(pointer: coarse)').matches;
      const labels = [use === 'door' ? 'Slam' : ghost ? 'Snuff' : held ? 'Light' : 'Pick up', 'Boo'];
      const shown = [!!use, canBoo(w, me)], state = `${labels}/${shown}/${pad}/${touch}`;
      if (state === last) return;
      const buttons = document.querySelectorAll<HTMLButtonElement>('.gate-play > button.move');
      if (buttons.length !== 2) return;
      last = state;
      buttons.forEach((button, i) => {
        button.hidden = !shown[i];
        const key = pad ? ['X', 'Y'][i] : keyOf(['KeyE', 'KeyF'][i] as 'KeyE' | 'KeyF').replace('Key', '');
        button.textContent = labels[i] + (touch ? '' : ` · ${key}`);
      });
    };
  },
  event: (e, _me, sound) => sound.effect(e.k === 'boo' ? 'boo' : e.k === 'door' ? 'hands-big' : e.k === 'snuff' ? 'hands-planks' : 'bell'),
});
