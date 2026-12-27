import { game } from '../game';
import { day } from '../../render/light';
import { galley, GOAL, roll, deck } from './rules';
import { scene } from './scene';
let clock = 0;
export default game({
  title: 'Galley Roll', players: [1, 8], rules: galley,
  color: '#c6a363', style: { letters: '#f1e1b9', plate: '#29474b' }, music: 'silent',
  mood: { ...day, sun: ['#cedde4', 1.7], sky: ['#a9c4cf', '#8b7255', 1.05], fog: ['#627e89', 0.013], zenith: '#526b7c', direction: [-30, 40, 20], lamps: [12, 1.6, 2], exposure: 1.18, saturation: 0.98, bloom: 0.3 },
  winner: (w) => w.state.delivered >= GOAL ? 'Dinner survived!' : `${w.state.delivered} dinners made it!`,
  floor: true,
  view(camera, w) {
    clock = w.clock;
    const distance = Math.max(1, 1.1 / camera.aspect);
    camera.fov = 38;
    camera.position.set(7.2 * distance, 14.8 * distance, 17.3 * distance);
    camera.lookAt(0, 0.3, -1.5);
    camera.updateProjectionMatrix();
    return true;
  },
  pose(_id, _count, p) {
    const tilt = -roll(clock) * 0.16, x = p.x, y = deck(p.z);
    p.x = x * Math.cos(tilt) - y * Math.sin(tilt);
    p.y += x * Math.sin(tilt) + y * Math.cos(tilt);
  },
  buttons: [{ label: 'Work', key: 'KeyE', action: { type: 'work' } }, { label: 'Throw', key: 'KeyF', action: { type: 'throw' } }],
  event: (event, _me, sound) => sound.effect(event === 'creak' ? 'creak' : event === 'wash' ? 'groan' : event === 'serve' ? 'land' : event === 'chop' ? 'step-planks' : 'jump'),
  scene,
});
