/** What everything that happens sounds like. What moves or changes on a table without an event is in tablesound.ts. */
import type { Play, Sound } from '../audio';
import { flight } from '../flight';
import type { Body } from '../../party/types';
import { shares } from '../sim/final';
import { whereabouts } from '../sim/regulars';
import { BACK_DOOR, PLACES, SHARK, type Kind } from '../sim/room';
import { evicted, FLIES, slams, THROWS } from '../sim/shark';
import { DRAG, type Event, type World } from '../sim/world';
import { HITS, LATE } from './craps/dice';

const own = (s: Sound, name: string, o?: Play) => s.play(`casino-${name}`, o);
/** As many chips as the pile shows (chips.ts), clacking down one after the other. */
export function lay(s: Sound, amt: number, at = 0.22): void {
  const n = Math.min(9, 1 + Math.floor(Math.log2(Math.max(1, amt / 5)) * 0.8));
  for (let i = 0; i < n; i++) own(s, 'chip', { at: at + i * 0.05 + Math.random() * 0.012, gain: 0.75 + 0.25 * Math.random(), rate: 0.96 + i * 0.012 });
}
/** One stake goes up. Machines take it in their own way. */
const STAKE: Partial<Record<Kind, (s: Sound, amt: number) => void>> = {
  slots: (s) => own(s, 'lever'),
  pusher: (s) => own(s, 'push-slot'),
  plinko: (s) => own(s, 'pin', { rate: 0.7 }),
  liars: (s) => own(s, 'coins', { gain: 0.5, rate: 0.92 }),
};
/** What a win is paid in: cloth tables wait until the house has raked in what lost, as one sees it. */
const PAID: Partial<Record<Kind, (s: Sound, big: boolean) => void>> = {
  slots: (s, big) => { own(s, 'coins', { at: 0.1 }); if (big) own(s, 'coins', { at: 0.75, rate: 1.05 }); },
  // The coins have fallen already.
  pusher: () => {},
  plinko: (s) => own(s, 'coins', { at: 0.12, gain: 0.7 }),
  horses: (s) => { own(s, 'paper', { at: 0.12 }); own(s, 'till', { at: 0.3, gain: 0.6 }); },
  mines: (s) => own(s, 'coins', { at: 0.1, gain: 0.8 }),
  rocket: (s) => own(s, 'coins', { at: 0.1, gain: 0.8 }),
  liars: (s) => own(s, 'coins', { at: 0.3, rate: 0.92 }),
  cups: (s) => own(s, 'coins', { at: 0.75, gain: 0.55 }),
};

/** Somebody goes down: the same blow and the same throat as on the island. */
function down(s: Sound, at = 0.05): void {
  s.play('punch', { at, gain: 0.55, dull: 4200 });
  s.play('oof', { at: at + 0.05, gain: 0.9 });
  s.play('slam', { at: at + 0.42, gain: 0.35 });
}
/** Three can be dragged off at once, but there is one door. */
let shut = -9;

