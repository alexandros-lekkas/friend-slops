import { game } from '../game';
import { hands, hotel, lampSpot, midnight, start } from './scene';
import { byDoor, inn, lampAt, LENGTH, scares, type World } from './rules';

const out = (w: World, me: number) => !w.state.lanterns[me]?.held && me !== w.state.ghost;
/** The camera stays out of the front of the floor you are on, and does not drop far over its edge. */
let floor = 0;

export default game({
  title: 'Last Light Inn', players: [1, 8], rules: inn, mood: midnight,
  color: '#ffb648', style: { letters: '#f8e8c4', plate: '#1f2c50' }, music: 'haunted',
  tension: (w) => Math.max(w.state.hold > 0 ? 1 : 0, (w.clock - LENGTH + 40) / 40, 0),
  sounds: ['gate-slam', 'heavy-thud', 'cloth-flap', 'metal-drop', 'glass-clink', 'wood-creak', 'steam-jet', 'rubber-squeak', 'crowd-cheer'],
  winner: (w) => w.state.winner === 'friends' ? 'The lights stay on!' : w.state.winner === 'ghost' ? 'Good night! The ghost wins' : 'Draw',
  scores: (w) => w.state.points,
  // The ghost has a bedsheet of its own. The ordinary body and name must never show through it.
  visible: (w, id) => !w.state.started || id !== w.state.ghost,
  inside: (x, z, pad) => Math.abs(x) < 7.3 + pad && (z < -floor * 12 - 4.05 + pad || floor > 0 && z > -floor * 12 + 6.2 - pad),
  pose: (id, _count, runner) => start(id, runner),
  arms: (w, id, time, person) => hands(w, id, time, { arms: person.arms.bind(person) }),
  prompt(w, me) {
    const { ghost, hold } = w.state;
    if (me === ghost) return w.clock < 9 ? 'You are the ghost! Put out the lamps' : hold > 0 ? 'Quick, put one out!' : '';
    if (out(w, me)) return 'Get your lantern!';
    if (hold > 0) return `Keep them lit! ${Math.ceil(5 - hold)}`;
    return w.clock < 9 ? `Light every lamp! ${w.players[ghost]?.name ?? ''} is the ghost` : '';
  },
  buttons: [
    { label: (w, me) => me === w.state.ghost ? 'Snuff' : out(w, me) ? 'Pick up' : 'Light', key: 'KeyE', action: { k: 'lamp' },
      ready: (w, me) => { const l = w.state.lanterns[me], p = w.players[me], wait = w.state.ready[me][0] - w.clock; return out(w, me) ? w.clock >= l.until - 7 && Math.hypot(l.x - p.x, l.z - p.z) < 1.7 : wait > 0 ? Math.max(0, 1 - wait / 6) : lampAt(w, me) >= 0; } },
    { label: (w, me) => me === w.state.ghost ? 'Boo' : '', key: 'KeyF', action: { k: 'boo' }, ready: (w, me) => { const wait = w.state.ready[me][1] - w.clock; return wait > 0 ? 1 - wait / 7 : w.players.some((q) => scares(w, me, q)); } },
    { label: (w, me) => me === w.state.ghost ? 'Slam' : '', key: 'KeyG', action: { k: 'door' }, ready: (w, me) => { const wait = w.state.ready[me][2] - w.clock; return wait > 0 ? 1 - wait / 8 : byDoor(w.players[me]); } },
  ],
  scene(scene, signal) {
    const draw = hotel(scene, signal);
    return (w, dt, seconds, me, people) => {
      floor = w.state.started && !w.state.winner ? Math.max(0, Math.min(2, Math.round(-(w.players[me]?.z ?? 0) / 12))) : 0;
      draw(w, dt, seconds, me, people);
    };
  },
  event(e, me, sound, juice) {
    if (e.k === 'light' || e.k === 'snuff') {
      const at = lampSpot(e.lamp);
      juice.burst(e.k === 'light' ? 'sparks' : 'dust', at.x, at.y, at.z, 0.9);
      if (e.k === 'light') { sound.effect('pickup', { at, rate: 1.15 }); sound.effect('glass-clink', { at, gain: 0.7, rate: 1.3 }); } else { sound.effect('steam-jet', { at, gain: 0.7, rate: 1.5 }); sound.effect('cloth-flap', { at, gain: 0.8, rate: 0.8, wait: 0.05 }); }
    }
    if (e.k === 'boo') {
      sound.effect('boo', { at: e.id, gain: 1.3 });
      sound.effect('metal-drop', { at: e.id, wait: 0.7, rate: 1.3 });
      if (e.id === me) juice.kick(0.5);
    } else if (e.k === 'door') {
      const at = { x: 0, y: e.floor * 3.6, z: -e.floor * 12 };
      sound.effect('gate-slam', { at, gain: 1.4, wait: 0.12 });
      sound.effect('wood-creak', { at, gain: 0.8, wait: 3.4 });
      for (const z of [-1.6, 0, 1.6]) juice.burst('dust', 0, at.y, at.z + z, 1.4);
      if (floor === e.floor) juice.shake(0.1);
    } else if (e.k === 'pick') sound.effect('pickup', { at: e.id });
  },
});
