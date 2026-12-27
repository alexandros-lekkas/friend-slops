/**
 * The straight way into Athens Racing (athensracing.com leads here): its menu, a room of one's own and nothing of the plaza, so a
 * phone on a weak signal loads only the game. Friends come in by the same code from here or from the plaza.
 */
import './kept';
import open from './games/athens-racing/entrance';
import type { Kept } from './games/party/match';
import type { Visit } from './games/gate';
import { Lobby, cleanCode, codeReady, newCode, type Member } from './net/lobby';
import { claimKey, isHost } from './net/keep';
import { goTo, otherPage } from './net/newpage';
import { onTotem } from './net/link';
import { plain, savedPerson } from './safe';
import { PEOPLE } from './people';
import { settings } from './settings';
import type { Voice } from './voice';

let lobby: Lobby | undefined;
let voice: Voice | undefined;
const member = (): Member => ({
  name: plain(localStorage.getItem('name') ?? '', 14) || 'Tourist',
  // Who has never chosen gets somebody for this visit, as on the plaza.
  look: savedPerson(localStorage, onTotem) ?? someone,
});
const someone = Math.floor(Math.random() * PEOPLE.length);

/** The talking comes after the driving: nobody waits for it. */
const talk = async (): Promise<Voice> => voice ??= new (await import('./voice')).Voice({
  around: () => ({ lobby, playing: false }), dip: (to) => visit.dip?.(to), see: () => ({ x: 0, y: 0, behind: true }), talkers: new Set(),
});

const visit: Visit = open({
  id: 'athens-racing',
  room: () => lobby,
  outside: () => location.assign('/' + (lobby ? '#' + lobby.code : '')),
  finish: () => undefined,
  leave: () => location.assign('/'),
  invite: async () => {
    const url = `${location.origin}/athens-racing/#${lobby?.code ?? ''}`;
    try {
      if (navigator.maxTouchPoints && navigator.share) { await navigator.share({ url }); return ''; }
      await navigator.clipboard.writeText(url);
      return 'Link copied';
    } catch { return 'Use code ' + (lobby?.code ?? ''); }
  },
  mic: () => void talk().then((v) => { v.turn(!v.on); document.body.toggleAttribute('data-mic', v.on); }),
  speaking: () => !!voice?.on,
} as Parameters<typeof open>[0]);

async function enter(code: string, made: boolean): Promise<void> {
  const key = await claimKey(code);
  lobby = new Lobby(code, made || isHost(code, key), member(), {
    members() {
      visit.match?.members();
      if ((lobby?.who.length ?? 1) > 1) void talk();
    },
    start: () => undefined,
    gatePlaying: () => !!visit.match,
    gate: (peer, data) => { if (lobby) visit.receive(lobby, peer, data); },
    gateCast: (peer, bytes) => visit.heard?.(peer, bytes),
    gateSave: (whole) => visit.match?.save(whole),
    gateSeat: (peer) => !!visit.match?.seated(peer),
    gateOn: (saved, alone) => { if (lobby) visit.goOn?.(lobby, (saved ?? {}) as Partial<Kept>, alone); },
    gateOver: () => !!visit.current?.finished,
    other: () => void otherPage().then((script) => { if (script && !visit.match) goTo(script); }),
    // Nobody there any more: a room of one's own, so there is always a race.
    closed: () => { lobby = undefined; void enter(newCode(), true); },
  }, undefined, key);
  history.replaceState(null, '', '#' + code);
}

visit.sound?.(settings.sounds, settings.music);
// The picture of the game stands at once. The room comes meanwhile.
visit.frame(0, 0);
void codeReady.then(() => {
  const asked = cleanCode(location.hash);
  return enter(asked.length === 5 ? asked : newCode(), asked.length !== 5);
});
setInterval(() => visit.tick(), 50);
const drawn = (now: number) => { visit.frame(0, now / 1000); requestAnimationFrame(drawn); };
requestAnimationFrame(drawn);
addEventListener('pagehide', () => lobby?.close('', !!visit.match));
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { game: () => ({ lobby, gate: visit }) });
