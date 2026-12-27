/** Many rounds of one game, as lines of a table: how long, who wins, what broke. Only `npm run test:long` asks for it. */
import { play, type AnyGame, type How, type Played } from './everygame';

const HOWS: How[] = ['bots', 'still', 'mash', 'leave', 'host', 'crash'];
/** Whoever is ahead, also in a game that names no single winner. */
export function best({ winner, scores }: Played): number {
  if (typeof winner === 'number') return winner;
  const top = Math.max(...scores), at = scores.indexOf(top);
  return top > 0 && scores.lastIndexOf(top) === at ? at : -1;
}
const count = (list: (string | number)[]) => {
  const n = new Map<string, number>();
  for (const x of list) n.set(String(x), (n.get(String(x)) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round(v / list.length * 100)}%`).join(', ');
};

export function report(name: string, g: AnyGame, rounds = 20): string[] {
  const lines: string[] = [];
  for (const how of HOWS) for (const seats of [1, 2, 4, 8]) {
    const played: Played[] = [], faults: string[] = [];
    let differ = 0;
    for (let seed = 0; seed < (how === 'bots' ? rounds * 3 : rounds); seed++) {
      const r = play(g, { seats, how, seed });
      played.push(r);
      for (const f of r.faults) faults.push(`${f} (seed ${seed})`);
      if (seed < 2 && play(g, { seats, how, seed }).world !== r.world) differ++;
    }
    const times = played.map((r) => r.seconds).sort((a, b) => a - b);
    const words = played.map((r) => typeof r.winner === 'string' ? r.winner.replace(/\d+/g, '#') : 'a seat');
    lines.push(`${name} · ${how} ${seats} · ${times[0].toFixed(0)}/${times[times.length >> 1].toFixed(0)}/${times.at(-1)!.toFixed(0)} s · ahead: ${count(played.map(best))} · ${count(words)}${differ ? ' · DIFFERS BETWEEN RUNS' : ''}${faults.length ? ` · FAULTS ${faults.length}: ${faults.slice(0, 3).join('; ')}` : ''}`);
  }
  // One thing only, against bots. Whoever wins with it nearly always has found the winning trick.
  const acts = [-1, ...(g.buttons ?? []).map((_, i) => i)], tricks: { text: string; won: number; result: string }[] = [];
  for (const act of acts) for (let way = 0; way < 9; way++) for (const jump of [false, true]) {
    const angle = way * Math.PI / 4;
    const trick = { act, every: 6, jump, mx: way < 8 ? Math.sin(angle) : 0, mz: way < 8 ? Math.cos(angle) : 0 };
    const played = Array.from({ length: Math.ceil(rounds / 3) }, (_, seed) => play(g, { seats: 4, how: 'bots', seed, trick }));
    tricks.push({
      text: `${act < 0 ? 'no button' : g.buttons![act].label} ${way < 8 ? `towards ${way * 45}°` : 'standing'}${jump ? ' jumping' : ''}`,
      won: played.filter((r) => best(r) === 0).length / played.length, result: count(played.map((r) => typeof r.winner === 'string' ? r.winner.replace(/\d+/g, '#') : 'a seat')),
    });
  }
  tricks.sort((a, b) => b.won - a.won);
  lines.push(`${name} · tricks · ${tricks.slice(0, 4).map((t) => `${t.text}: ${Math.round(t.won * 100)}% (${t.result})`).join(' | ')}`);
  return lines;
}
