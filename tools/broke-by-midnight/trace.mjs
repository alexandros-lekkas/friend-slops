// Whole-game regression trace. Run on both revisions and diff stdout.
import { createHash } from 'node:crypto';
import { runnerImport } from 'vite';

const { module: { Game } } = await runnerImport('./src/games/broke-by-midnight/sim/game.ts');
const { module: { PLACES } } = await runnerImport('./src/games/broke-by-midnight/sim/room.ts');
const games = [...new Set(PLACES.map((p) => p.kind))];

for (const seed of [1, 555, 163, 87964, 23]) {
  const hash = createHash('sha256');
  let random = seed, draws = 0, events = 0;
  const g = new Game(undefined, () => {
    draws++;
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    return random / 2 ** 32;
  });
  const w = g.world;
  const played = new Set();
  for (let i = 0; i < 6; i++) g.join('Bot' + i, i);
  function seat(i, kind) {
    const s = PLACES.findIndex((p) => p.kind === kind);
    g.act(i, { k: 'leave' });
    const { x, z } = PLACES[s].seats[0];
    Object.assign(w.players[i], { x, z });
    g.act(i, { k: 'sit', s });
  }
  let day = 0, start = 0, tick = 0;
  for (; tick < 100000 && w.phase !== 'over'; tick++) {
    if (tick === 0) { seat(0, 'slots'); g.act(0, { k: 'bet', amt: 20, pick: 0 }); }
    if (tick === 210) g.act(0, { k: 'start' });
    if (w.phase === 'day') {
      // Fund each day so all games get a turn, some nights rich enough to pay early.
      if (w.day !== day) { day = w.day; start = tick; for (const p of w.players) p.cash = seed % 2 === 0 ? 50000 : 900; }
      const n = tick - start;
      if (n % 600 === 0) for (let i = 0; i < 6; i++) seat(i, games[(n / 600 + i * 3 + day - 1) % games.length]);
      for (let i = 0; i < 6; i++) {
        const p = w.players[i], t = w.tables[p.at];
        if (!t || n % 12) continue;
        const kind = PLACES[p.at].kind, b = t.bets.find((b) => b.p === i);
        const act = (k, extra = {}) => g.act(i, { k, ...extra });
        if (kind === 'shop') act('buy', { item: ['shoe', 'glove', 'rope', 'coffee'][i % 4] });
        else if (kind === 'sink') act('scrub');
        else if (kind === 'shark') { if (n > 11000 && seed % 2 === 0) act('pay'); }
        else if (!b || kind === 'plinko') {
          if (kind === 'roulette' && n > 11400 && seed % 2 === 1) act('bets', { bets: [1, 15, 37].map((p) => [p, 20]) });
          else if (kind === 'poker') act('again');
          else {
            const picks = { roulette: 37 + i, craps: i % 2, wheel: i % 4, horses: i % 5, hilo: (t.rank ?? 7) > 7 ? 1 : 0 };
            act('bet', { amt: 5 + i, pick: picks[kind] ?? 0 });
          }
        } else if (kind === 'craps') act('roll');
        else if (t.phase === 'run') {
          if (kind === 'mines') b.cards.length >= 5 ? act('grab') : act('open', { tile: b.cards.length });
          if (kind === 'blackjack') act(i % 3 === 0 ? 'double' : b.cards.length < 3 ? 'hit' : 'stand');
          if (kind === 'poker') { act('keep', { bits: 3 + i }); act(n % 5 === 0 ? 'raise' : 'call'); }
          if (kind === 'rocket' && w.clock - t.since > 0.5 + i) act('grab');
        }
      }
    }
    g.step();
    for (const e of g.events) if (e.k === 'result') played.add(PLACES[e.s].kind);
    hash.update(JSON.stringify([w, g.events, draws]));
    events += g.events.length;
    g.events = [];
  }
  console.log(seed, tick, w.day, w.phase, draws, events, played.size, hash.digest('hex'));
}
