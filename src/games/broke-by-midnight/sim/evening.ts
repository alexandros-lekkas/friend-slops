/** Last one in the house. Days are numbered from one. The alley is open every night. */
export type Area = 'hall' | 'pit' | 'races' | 'salon' | 'alley';
export const NIGHTS = [
  { opens: 'Hall', stake: 250, line: 275, limit: 100 },
  { opens: 'Pit', stake: 500, line: 600, limit: 200 },
  { opens: 'Race room', stake: 1000, line: 1250, limit: 400 },
  { opens: 'High rollers', stake: 2500, line: 3100, limit: 1200 },
  { opens: 'Final spin', stake: 5000, line: 6000, limit: 2400 },
] as const;
export const DAY = 144, NIGHT = 10, FINAL = 14, REVEAL = 8.5;
/** How long of REVEAL the last wheel turns. Until it stands, nobody is told who won. */
export const LAST_SPIN = 5.2;
export const DAYS = NIGHTS.length;
export const night = (day: number) => NIGHTS[Math.max(1, Math.min(day, DAYS)) - 1];
export const OPENS: Record<Area, number> = { hall: 1, pit: 2, races: 3, salon: 4, alley: 1 };
export const PERKS = { refund: 'First loss back', double: 'Double first win', chips: 'Extra chips' } as const;
export type Perk = keyof typeof PERKS;
export const WELCOME = 65;
export const perkCap = (day: number) => Math.round(night(day).stake * 0.15);
export const chips = (day: number) => Math.round(night(day).stake * 0.05);

export interface Entry {
  /** Absent while in contention. An alley ticket lasts until the next midnight. */
  out?: 'alley' | 'house';
  returned?: boolean;
  perk?: Perk;
  lit?: number;
}
type When = { phase: string; day: number };
/** Half the line of the night being played in the alley. */
export const buyIn = (w: number | { day: number }) => Math.ceil(night(typeof w === 'number' ? w : w.day).line / 2);
export function areaOf(kind: string): Area {
  switch (kind) {
    case 'sink': case 'cups': return 'alley';
    case 'blackjack': case 'roulette': case 'craps': return 'pit';
    case 'horses': case 'rocket': case 'mines': return 'races';
    case 'poker': case 'liars': return 'salon';
    default: return 'hall';
  }
}
export const isOpen = (w: When, area: Area) => w.phase === 'lobby' || w.day >= OPENS[area];
/** The back door, sink and cups all honour the same single ticket. */
export const inAlley = (p: Entry) => p.out === 'alley' && !p.returned;
/** Use mayPlay(world, player, place) or pass a kind such as 'cups'. Check the phase before starting a new round. */
export function mayPlay(w: When, p: Entry, place: string | { kind: string; area?: Area }): boolean {
  const kind = typeof place === 'string' ? place : place.kind;
  const area = typeof place === 'string' ? areaOf(kind) : place.area ?? areaOf(kind);
  if (kind === 'cups' || kind === 'sink') return inAlley(p);
  if (p.out) return false;
  return area !== 'alley' && isOpen(w, area);
}

export const platePay = (day: number) => Math.ceil(buyIn(day) / 36);
// The pusher recycles its own coins. Doubling a spill on every cycle creates a guaranteed profit.
// Player-funded pots also stay out of the spotlight.
export const canLight = (kind: string) => !['pusher', 'poker', 'liars', 'cups', 'sink', 'bar', 'shark', 'shop'].includes(kind);
export const lightCap = (day: number) => Math.round(night(day).stake * 0.25);
/** Give a contender a fresh stake and exactly one line to clear. */
export function stake(p: Entry & { cash: number; owes: number }, day: number, buying = false) {
  p.lit = 0;
  p.cash += night(day).stake;
  p.owes = night(day).line;
  if (day > 1 && !buying && !p.perk) p.perk = 'chips';
  if (p.perk === 'chips') {
    p.cash += chips(day);
    delete p.perk;
  }
}
