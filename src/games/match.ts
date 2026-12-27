/** The room can exchange names and positions without loading the match simulator. */
import type * as Sessions from '../net/session';
import type * as Saves from '../sim/save';

export type HostSession = Sessions.HostSession;
export type GuestSession = Sessions.GuestSession;
export type Session = Sessions.Session;
export let HostSession: typeof Sessions.HostSession;
export let GuestSession: typeof Sessions.GuestSession;
export let loadGame: typeof Saves.loadGame;
export let guessGame: typeof Saves.guessGame;

let pending: Promise<void> | undefined;
export function matchCode(): Promise<void> {
  return pending ??= Promise.all([import('../net/session'), import('../sim/save')]).then(([sessions, saves]) => {
    ({ HostSession, GuestSession } = sessions);
    ({ loadGame, guessGame } = saves);
  }).catch((error) => { pending = undefined; throw error; });
}

// Simulations and tools run without a page or gate.
if (typeof self === 'undefined' || location.pathname.startsWith('/tools/')) await matchCode();
