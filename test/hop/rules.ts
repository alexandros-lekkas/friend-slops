import { walking } from '../../src/games/party/walking';

/** First over the stripe in the air. Crossing on foot costs another run. */
export const hop = walking({
  create: () => ({ winner: -1 }),
  fence(p) {
    p.x = Math.min(6.6, Math.max(-6.6, p.x));
    p.z = Math.min(6.2, p.z);
  },
  step({ players, state }) {
    for (const p of players) {
      if (!p.here || p.z > -2) continue;
      if (!p.grounded) { state.winner = p.id; break; }
      p.z = p.vz = 0;
    }
  },
  over: (w) => w.state.winner >= 0 || w.clock >= 15,
});
