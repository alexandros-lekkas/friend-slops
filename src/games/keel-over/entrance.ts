import { Quaternion, Vector3, type Object3D } from 'three';
import { day } from '../../render/light';
import { game } from '../game';
import { age, ankle, beam, deck, KEEL, keel, LAST, leader, LENGTH, rested, SEA } from './rules';
import { fjord, played } from './scenery';

const [TURN, AXIS, MIDDLE] = [new Quaternion(), new Vector3(), new Vector3()];
/** Turns a drawn person about their middle. */
function tip(root: Object3D, x: number, z: number, angle: number, middle = 0.8) {
  TURN.setFromAxisAngle(AXIS.set(x, 0, z).normalize(), angle);
  root.position.add(MIDDLE.set(0, middle, 0)).sub(new Vector3(0, middle, 0).applyQuaternion(TURN));
  root.quaternion.premultiply(TURN);
}
/** A raft on the tilt over a wave, for a phone's button. */
const ROCK = '<svg class="ui-icon" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M8 27L40 13" stroke-width="8"/><path d="M5 39q5-6 9.500 0t9.500 0 9.500 0 9.500 0" stroke-width="5"/></g></svg>';
/** Who this browser plays. `follow` is asked before `view`, which does not say. */
let mine = 0, zoom = 1, pan = 0, near = 0, lift = 0;

