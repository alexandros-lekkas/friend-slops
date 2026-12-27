import { game } from '../game';
import { day } from '../../render/light';
import { galley, goal, instruction } from './rules';
import { scene } from './scene';
export default game({
  title: 'Galley Roll', players: [1, 8], rules: galley,
  color: '#c6a363', style: { letters: '#f1e1b9', plate: '#29474b' }, music: 'silent',
  mood: { ...day, sun: ['#cedde4', 1.7], sky: ['#a9c4cf', '#8b7255', 1.05], fog: ['#627e89', 0.013], zenith: '#526b7c', direction: [-30, 40, 20], lamps: [12, 1.6, 2], exposure: 1.18, saturation: 0.98, bloom: 0.3 },
  winner: (w) => w.state.delivered >= goal(w) ? 'Dinner survived!' : `${w.state.delivered} dinners made it!`,
  prompt: instruction,
  buttons: [{ label: 'Work', key: 'KeyE', action: { type: 'work' } }, { label: 'Throw', key: 'KeyF', action: { type: 'throw' } }],
  inside: (x, z, pad) => Math.abs(x) > 5.9 - pad || z < -5.5 + pad || z > 5.8 - pad,
  event: (event, _me, sound) => sound.effect(event === 'serve' ? 'land' : event === 'chop' ? 'step-planks' : 'jump'),
  scene,
});
