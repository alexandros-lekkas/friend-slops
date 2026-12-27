/** The room of the real game without its pictures: come-back.mjs leaves and comes back in many of these at once. */
import { Comeback } from '../src/comeback';
import { matchCode, type Session } from '../src/games/match';
import { Lobby, behindGate, codeReady, newCode } from '../src/net/lobby';
import { claimKey, forgetRoom, isHost, keepMatch, keepRoom, keptMatch, longAgo, remember } from '../src/net/keep';
import { hostPage } from '../src/net/newpage';
import { TICK, idleInput } from '../src/sim/game';
import { engine } from '../src/sim/physics';

let lobby: Lobby | undefined;
let session: Session | undefined;
let leaving = '';
let entering = 0;
let gone: Promise<void> = Promise.resolve();
const me = () => ({ name: localStorage.getItem('name') ?? 'Somebody', look: 1 });
const back = new Comeback(document.getElementById('rejoin')!, document.getElementById('host')!, me, (code) => void open(code, false));

/** As openRoom in main.ts. */
async function open(code: string, made: boolean): Promise<void> {
  const turn = ++entering;
  back.stop();
  if (code === leaving) await gone;
  if (turn !== entering) return;
  const key = await claimKey(code);
  const mine = made || isHost(code, key);
  const saved = mine ? keptMatch(code, key) : undefined;
  const { resume: old } = saved ? await hostPage(code, saved) : {};
  const hosting = saved ? !!old && !behindGate(old) : mine;
  if (old) await Promise.all([matchCode(), engine()]);
  history.replaceState(null, '', `#${code}`);
  lobby = new Lobby(code, hosting && !(old && longAgo(code, key)), me(), {
    members(_list, playing) { if (!playing) session = undefined; },
    start(next) { session = next; remember(code); },
    closed(why) { session = undefined; lobby = undefined; window.heard?.(`sent home: ${why}`); },
    waiting() { if (!lobby || lobby.hosting) session = undefined; },
    keep(pack) { keepRoom(code, key); keepMatch(code, key, pack); },
    moved(yes) { if (!yes) forgetRoom(code, key); },
  }, undefined, key, old);
}
/** As quitRoom in main.ts. */
function quit(): void {
  const turn = ++entering;
  const left = lobby!;
  const on = !!session;
  leaving = left.code;
  gone = left.handOver().then(async (taken) => {
    if (!taken) left.close('', on);
    await new Promise((done) => setTimeout(done, 400));
    if (turn === entering && !lobby) void back.listen();
  });
  if (!on) remember(undefined);
  lobby = session = undefined;
  history.replaceState(null, '', location.pathname);
}
async function make(): Promise<string> {
  await codeReady;
  const code = newCode();
  await open(code, true);
  return code;
}
addEventListener('pagehide', () => lobby?.close('', true));

let clock = performance.now();
setInterval(() => {
  for (const now = performance.now(); clock < now; clock += TICK * 1000) if (session && now - clock < 500) session.tick(idleInput());
  session?.frame(1);
}, 16);

declare global { interface Window { heard?(what: string): void; room: object } }
window.room = { open, quit, make, ready: Promise.all([matchCode(), engine()]), get lobby() { return lobby; }, get session() { return session; } };
if (location.hash) void open(location.hash.slice(1), false);