export default game({
  title: 'Keel Over', players: [1, 8], rules: keel,
  color: '#f0a04b', style: { letters: '#fff1d3', plate: '#234a4b' }, music: 'happy-seaside',
  sounds: ['heavy-thud', 'soft-thud', 'splash-big', 'water-plop', 'bucket-slosh', 'wood-split', 'rope-pull', 'rope-snap', 'fall-whistle', 'ref-whistle', 'crowd-cheer'],
  mood: { ...day, direction: [-26, 17, -30], sun: ['#ffd49a', 4.3], sky: ['#d6e6f0', '#c2b093', 1.75],
    zenith: '#4d86b8', fog: ['#bccbd2', 0.0036], exposure: 1.16, saturation: 1.12, contrast: 1.04, lamps: [6, 1.6, 1] },
  scene: fjord, floor: (w, id) => w.players[id].grounded, scores: w => w.players.map(p => w.state.wins[p.id]),
  tension: w => w.state.rest ? 0 : Math.min(1, Math.max(0, (age(w) - LAST + 4) / 8)),
  follow: (_w, seat) => { mine = seat; return { x: 0, y: 0, z: 0 }; },
  view(camera, w, dt, stage) {
    played.world = stage ? undefined : w;
    if (stage) { zoom = lift = 1; pan = near = 0; return false; }
    // Nearer as the raft gets smaller. An upright phone looks from higher up and goes along with you.
    const tall = camera.aspect < 0.9, me = w.players[mine], ease = 1 - Math.exp(-dt * 1.6);
    zoom += (1 - w.state.broken * 0.08 - zoom) * ease;
    pan += ((tall && me ? Math.max(-4.4, Math.min(4.4, me.x * 0.72)) : 0) - pan) * (1 - Math.exp(-dt * 2.6));
    // Room at the bottom for whoever swims there, and none of the count over your own head.
    const front = w.players.some(p => p.here && w.state.wet[p.id] && p.z > 4);
    near += ((front ? me && w.state.wet[mine] && me.z > 4 ? 1.7 : 1.1 : 0) - near) * ease;
    lift += ((w.clock ? 0 : 1) - lift) * ease;
    const far = tall ? 8.2 / camera.aspect * zoom : Math.max(11.2, 12.4 / camera.aspect) * zoom;
    camera.position.set(pan, far * (tall ? 0.5 : 0.47), far * (tall ? 0.9 : 1) + near);
    camera.lookAt(pan, (tall ? 1.6 : 0.5) + lift * 0.9, near - 0.35);
    camera.fov = 52;
    camera.updateProjectionMatrix();
    return true;
  },
  arms(w, id, t, actor) {
    const s = w.state, p = w.players[id], since = w.clock - s.wind[id], root = (actor as unknown as { root: Object3D }).root;
    const wet = s.wet[id], flying = !wet && s.thrown[id] > w.clock && !p.grounded, climbs = wet && s.climb[id] > 0;
    const edge = Math.abs(p.x) > beam(w) - 0.75 || Math.abs(p.z) > LENGTH - 0.75;
    const swims = wet && !climbs && Math.hypot(p.vx, p.vz) > 1;
    if (flying) tip(root, p.vz, -p.vx, (0.75 - (s.thrown[id] - w.clock)) * 8.2);
    else if (swims) tip(root, Math.cos(p.yaw), -Math.sin(p.yaw), 0.6, 1.3);
    else if (wet) root.position.y += 0.07 * Math.sin(t * 2.6 + id);
    else if (p.grounded) {
      // Lean against the slope.
      const a = Math.hypot(s.heelX, s.heelZ);
      if (a > 0.05) tip(root, s.heelZ, -s.heelX, -a * 0.8, 0);
    }
    for (const side of [0, 1]) {
      const sign = side ? 1 : -1, wave = Math.sin(t * 9 + side * Math.PI);
      if (s.rest && s.victor === id) actor.arms(side, -2.7 + 0.3 * Math.sin(t * 11), sign * 0.35, -0.3);
      else if (climbs) actor.arms(side, -2.5 + s.climb[id] * 1.6, sign * 0.3, -0.5);
      else if (wet && since < 0.45) actor.arms(side, -2.9 + since * 4.5, sign * 0.25, -0.2);
      else if (swims) actor.arms(side, -1.6 + Math.sin(t * 7 + side * Math.PI) * 1.4, sign * 0.3, -0.3);
      else if (wet) actor.arms(side, -2.2 + wave * 0.5, sign * 0.85, -0.5);
      else if (flying) actor.arms(side, -1.7 + wave * 1.1, sign * 1.35, -0.4);
      else if (since < 0.5) actor.arms(side, since < 0.14 ? 0.55 : -1.62, sign * 0.16, since < 0.14 ? -1.5 : -0.05);
      else if (edge && !s.done && !s.rest) actor.arms(side, wave * 1.25, sign * 1.18, -0.4);
    }
  },
  winner: w => leader(w) < 0 ? 'Draw' : leader(w),
  prompt(w, me) {
    const s = w.state, now = age(w), by = s.by[me];
    if (s.rest) return s.victor < 0 ? 'Everybody is wet!' : s.victor === me ? 'You stayed dry!' : w.players[s.victor].name + ' stayed dry!';
    if (s.wet[me]) {
      if (now >= LAST - 4 && now < LAST) return 'Last chance to climb!';
      if (now < LAST) return w.clock - s.fell[me] < 1.6 && by >= 0 ? w.players[by].name + ' got you!' : 'Swim to the raft!';
      return now < LAST + 2.5 ? 'No more climbing back!' : 'Pull them in!';
    }
    if (now >= KEEL - 1) return 'She’s going over!';
    if (now >= LAST && now < LAST + 2.5) return 'It’s breaking up!';
    if (now < (s.round === 1 ? 5 : 2.5)) return s.round === 1 ? 'Last one dry wins' : 'Round ' + s.round;
    if (s.surprise >= 0 && w.clock - s.surpriseAt < 2) return ['A log!', 'A fish!', 'Gulls!'][s.surprise] ?? '';
    return deck(w, w.players[me].x, w.players[me].z) < SEA + 0.25 ? 'You’re sinking!' : '';
  },
  buttons: [{
    label: (w, me) => w.state.rest ? '' : !w.state.wet[me] ? 'Shove' : ankle(w, me) ? 'Pull' : 'Rock',
    icon: (w, me) => !w.state.wet[me] ? 'push' : ankle(w, me) ? 'pull' : ROCK,
    key: 'KeyE', action: { k: 'shove' }, ready: rested,
  }],
  event(e, me, audio, juice) {
    audio.effect(e.name, { at: e.at });
    if (e.hit === me) juice.kick();
    if (e.name === 'wood-split') juice.shake();
  },
});
