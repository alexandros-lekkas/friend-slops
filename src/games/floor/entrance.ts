import { Vector3 } from 'three';
import { goldenHour } from '../../render/light';
import { game } from '../game';
import { antics, roofCamera } from './fall';
import { garden } from './garden';
import { glazing } from './glass';
import { floor, LAND, LAST, WITHER, type Sound, type World } from './rules';

let seat = 0, eye = 5, now: World | undefined;
let camera = roofCamera();
const touch = matchMedia('(pointer: coarse)').matches;
const sun: [number, number, number] = [-46, 24, -30];

const sounds: Partial<Record<Sound['kind'], [name: string, gain?: number, rate?: number]>> = {
  tick: ['glass-clink', 0.35], snap: ['glass-crack', 0.5, 1.25], crack: ['glass-crack', 0.8], stomp: ['heavy-thud', 0.9],
  fall: ['glass-shatter'], leaves: ['cloth-flap', 0.9, 0.8], splat: ['water-plop', 0.9, 0.8], toss: ['snowball-hit', 0.35, 1.5],
  climb: ['spring-release', 0.8, 0.8], back: ['rubber-bounce', 0.8], win: ['crowd-cheer'], ring: ['ref-whistle', 0.55, 0.9],
};

export default game({
  title: 'Under Glass',
  color: '#efb65c', style: { letters: '#f7efd8', plate: '#1f4740' },
  players: [1, 8], rules: floor,
  mood: {
    ...goldenHour, direction: sun, sun: ['#ffc27c', 4.6], sky: ['#b5d3f2', '#5f7a4c', 0.92],
    fog: ['#a8bfae', 0.0062], zenith: '#3f82b4', exposure: 1.12, saturation: 1.08, contrast: 1.09, skin: [0.66, 1.04, 1.22],
  },
  music: 'race',
  tension: ({ state: s }, me) => s.end || !s.tick ? 0 : s.fell[me] ? 0.35 : Math.min(1, s.tick / LAST),
  sounds: [...Object.values(sounds).map(([name]) => name), 'fall-whistle', 'crowd-groan'],
  follow(w, me) {
    // A new round starts with a new camera. A guest's world is the same round with every message.
    if (!now || w.state.tick < now.state.tick || w.state.tick < 3) camera = roofCamera();
    now = w;
    seat = me;
    return w.players[me];
  },
  view(cam, w, dt, stage) {
    eye = 5;
    if (stage || !w.players[seat]) return false;
    camera(cam, w, seat, dt);
    eye = cam.position.y;
    return true;
  },
  winner: ({ state: s }) => s.winner >= 0 ? s.winner : 'All in the ferns!',
  buttons: [{ label: 'Smash', key: 'KeyE', action: { k: 'stomp' } }],
  prompt: ({ state: s, players }, me) => {
    if (!s.tick || s.end) return '';
    const e = touch ? '' : document.body.dataset.pad === undefined ? 'E: ' : 'X: ';
    const hit = players.find((p) => s.by[p.id] === me && s.tick - s.fell[p.id] < 110);
    if (s.up[me]) return 'Up you go!';
    if (hit) return 'You dropped ' + hit.name + '!';
    if (s.fell[me]) {
      const by = players[s.by[me]];
      if (s.tick - s.fell[me] < LAND + 70) return by ? by.name + ' dropped you!' : 'Splat!';
      // Known by now, and it would hide whoever stands right above.
      if (s.thrown[me] > s.fell[me]) return '';
      return s.tick < WITHER ? e + 'Drop a friend, climb back' : e + 'Drop them all!';
    }
    if (s.tick < 420) return touch ? 'Run! Smash their glass' : 'Keep moving · ' + e + 'smash a friend’s glass';
    if (s.tick >= LAST && s.tick < LAST + 150) return 'The roof is going!';
    return players.filter((p) => p.here && !s.fell[p.id]).length + ' still up';
  },
  event(e, me, sound) {
    const [name, gain = 1, rate = 1] = sounds[e.kind]!, p = now?.players[e.id], q = now?.players[me];
    const own = e.id === me || e.id < 0 || e.by === me, dx = p && q ? p.x - q.x : 0, far = p && q ? Math.hypot(dx, p.z - q.z) : 0;
    // Others make noise by how near they are. Their footing is nobody's business.
    if (!own && (e.kind === 'tick' || e.kind === 'snap')) return;
    sound.effect(name, { gain: gain * (own ? 1 : 0.75 / (1 + far * 0.14)), rate, pan: own ? 0 : Math.max(-0.8, Math.min(0.8, dx / 9)) });
    if (e.kind === 'fall' && own) sound.effect(e.id === me ? 'fall-whistle' : 'crowd-groan', { gain: 0.6 });
  },
  arms({ state: s }, id, time, actor) {
    const air = s.tick - s.thrown[id];
    if (s.end && s.winner === id) for (const side of [0, 1]) actor.arms(side, -2.8 + Math.sin(time * 9) * 0.2, side ? -0.3 : 0.3, -0.25);
    else if (s.thrown[id] && air < 18) actor.arms(1, -2.9 + (air / 18) * 2, 0, -0.3);
    else if (s.up[id]) for (const side of [0, 1]) actor.arms(side, -2.6 + Math.sin(time * 12 + side * Math.PI) * 0.35, 0, -0.6);
  },
  scene(scene) {
    garden(scene);
    const draw = glazing(scene, new Vector3(...sun).normalize()), animate = antics(scene);
    return (w, dt, seconds, me, people) => {
      animate(w, people, dt, seconds);
      draw(w, me, seconds, eye);
    };
  },
});
