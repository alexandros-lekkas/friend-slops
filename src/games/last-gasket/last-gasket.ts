import { keyOf } from '../../settings';
import { game } from '../game';
import { build, mood, type Boat } from './cabin';
import { BOW, HELM, SCOPE, STERN, WIDTH, docked, nearby, rules, wanted } from './rules';
import './last-gasket.css';

let boat: Boat | undefined;

export default game({
  title: 'Last Gasket',
  players: [1, 8],
  rules,
  winner: (w) => docked(w) ? 'Home and dry!' : 'Glug.',
  mood,
  style: { letters: '#ffe9bd', plate: '#23302f' },
  color: '#f0b04c',
  scene(scene, signal) {
    const made = boat = build(scene, signal);
    return made.draw;
  },
  props: (_scene, camera) => boat!.props(camera),
  follow: (w, seat) => { const { x, y, z } = w.players[seat]; return { x, y: y + boat!.lift(x, z), z }; },
  pose(id, _count, p) {
    if (!id) boat!.aim();
    p.y += boat!.lift(p.x, p.z);
  },
  arms(w, id, t, actor) {
    const p = w.players[id], at = nearby(p), { state: s, clock } = w, both = (lift: number, spread: number, bend: number) => { for (const side of [0, 1]) actor.arms(side, lift, (side ? -1 : 1) * spread, bend); };
    if (s.fate === 'home') return both(-2.7 + Math.sin(t * 11 + id) * 0.3, 0.35, -0.2);
    if (boat!.lift(p.x, p.z) > 0.05) for (const side of [0, 1]) actor.arms(side, -1.5 + Math.sin(t * 9 + side * Math.PI) * 0.9, (side ? -1 : 1) * 0.7, -0.5);
    else if (Math.hypot(p.vx, p.vz) > 1.2 || at < 0) return;
    else if (at === HELM) for (const side of [0, 1]) actor.arms(side, -1.15 + (side ? -1 : 1) * s.wheel * 0.3, 0.1, -0.35);
    else if (at === SCOPE) both(-1.35, 0.35, -0.6);
    else if (at === 2 && s.stroke.by === id && clock - s.stroke.at < 0.6) both(-1.2 + Math.sin((clock - s.stroke.at) * 12) * 0.5, 0.12, -0.3);
    else if (at >= 4 && s.fixer[at - 4] === id && s.fixing[at - 4] > clock) for (const side of [0, 1]) actor.arms(side, -1.25 + Math.sin(t * 13 + side * Math.PI) * 0.35, (side ? -1 : 1) * 0.15, -0.4);
  },
  inside: (x, z, pad) => Math.abs(x) > WIDTH - 0.35 - pad || z < BOW + pad || z > STERN - 0.25 - pad,
  music: 'storm',
  tension: ({ state: s }) => s.fate ? 0 : Math.min(1, s.water * 1.35 + (s.lamp ? 0 : 0.2)),
  sounds: ['metal-clang', 'metal-rattle', 'steam-jet', 'splash-big', 'bucket-slosh', 'bubble-trail', 'heavy-thud', 'glass-crack', 'key-turn', 'rubber-squeak', 'wood-creak', 'crowd-cheer', 'crowd-groan', 'glass-clink'],
  event(e, _me, sound) {
    boat?.event(e);
    const play = (name: string, gain = 1, rate = 1, wait = 0) => sound.effect(name, { gain, rate, wait });
    if (e.k === 'burst') { play('metal-clang'); play('steam-jet', 1.1); }
    else if (e.k === 'hiss') play('steam-jet', 0.25 + (e.i ?? 1) * 0.07, 0.8 + Math.random() * 0.25);
    else if (e.k === 'sealed') { play('key-turn'); play('rubber-squeak', 0.8, 0.8); }
    else if (e.k === 'tight') { play('key-turn'); play('glass-clink', 1, 1.3, 0.12); }
    else if (e.k === 'dark') play('metal-clang', 0.9, 0.6);
    else if (e.k === 'light') play('key-turn', 1.2, 0.8);
    else if (e.k === 'squid') play('bubble-trail', 1.3, 0.7);
    else if (e.k === 'knock') { play('heavy-thud', 0.8, 1.2); play('rubber-squeak', 1, 0.65); }
    else if (e.k === 'ring') { play('bell', 0.35, 2 + (e.i ?? 0) * 0.25); }
    else if (e.k === 'wheel') play('wood-creak', 0.7);
    else if (e.k === 'stroke') play('bucket-slosh', 0.7, 0.9 + Math.random() * 0.2);
    else if (e.k === 'pass') play('bubble-trail', 0.8);
    else if (e.k === 'crash') { play('heavy-thud', 1.6, 0.7); play('splash-big'); play('glass-crack', 1.1, 1, 0.08); play('metal-rattle', 1.1, 0.8, 0.15); }
    else if (e.k === 'sunk') { play('splash-big', 1.2, 0.7); play('bubble-trail', 1.4, 0.6, 0.6); play('crowd-groan', 1, 0.9, 1); }
    else if (e.k === 'home') { play('splash-big'); play('horn', 0.8, 1, 0.3); play('crowd-cheer', 1.1, 1, 0.9); play('gull', 1, 1, 1.8); }
  },
  // The keys for what can be done here, and nothing else. The boat says the rest.
  prompt(w, me) {
    const at = nearby(w.players[me]), pad = document.body.dataset.pad !== undefined, flag = document.body.dataset;
    const key = (deed: 'KeyE' | 'KeyF' | 'KeyG', button: string) => pad ? button : keyOf(deed).replace(/^Key/, '');
    const now = wanted(w, at);
    if (at > SCOPE) { const where = now ? 'crew' : 'away'; if (flag.gasket !== where) flag.gasket = where; }
    if (!now || matchMedia('(pointer: coarse)').matches) return '';
    if (at > SCOPE || (at === SCOPE && w.state.squid)) return key('KeyE', 'X');
    return `${key('KeyF', 'Y')} ◀   ${key('KeyE', 'X')} ▲   ${key('KeyG', 'B')} ▶`;
  },
  buttons: [
    { label: '▲', icon: 'up', key: 'KeyE', action: { control: 'use' } },
    { label: '◀', icon: 'left', key: 'KeyF', action: { control: 'port' } },
    { label: '▶', icon: 'right', key: 'KeyG', action: { control: 'starboard' } },
  ],
});