export function hear(s: Sound, e: Event, w: World, poses: Body[], me: number): void {
  const pose = (id: number): { x: number; z: number } | undefined => {
    if (id >= 0) return poses[id];
    const r = w.regulars?.find((q) => q.look === -1 - id);
    return r && (r.at >= 0 ? PLACES[r.at].seats[r.seat] : whereabouts(r, w.clock));
  };
  const from = (it: { x: number; z: number } | undefined, does: () => void) => { if (it) s.at(it.x, it.z, does); };
  const by = (does: () => void) => from('p' in e ? pose(e.p) : undefined, does);
  const table = (does: () => void) => from('s' in e ? PLACES[e.s] : undefined, does);

  switch (e.k) {
    case 'bet': table(() => (STAKE[PLACES[e.s].kind] ?? lay)(s, e.amt)); break;
    case 'net': {
      const net = e.pay - e.stake, kind = PLACES[e.s].kind, mine = e.p === me;
      const big = net > Math.max(100, w.players[e.p].cash) * 0.25;
      const paid = PAID[kind];
      table(() => {
        if (net > 0) {
          // The alley pays for effort, so it does not cheer.
          if (kind !== 'cups') own(s, big ? 'jackpot' : 'won', { gain: mine ? 1 : 0.5, vary: 0 });
          if (paid) paid(s, big);
          else { own(s, 'chips', { at: 0.95 }); own(s, 'chips', { at: 2.25, rate: 1.06, gain: 0.8 }); }
        } else if (net < 0) {
          if (mine) own(s, 'lost', { vary: 0.02 });
          if (!paid) own(s, 'rake', { at: 0.08, gain: 0.8 });
        } else if (!paid) lay(s, e.stake, 1.9);
      });
      if (net > 0 && big && mine) s.hush(1.6);
      break;
    }
    case 'card': table(() => {
      const k = w.tables[e.s].poker;
      // A new hand goes round twice.
      if (k && e.p >= 0) for (let i = 0; i < k.hands.length * 2; i++) own(s, 'card', { at: 0.05 + i * (0.95 / (k.hands.length * 2)), gain: 0.75 });
      else own(s, 'card');
    }); break;
    case 'roll': table(() => {
      own(s, 'dice-shake', { gain: 0.35, rate: 1.7 });
      HITS.forEach((at, k) => { for (const late of [0, LATE]) own(s, 'die', { at: at + late + Math.random() * 0.01, gain: [1, 1, 0.65, 0.45, 0.6][k], rate: k === 1 ? 0.8 : 1 }); });
    }); break;
    case 'spin': table(() => { s.play('swish', { gain: 0.5, rate: 0.8 }); own(s, 'peg', { gain: 1.2, rate: 0.8 }); }); break;
    case 'flip': table(() => { own(s, 'card', { at: 1.08, rate: 0.9 }); own(s, 'card', { at: 1.9, gain: 1.3, rate: 0.8 }); }); break;
    case 'safe': by(() => {
      const open = w.tables.flatMap((t) => t.bets).find((b) => b.p === e.p && b.cards && b.pay === undefined)?.cards?.length ?? 1;
      own(s, 'tile', { rate: 0.9 + 0.045 * Math.min(open, 14), vary: 0.01 });
    }); break;
    case 'grab': by(() => own(s, 'till', { gain: 0.7 })); break;
    case 'bomb': by(() => { own(s, 'boom'); s.play('oof', { at: 0.12 }); s.play('slam', { at: 0.6, gain: 0.35 }); }); break;
    case 'burst': from(PLACES.find((p) => p.kind === 'rocket'), () => own(s, 'boom', { rate: 0.85, gain: 0.9 })); break;
    case 'shove': {
      const hit = e.hit >= 0 || e.r !== undefined;
      from(pose(e.p) ?? poses[e.hit], () => {
        s.play('swish', { gain: 1.1 });
        if (e.glove) own(s, 'spring', { at: 0.03 });
        if (hit) down(s);
      });
      break;
    }
    case 'throw': by(() => s.play('swish', { rate: 1.2 })); if (e.hit >= 0) from(poses[e.hit], () => down(s, flight(e, w.clock))); break;
    case 'bounce': by(() => own(s, 'spring', { rate: 0.85 })); break;
    // Three skulls: the stool throws you.
    case 'punch': by(() => { own(s, 'spring', { rate: 0.75 }); down(s, 0.08); }); break;
    case 'buy': by(() => { own(s, 'till'); if (e.item === 'coffee') own(s, 'cup-down', { at: 0.55, rate: 1.3 }); if (e.item === 'glove') own(s, 'spring', { at: 0.5, gain: 0.4, rate: 1.3 }); }); break;
    case 'plate': by(() => { own(s, 'plate'); own(s, 'coin', { at: 0.3 }); }); break;
    case 'toast': by(() => own(s, 'glass', { at: 0.14 })); break;
    case 'parcel': from(w.tonight.parcel, () => { own(s, 'paper'); own(s, 'knock', { at: 0.16, gain: 0.5, rate: 0.7 }); }); break;
    case 'take': by(() => own(s, 'paper', { rate: 1.1 })); break;
    case 'drop': by(() => own(s, 'paper', { rate: 0.8 })); break;
    case 'tip': by(() => { own(s, 'paper'); own(s, 'pickup', { at: 0.2 }); own(s, 'chips', { at: 0.4 }); }); break;
    case 'spill': from(e, () => { own(s, 'coins', { at: 0.12, dull: 3600 }); own(s, 'chips', { at: 0.3, dull: 3600 }); }); break;
    case 'pick': by(() => own(s, 'pickup')); break;
    case 'paid': by(() => { own(s, 'chips'); own(s, 'till', { at: 0.4 }); }); break;
    case 'dragged': {
      by(() => { own(s, 'shark-grab'); s.play('oof', { at: 0.28 }); own(s, 'shark-drag', { at: 0.5, gain: 0.9 }); });
      if (e.p === me) down(s, THROWS + FLIES - 0.05);
      if (Math.abs(w.clock - shut) < 2) break;
      shut = w.clock;
      // Whoever is thrown out has arrived by then. For the others it happens at the far end of the house.
      const out = () => { s.play('slam', { at: 2.25, gain: 0.5 }); s.play('wail', { at: THROWS, gain: 0.3 }); own(s, 'shark-door', { at: slams(evicted(w).length) - 0.24 }); s.play('wail', { at: DRAG - 0.35, gain: 0.22, dull: 1300, rate: 1.1 }); };
      e.p === me ? out() : s.at(BACK_DOOR.x, BACK_DOOR.z, out);
      break;
    }
    case 'ready': own(s, 'tile', { gain: 0.6, rate: 1.2 }); break;
    case 'spot': table(() => own(s, 'lamp')); break;
    case 'golden': own(s, 'golden', { vary: 0 }); break;
    case 'nolimit': own(s, 'last-hour', { vary: 0 }); s.hush(1.4); break;
    case 'prowl': own(s, 'shark-up', { vary: 0 }); from(SHARK, () => own(s, 'shark-step', { at: 0.9 })); s.hush(1.5); break;
    case 'bell': for (let i = 0; i < 4; i++) own(s, 'midnight', { at: i * 0.95, gain: 1 - i * 0.1, vary: 0 }); s.hush(4); break;
    case 'morning': own(s, 'open', { vary: 0 }); s.hush(1.5); break;
    case 'night': own(s, w.players[me]?.out ? 'out' : 'safe', { vary: 0 }); s.hush(1.8); break;
    case 'over': {
      const all = w.receipt ?? [];
      own(s, !all.length || all[0].out ? 'house' : shares(w, all, me) ? 'win' : 'friend', { vary: 0 });
      s.hush(3.6);
      break;
    }
  }
}
