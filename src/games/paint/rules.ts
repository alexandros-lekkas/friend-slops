import { walking, type Field } from '../party/walking';
import { bluff, sketches } from './sketch';

export const inks = ['#d34830', '#167c91', '#e89812', '#754ca4', '#38804a', '#c33470', '#2653b0', '#673b2c'];
export const limit = 240;
interface State {
  round: number; word?: string; fake: number; turn: number; until: number;
  lines: number[][]; lifted: boolean; votes: number[]; phase: 'paint' | 'vote' | 'show' | 'lost';
}
export type Studio = Field<State>;
export type Mark = { turn: number; points: number[]; lift: boolean } | { vote: number };
const random = () => crypto.getRandomValues(new Uint32Array(1))[0];
export const pack = (x: number, y: number) => Math.round(x) + Math.round(y) * 1024;
export const tally = (s: State, id: number) => s.votes.filter(v => v === id).length;
export function caught(s: State) {
  const counts = s.lines.map((_, id) => tally(s, id));
  return counts[s.fake] > Math.max(...counts.filter((_, id) => id !== s.fake));
}

function botLine(path: number[], fraction: number) {
  const points = [];
  for (let i = 2; i < path.length; i += 2) {
    for (let j = 0; j < 10; j++) {
      if ((i - 2 + j / 5) / (path.length - 2) > fraction) return points;
      const at = (k: number) => path[k-2] * (10-j) + path[k] * j;
      points.push(pack(at(i), at(i+1)));
    }
  }
  points.push(pack(path.at(-2)! * 10, path.at(-1)! * 10));
  return points;
}

// Keep the prompt out of Match.save(true), too. A guest may inherit the host
// while bluffing. Each painter remembers only their own private snapshot.
export function studio() {
  let card: { round: number; word: string } | undefined;
  function read(s: State) {
    if (s.word) card = { round: s.round, word: s.word };
    return card?.round === s.round ? card.word : undefined;
  }
  const base = walking<State, Mark, string>({
    create: () => ({ round: 0, phase: 'paint', fake: -1, turn: 0, until: 16, lines: [], votes: [], lifted: false }),
    bots: 4, bot: () => ({}),
    visible({ state: s }, seat) {
      const show = s.phase === 'show';
      return { ...s, word: seat === s.fake ? undefined : read(s), fake: show || seat === s.fake ? s.fake : -1,
        votes: s.votes.map((v, i) => show || i === seat ? v : -1) };
    },
    mend({ state: s }) {
      read(s);
      delete s.word;
      if (s.fake < 0) s.phase = 'lost';
    },
    valid(a) {
      if (!a || typeof a !== 'object') return false;
      if ('vote' in a) return Number.isInteger(a.vote);
      return Number.isInteger(a.turn) && typeof a.lift === 'boolean' && Array.isArray(a.points) &&
        a.points.length <= 24 && a.points.every(n => Number.isInteger(n) && n >= 0 && n <= pack(1000,750) && n % 1024 <= 1000);
    },
    act({ players, state: s }, id, a) {
      if (!players[id]?.here) return;
      if ('vote' in a) {
        if (s.phase === 'vote' && id !== a.vote && players[a.vote]?.here && s.votes[id] === -1) s.votes[id] = a.vote;
      } else if (s.phase === 'paint' && !s.lifted && id === s.turn && a.turn === id && s.lines[id]) {
        const line = s.lines[id];
        line.push(...a.points.slice(0, limit - line.length));
        s.lifted = a.lift || line.length === limit;
      }
    },
    step({ players, clock, state: s }, events) {
      if (!s.lines.length) {
        const words = Object.keys(sketches);
        s.round = random();
        card = { round: s.round, word: words[random() % words.length] };
        // The original host deals, so can never be the blind seat.
        s.fake = 1 + random() % (players.length - 1);
        s.lines = players.map(() => []);
        s.votes = players.map(() => -1);
      }
      if (s.phase === 'paint') {
        const p = players[s.turn], time = clock - s.until + 16;
        if (p.bot && time > 2 && !s.lifted) {
          const word = read(s);
          const path = word && p.id !== s.fake ? sketches[word][p.id - 1] : bluff;
          s.lines[p.id] = botLine(path, (time-2) / 4);
          s.lifted = time >= 6;
        }
        if (p.here && clock < s.until && (!s.lifted || time < 8)) return;
        events.push('turn');
        if (++s.turn < players.length) s.until = clock + 16;
        else { s.phase = 'vote'; s.until = clock + 22; }
        s.lifted = false;
      } else if (s.phase === 'vote') {
        for (const p of players) {
          if (!p.here || !p.bot || s.votes[p.id] !== -1 || s.until - clock > 14 - p.id) continue;
          const others = players.filter(q => q.here && q !== p);
          // A dubious little loop is a clue, but sometimes they blame a friend.
          const suspect = others.find(q => s.lines[q.id].length === 61);
          s.votes[p.id] = ((random() % 2 && suspect) || others[random() % others.length])?.id ?? -1;
        }
        if (clock >= s.until || players.every(p => !p.here || s.votes[p.id] >= 0)) {
          s.phase = 'show'; s.until = clock + 7;
          events.push('show');
        }
      }
    },
    over: ({ state: s, clock }) => s.phase === 'lost' || (s.phase === 'show' && clock >= s.until),
  });
  const rules = {
    ...base,
    // Match seals this sidecar for the next host. It is never part of a guest's snapshot.
    save: () => card,
    load(world: Studio, more: unknown) {
      if (more && typeof more === 'object' && 'round' in more && 'word' in more &&
          typeof more.round === 'number' && typeof more.word === 'string') card = { round: more.round, word: more.word };
      return base.load!(world, more);
    },
  };
  return { rules, read };
}
