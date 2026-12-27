import { game } from '../game';
import { closing, heist, loot, stuck, target } from './rules';
import { hall, hands, heard, moonlight, retreat, stance } from './scene';

export default game({
  title: 'The Golden Goose', players: [1, 8], rules: heist, mood: moonlight, scene: hall,
  color: '#ffc044', style: { letters: '#fff0cb', plate: '#17393a' }, music: 'sneaky',
  tension: (w, me) => w.state.lift.includes(me) ? 1 : w.clock > closing - 15 ? 0.9 : Math.min(0.6, loot(w.state.bags[me]) / 10),
  sounds: ['glass-clink', 'cloth-flap', 'toy-squeak', 'rubber-squeak', 'ref-whistle', 'fall-whistle', 'metal-clang', 'crowd-clap', 'crowd-cheer', 'spring-release', 'wood-creak', 'metal-rattle'],
  inside: (x, z, pad) => Math.abs(x) + pad > 12.4 || z - pad < -18.9 || z + pad > 6.9,
  pose: (id, _count, runner) => stance(id, runner),
  arms: (w, id, time, person) => hands(w, id, time, { arms: person.arms.bind(person) }),
  // Nothing of the round goes through here. It is how the camera takes a step back.
  props(_scene, camera) {
    let me: number | undefined;
    return { press() {}, frame(s) { me = s?.me; return undefined; }, pose(_actor, id) { if (!id) retreat(camera, me); } };
  },
  scores: w => w.players.map(p => w.state.bags[p.id].safe),
  winner(w) {
    const best = Math.max(...w.players.map(p => w.state.bags[p.id].safe));
    const leaders = w.players.filter(p => w.state.bags[p.id].safe === best);
    return !best ? 'Empty bags!' : leaders.length === 1 ? leaders[0].id : 'Draw!';
  },
  buttons: [{
    label: (w, me) => target(w, w.players[me])?.label ?? 'Grab', key: 'KeyE', action: { k: 'take' }, icon: 'take',
    ready: (w, me) => !stuck(w, me) && !!target(w, w.players[me]),
  }],
  event: (e, _me, sound) => heard(e, sound),
  prompt(w, me) {
    const b = w.state.bags[me], { lift } = w.state;
    if (w.clock < b.box) return 'You’re on show!';
    if (w.clock < b.until) return b.note;
    if (lift.includes(me)) return lift.length === 2 ? 'To the van, both of you' : 'Need a hand!';
    if (loot(b) >= 4 || b.things.length && w.clock > closing - 12) return 'To the van';
    return w.clock < 6 ? 'Rob the museum' : '';
  },
});
