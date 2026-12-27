import { game } from '../../src/games/game';
import { box, shape, surface, solid } from '../../src/render/kit';
import { WOOD_X } from '../../src/render/patterns';
import hurdle from './gate';
import { hop } from './rules';

export default game({
  title: 'Hop the Line', players: [1, 8], rules: hop,
  winner: (w) => w.state.winner < 0 ? 'Time’s up!' : w.state.winner,
  prompt: (w) => 'Jump the stripe · ' + Math.max(0, Math.ceil(15 - w.clock)) + 's',
  scene(scene) {
    const end = hurdle();
    end.position.z = -5;
    end.scale.y = 0.72;
    scene.add(end, solid([
      ...Array.from({ length: 22 }, (_, i) => shape(box(14, 0.45, 0.59), i % 2 ? '#b76532' : '#c47c4c', WOOD_X, { at: [0, -0.225, i * 0.6 - 6] })),
      shape(box(14, 0.015, 0.25), '#fff4af', WOOD_X, { at: [0, 0, -2] }),
    ], surface));
  },
});
