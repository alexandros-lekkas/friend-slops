import { game } from '../../src/games/game';
import { box, shape, surface, solid, tube } from '../../src/render/kit';
import { WOOD_X } from '../../src/render/patterns';
import { palm, rock } from '../../src/render/plants';
import hurdle from './gate';
import { hop } from './rules';

export default game({
  title: 'Hop the Line', players: [1, 8], rules: hop,
  color: '#ffc044', style: { letters: '#fffcec', plate: '#134879' },
  winner: (w) => w.state.winner < 0 ? 'Time’s up!' : w.state.winner,
  scores: (w) => w.players.map((p) => Math.min(100, Math.max(0, Math.round(p.z * -50)))),
  prompt: (w) => 'Jump the stripe · ' + Math.max(0, Math.ceil(15 - w.clock)) + 's',
  shore: (x, z) => Math.min(-0.05, 1.1 - Math.hypot(x, z) * 0.11),
  inside: (_x, z, pad) => z > 7 - pad,
  scene(scene) {
    const end = hurdle();
    end.position.z = -5;
    end.scale.y = 0.72;
    scene.add(end, solid([
      ...Array.from({ length: 22 }, (_, i) => shape(box(14, 0.45, 0.59), i % 2 ? '#b76532' : '#c47c4c', WOOD_X, { at: [0, -0.225, i * 0.6 - 6] })),
      shape(box(14, 0.015, 0.25), '#fff4af', WOOD_X, { at: [0, 0, -2] }),
      shape(box(14, 2.6, 0.2), '#134879', WOOD_X, { at: [0, 1.3, 7.1] }),
    ], surface));
    for (const [i, x, z] of [[0, -8.6, -3], [1, 8.4, -5.4], [2, 8.2, 2]]) {
      const thing = solid([i ? palm() : rock()], surface);
      thing.position.set(x, -0.05, z);
      thing.rotation.y = i * 2.1;
      scene.add(thing);
    }
    // Whoever is in front wears the hat.
    const hat = solid([shape(tube(0.02, 0.2, 0.42), '#ee5145', WOOD_X, { at: [0, 0.2, 0] })], surface);
    return ({ players }, _dt, _seconds, _me, people) => {
      const first = players.reduce((a, b) => b.z < a.z ? b : a);
      people[first.id].head.add(hat);
    };
  },
});
