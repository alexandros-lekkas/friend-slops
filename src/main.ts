import './kept';
import { Shell } from './games/shell';
import type { Kept } from './games/party/match';
import type { GateGame } from './games/gate';
import { swallowing } from './sim/meal';
import './carry';
import { garland } from './garland';
import { stay } from './stay';
import { asSeen } from './sim/gimmick';
import { Doze } from './doze';
import { MOVED } from './sim/bored';
import { Sound } from './audio';
import type { Quiet } from './quiet';
import type { Hud } from './hud';
import { Emoting } from './emotes';
import { Controls } from './input';
import { Lobby, behindGate, cleanCode, codeReady, fillWithBots, newCode, whyOf, type Member } from './net/lobby';
import { inviteSite } from './net/invite';
import { GuestSession, HostSession, matchCode, type Session } from './games/match';
import { Drawing } from './render/drawing';
import { GATES, padOf, type Gate } from './plaza/layout';
import { bring, keepGames, keepGame, type GameName } from './games/load';
import type { Reactions } from './react';
import type { Portrait } from './render/portrait';
import { lookKey, makeBody } from './render/person';
import { wearing } from './render/cast';
import type { Hunter } from './render/hunter';
import type { Interact } from './render/interact';
import type { Aiming } from './render/aiming';
import { pocketOf } from './sim/gadgets';
import { gunOf } from './sim/musket';
import { heard } from './render/motion';
import { Stage } from './render/stage';
import { PLAIN, SOFT, ULTRA, quality } from './render/quality';
import { tools } from './render/tools';
import type { View } from './render/view';
import { breathe, gently, rest, share, within } from './render/warm';
import { Loading } from './loading';
import { ready } from './start/ready';
import { pose as posePhoto, seen, stands } from './start/photo';
import { Behind } from './start/behind';
import type { Opening } from './opening/film';
import { mended } from './mended';
import { Manual } from './manual';
import { DuelScreens } from './duel';
import { LOOKS, SEATS, callOf, fillBots, fillRoom, fillWhom, hangNames, hangOnPlaza, hangSigns, showResults, watchSelf } from './screens';
import type { Tip } from './lines';
import { lookOut } from './sim/arrive';
import { wakesUp } from './sim/balloon';
import { MAX_PLAYERS, REVEAL_TIME, TICK, idleInput, type GameEvent, type Role } from './sim/game';
import { BOAT, BRIDGES, CANNONS, DECOR, FALLS, HIDING_SPOTS, LOCKS, PIER, PLACES, ROADS, ROOFS, SPARE, SPOTS, STREAMS, dist, landHeight, prepareIsland } from './sim/island';
import { Deck, card, inDeck, matchNight } from './deck';
import { askedLock, begun, booming, escaping, hanging, nextIsland, nightOver, toBang, toLearn, wanted } from './nights';
import { surveying } from './sim/path';
import { engine, physicsHere, physicsReady, prepareLand } from './sim/physics';
import { startTicker } from 'three-speedrun';
import { Pace, Sleep } from './pace';
import type { ChapterCard } from './sim/school/chapter';
import type { Tutorial } from './tutorial';
import { Naming } from './naming';
import { HouseBoard } from './house';
import { islandFor, keptRules, seatsFor } from './rules';
import { NextGame } from './plaza/next-game';
import { padCovered, padMenu } from './padmenu';
import { onPad } from './gamepad';
import { follow, hush, settings, signsChanged, silent } from './settings';
import { SettingsBoard } from './settings-board';
import type { Bargain } from './render/weight';
import { otherLook } from './twins';
import { icon, shake, slots } from './ui';
import { savePerson, savedPerson, plain } from './safe';
import { onTotem } from './net/link';
import { Games, NO_ANSWER } from './games';
import { showRoom } from './net/open';
import { Voice } from './voice';
import { Away } from './away';
import { getRelaySockets } from 'trystero';
import { Diary } from './diary';
import { note, noted } from './note';
import { whereIs, type Where } from './where';
import type { Door } from './reel/door';
import type { ShowTime } from './show/show';
import { showTonight } from './tonight';
import { Comeback } from './comeback';
import { Whole } from './whole';
import { Board } from './plaza/board';
import type { Wish } from './plaza/roles';
import './plaza/felt.css';
import './plaza/plaza.css';
import './plaza/neutral.css';
import { WhatsNew } from './whatsnew';
import { sure } from './sure';
import { codeIn, mindBack, watchPhone } from './phone';
import { busy, checkRelease, hostPage, goTo, otherPage, rememberPage, roomPage } from './net/newpage';
import { heldRoom, holdRoom } from './held';
import { claimKey, forgetRoom, isHost, longAgo, keepMatch, keepRoom, keptMatch, knowsRoom, remember } from './net/keep';
// Last, so what it says counts.
import './upright.css';

const params = new URLSearchParams(location.search);
if (params.has('resume')) {
  params.delete('resume');
  const clean = new URL(location.href);
  clean.searchParams.delete('resume');
  history.replaceState(history.state, '', clean);
}
// Before the first shader is made. Without it the game is drawn as on high.
if (ULTRA) await import('./render/ultra').then((m) => m.default(tools)).catch((error) => note('ultra', { error: String(error) }));
// On a phone, let the page present the menu between module evaluation,
// creating the GL context and constructing the live set.
const touchStart = navigator.maxTouchPoints > 0;
// Whoever stands there is dressed by workers meanwhile.
const known = savedPerson(localStorage, onTotem);
if (known !== null) makeBody(wearing('plaza', known));
await seen();
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let display: Drawing;
try {
  display = new Drawing($<HTMLCanvasElement>('view'));
} catch (error) {
  $('home').querySelectorAll('input, button').forEach((e) => ((e as HTMLButtonElement).disabled = true));
  $('note').textContent = 'This browser has 3D graphics (WebGL) turned off. Turn on hardware acceleration or try another browser.';
  throw error;
}
// The passes over the whole picture are built while the plaza is.
void display.post?.compile();
if (touchStart) await breathe();
/** The camp behind the menu is up, or it takes too long. */
let settled = () => {};
Sound.after = new Promise<void>((done) => (settled = done));
const sound = new Sound();
/** What there is to see while the island is built. */
const waiting = new Loading();
/** The live sets behind the menu, the room and the results. */
if (touchStart) await breathe();
const stage = new Stage(display);

/** The end of a match, one thing at a time. */
let ending: ShowTime | undefined;
const duelScreens = new DuelScreens((look) => waiting.alone(look));
const gateWait = 'Loading…';
const gateOffline = 'Reconnect to load Hungry Totem.';
let prepared: Promise<void> | undefined;
let view: View;
let hud: Hud;
let quiet: Quiet;
let reel: Door;
let opening: Opening;
let aiming: Aiming;
let interact: Interact;
let hunter: Hunter;
let reactions: Reactions;
let portrait: Portrait;
let tutorial: Tutorial;
let bargain: Bargain;
/** The gate, Practice and a host calling us in all use the same instance. */
function hungry(): Promise<void> {
  sound.game();
  return prepared ??= Promise.all([bring('hungry-totem'), matchCode()]).then(([game]) => {
    ({ view, hud, quiet, reel, opening, aiming, interact, hunter, reactions, portrait, tutorial, bargain } = game.setUp(display, sound, voice, controls));
    if ($('wait').textContent === gateOffline) $('wait').textContent = '';
    stage.matchView = view;
    void stage.prepareCamp().then(() => waiting.ahead(look));
    void theShow().catch(() => undefined);
    // Its look has to be there when somebody opens it.
    void import('./school').catch(() => undefined);
  }).catch((error) => {
    prepared = undefined;
    $('wait').textContent = gateOffline;
    throw error;
  });
}

/** The line may be gone for a moment. Asks every two seconds, until nobody wants it any more or it has been too often. */
async function again(what: () => Promise<unknown>, wanted: () => boolean, tries = Infinity): Promise<void> {
  for (let left = tries; ; ) {
    try { return void await what(); } catch (error) {
      if (!wanted()) return;
      if (--left <= 0) throw error;
    }
    await new Promise((done) => setTimeout(done, 2000));
    if (!wanted()) return;
  }
}

const theShow = () => import('./show/show');
function curtain(): void {
  ending?.end();
  ending = emotes.crowd = undefined;
  reel?.close();
}

garland.enter('');
let session: Session | undefined;
let lobby: Lobby | undefined;
let playing = false;
let finished = false;
/** The island is still being built. */
let loading = false;
/** What the totem has to say waits until the film is over. */
let unsaid: GameEvent[] = [];
let practiceRole: Role = 'survivor';
let clock = performance.now();
const pace = new Pace();
/** Voice chat. It looks after itself, buttons included. */
const voice = new Voice({
  around: () => ({ lobby, session, loading, playing: playing && !finished, calling: !!session && !document.hidden && controls.pocketed && controls.held('KeyR') && !controls.wheel?.open }),
  dip: (to) => { sound.dip(to); gates.active?.dip?.(to); },
  see: (x, y, z) => view.spot(x, y, z),
  talkers: display.talkers,
  levels: display.levels,
});

const controls = new Controls(display.element, (locked) => {
  $('pause').hidden = locked || !playing || finished || ready.open;
  $('callin').hidden = !lobby || !!session?.world.duel;
  offerEnd();
  if (locked) sound.wake();
});
controls.forced = params.has('test') && !controls.touch;
if (controls.touch) {
  document.body.classList.add('fingers');
}

/** The way to a screen without the browser's bars. */
const whole = new Whole(controls.touch);
/** What changed since last time. */
const whatsNew = new WhatsNew();

const emotes = new Emoting(controls, display.element, stage, () => ({ session, lobby, playing: playing && !finished && !loading, look: stage.worn(lobby?.me ?? 0) ?? look }));

/** How to play, only for whoever asks for it: no match and no room begins with it. */
/** Opens a chapter. It ends by the door, back where the chapters are. */
async function learn(card: ChapterCard, pick?: string, from?: string): Promise<void> {
  if (!stepOut()) return;
  if (!(await raiseFor(card.map, card.size)) || lobby) return;
  const round = new HostSession(card.seats({ ...member(), bot: false }, pick), new Map(), 0, seed(), () => undefined, card.map, undefined, undefined, card.size);
  void play(alone(round).teach(card, () => { if (session === round) void toCamp('school'); }, pick, from));
}
/** The match somebody plays by themselves. The one before it gives its memory back, once nothing is in the middle of using it. */
let solitary: HostSession | undefined;
function alone(round?: HostSession): HostSession {
  const old = solitary;
  solitary = round;
  if (old) setTimeout(() => old.end());
  return round!;
}

// --- Matches ----------------------------------------------------------------------------

const seed = () => (params.has('test') && params.has('seed') ? Number(params.get('seed')) : crypto.getRandomValues(new Uint32Array(1))[0]);
/** Pictures are easier to compare on the same island every time: ?test&map=7&seed=1 */
const map = () => (params.has('test') && params.has('map') ? Number(params.get('map')) : undefined);
/** A practice with more computer players, for pictures of a full match: ?test&players=8 */
const crowd = () => (params.has('test') && params.has('players') ? Math.min(8, Number(params.get('players')) || 5) : 5);

const studio = { still: false };
const gatePlaying = () => !!gates.active?.match;
busy.now = () => gatePlaying() || (playing && !loading);
busy.soon = () => gatePlaying() || playing || raising;

/** The story of each match, for the log. */
const diary = new Diary();
/** The host's own world, not the one drawn: that stands still in a hidden tab. */
const observe = () => session && diary.look(session instanceof HostSession ? session.game.world : session.world, session.me, session instanceof HostSession);
noted.leaving = () => diary.leave('closed');
/** A match is on in the room, and I am not in it. */
let without = false;
/** What stands on the screen, for the log. */
function where(): Where {
  const w = session?.world, menu = (['home', 'games', 'join', 'solo', 'lobby'] as const).find((id) => !$(id).hidden) ?? 'home';
  return whereIs({
    loading: loading || raising, reading: ready.open && !ready.pressed, playing, finished, settings: settingsBoard.isOpen || house.isOpen, news: whatsNew.isOpen, pause: !$('pause').hidden, awaited: !!lobby?.awaited,
    show: !!document.querySelector('#show:not([hidden])'), lesson: w?.lesson?.step, mine: w?.players[session!.me], menu, invited: !!guestOf,
    room: lobby && { people: lobby.who.length, found: lobby.hosting || lobby.who.length > 0, started: without },
  });
}

type Screen = 'home' | 'games' | 'join' | 'solo' | 'school' | 'lobby';
let hero = '';
/** Who stands on the card: your own body, or the killer you play. */
function pose(key: string): void {
  void hungry().catch(() => undefined);
  if (key !== hero) stage.hero((hero = key));
  stage.show('card');
}

function show(screen: Screen, why = ''): void {
  if (screen === 'games') games.open(why);
  else games.close();
  // Over the camp and back: it goes on burning behind the chapters.
  const stays = !!lobby && stage.showing === 'lobby' && (screen === 'school' || !$('school').hidden);
  for (const id of ['home', 'games', 'join', 'solo', 'school', 'lobby']) $(id).hidden = id !== screen;
  if (screen === 'school') void import('./school').then(({ fillSchool }) => {
    if (!$('school').hidden) fillSchool($('chapters'), learn);
  });
  $('self').hidden = screen !== 'home' && screen !== 'lobby';
  askName();
  if (screen === 'solo') pose(lookKey({ role: 'survivor', look }, 'clown'));
  else if (!stays) stage.show(screen === 'lobby' || lobby ? 'lobby' : 'menu');
  if (screen !== 'lobby' && !lobby) onlyMe();
}

/** Whoever left a room has told the others and handed the match on. */
let gone: Promise<unknown> = Promise.resolve();
let leavingCode = '';
/** Ultra was chosen or given up in the match: it comes and goes with the page. */
async function swap(): Promise<void> {
  await gone;
  if (quality.swap && !lobby && !playing && !raising && !$('home').hidden) location.reload();
}

function showMenu(screen: Screen = 'home', note = ''): void {
  nextGame.leave();
  gates.close();
  if (screen === 'home') stepped = undefined;
  // Whoever has never done it sees it lit.
  $('learn').classList.toggle('fresh', !localStorage.getItem('taught'));
  whole.menu(cleanCode(location.hash).length === 5);
  diary.leave('menu');
  playing = false;
  finished = false;
  loading = false;
  // Nor does the match begin whose island is still being built.
  if (raising) asked++;
  raising = false;
  controls.unlock();
  controls.lay();
  curtain();
  session = undefined;
  alone();
  $('note').textContent = note.replace('Wi-Fi', 'Wi‑Fi');
  waiting.forget();
  ready.close();
  duelScreens.leave();
  for (const id of ['hud', 'pause', 'end', 'card']) $(id).hidden = true;
  opening?.end();
  $('menu').hidden = false;
  show(screen, note);
  // A word about what went wrong is read first.
  if (quality.swap && screen === 'home' && !note) void swap();
}

async function play(next: Session): Promise<void> {
  if (!view) {
    const room = lobby;
    await again(hungry, () => room === lobby);
    if (room !== lobby) return;
  }
  const goesOn = playing && !loading && !!session && mended(session, next, finished);
  // Starting before the first plaza picture must not hold back the match sounds.
  settled();
  session = next;
  next.tape = reel.tape;
  next.frame(1);
  if (next instanceof HostSession) ready.hand(next);
  if (goesOn) { ending?.follow(next); return; }
  controls.lay();
  curtain();
  // What was being typed counts, and no key goes into the match.
  nameBox.blur();
  naming.close();
  // The host starts whenever they like, also while somebody here is at their settings.
  settingsBoard.close(true);
  emotes.close(0);
  whole.back();
  next.takeEvents();
  begun(next.world);
  view.trails = toLearn() > 0;
  playing = true;
  finished = false;
  opening?.end();
  unsaid = [];
  const mine = next.world.players[next.me];
  controls.yaw = mine.aim;
  controls.pitch = 0.05 - (mine.role === 'killer' ? 0 : wakesUp(next.world.out, mine));
  wasGhost = false;
  const watching = !!(next as { watching?: boolean }).watching;
  hud.begin(mine, next.world.killerLook, watching || !!next.world.lesson, next.world.players.length);
  reactions.begin();
  interact.begin();
  hunter.begin(next.world, next.me);
  waiting.begin(mine.role, next.world.killerLook, watching, !!next.world.lesson, next.world.players.length);
  const reads = ready.begin(next as HostSession | GuestSession, params.has('test') && !params.has('pages'));
  // Yourself on the card, running. The same for a survivor and a traitor.
  if (reads && mine.role !== 'killer') waiting.alone(mine.look, true);
  duelScreens.card(next.world, next.me);
  $('card').hidden = false;
  showTonight($('card'), next.world);
  // Loading gets the whole computer.
  stage.show();
  $('menu').hidden = true;
  $('end').hidden = true;
  $('hud').hidden = false;
  $('pause').hidden = controls.active || reads;
  offerEnd();
  // Whoever reads needs the pointer for the button.
  if (reads) controls.unlock();
  else void controls.lock();
  // Let the loading picture appear before the heavy work starts.
  loading = true;
  const shown = performance.now();
  // Behind another window no picture ever comes, and the island is built all the same.
  await within(200, new Promise((done) => requestAnimationFrame(() => setTimeout(done, 30))));
  await view.begin(next.world, next.me, (share) => waiting.step(share)).catch((error) => {
    if (session === next) {
      showMenu('home', 'The match could not start.');
      $('note').append(Object.assign(document.createElement('button'), { className: 'reload', textContent: 'Reload', onclick: () => location.reload() }));
    }
    throw error;
  });
  if (session !== next) return;
  await portrait.begin(next.world.players.filter((p) => p.role !== 'killer').map((p) => lookKey(p, next.world.killerLook))).catch(() => undefined);
  if (session !== next) return;
  // The island goes to the graphics card behind the picture, not in your first step.
  waiting.step(0.96);
  await breathe();
  if (session !== next) return;
  view.render(next.world, next.me, controls, 0.016, 0);
  const films = !next.world.lesson && !next.world.duel && !watching && (next.world.phase === 'reveal' || next.world.killerWait > 14) && params.has('film');
  if (films) opening.plan(view.land.green);
  // What happened behind the picture is over, but the totem's words are still to be read.
  for (const e of next.takeEvents()) if (e.type === 'tip') hud.event(e, performance.now() / 1000);
  if (next === solitary) {
    // Nobody sees the match yet: the time to find out how much this machine can draw. A second at most, and only before the first one.
    quality.unseen = true;
    for (let was = performance.now(), end = was + 1500; quality.unsure && session === next && performance.now() < end;) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = performance.now();
      view.render(next.world, next.me, controls, Math.min(0.1, (now - was) / 1000), 0);
      was = now;
    }
    next.takeEvents();
    // The key that said "go on" is not also a blow.
    controls.read();
    if (session !== next) return;
  }
  // Alone you chose who you are, and there is nobody to wait for.
  const night = next === solitary ? solitary.game.world : undefined;
  if (night?.phase === 'reveal') night.time = Math.max(night.time, REVEAL_TIME);
  diary.begin(next.world, next.me, { match: (next as HostSession).match, people: next.world.players.filter((p) => !p.bot).length, host: next instanceof HostSession });
  loading = false;
  // The card with who you are stands as long as it always did, and only then comes the film.
  // A guest who was long in loading still takes the match for just begun: first the news, or the film would come up and go at once.
  const [known, since] = [next.world.time, performance.now()];
  const late = !(next instanceof HostSession) && since - shown > 7000;
  const film = () => {
    if (!films || session !== next || finished) return;
    if (late && next.world.time === known && performance.now() - since < 1000) return void setTimeout(film, 50);
    if (next.world.phase === 'reveal' || next.world.killerWait > 14) opening.begin();
  };
  const rest = shown + REVEAL_TIME * 1000 - performance.now();
  if (rest > 0) setTimeout(film, rest);
  else film();
  note('step', { what: 'in the match', ms: performance.now() });
}

/** The deck of whoever plays alone. A room has its own. */
const deck = new Deck(localStorage.getItem('deck'), () => inDeck(crowd()));
const anyMap = () => {
  const { house } = card(deck.tonight(toLearn() > 0));
  const asked = map();
  return asked === undefined ? nextIsland(undefined, house ?? 'none') : house || escaping() ? askedLock(asked, wanted() ?? house) : asked;
};
/** How often a match has been asked for. */
let asked = 0;
/** An island for that match is being built. */
let raising = false;
/** Builds an island a few milliseconds at a time, so that the page never stands still. The match that follows finds it ready. */
async function raiseIsland(isle: number, size: number): Promise<void> {
  keepGame('hungry-totem');
  let from = performance.now();
  return prepareIsland(isle, size, async () => {
    // Behind the loading picture only a rope burns, and the island may take longer turns.
    if (performance.now() - from < (raising ? 30 : share())) return;
    await rest();
    from = performance.now();
  });
}
/** A host needs the paths and solid ground before the first tick. Start before
 * the much slower scenery, and finish in short turns if Start came first. */
async function prepareHost(wanted: () => boolean): Promise<void> {
  let from = performance.now();
  for (const work of physicsHere() ? [surveying(), prepareLand()] : [surveying()]) {
    for (const _ of work) {
      if (performance.now() - from < share()) continue;
      await rest();
      if (!wanted()) return;
      from = performance.now();
    }
  }
}

/** The same for a match somebody waits for. False when they changed their mind. The last match ends first: it needs its own island. */
async function raiseFor(isle: number, size: number, running = true): Promise<boolean> {
  const turn = ++asked;
  raising = true;
  standing = '';
  session = undefined;
  controls.lay();
  // Browsers allow this only right after a click.
  void controls.lock();
  const wanted = () => turn === asked;
  // A friend's match goes on meanwhile, so whoever was called keeps trying. Alone or as host one is back where the button is.
  const tries = running ? 4 : Infinity;
  try {
    await Promise.all([again(hungry, wanted, tries), raiseIsland(isle, size), running && again(engine, wanted, tries)]);
  } catch {
    if (wanted()) {
      showMenu(lobby ? 'lobby' : 'home', lobby ? '' : gateOffline);
      if (lobby) $('wait').textContent = gateOffline;
    }
    return false;
  }
  if (running && turn === asked && !session) await prepareHost(() => turn === asked && !session);
  if (turn === asked) raising = false;
  return turn === asked && !session;
}

// The first step of the physics compiles it, a tenth of a second or two. A worker takes it first, and Chrome shares the result.
void physicsReady.then(async () => {
  // Only whoever runs a match needs it, so a match that loads goes first.
  while (loading) await new Promise((done) => setTimeout(done, 3000));
  const worker = new Worker(new URL('./sim/rehearse.worker.ts', import.meta.url), { type: 'module', name: 'rehearse' });
  worker.onmessage = worker.onerror = () => worker.terminate();
}).catch(() => undefined);
gently(() => stage.covers && !session && !raising && !loading);
// The menu's own picture first, however long a slow computer takes. Two at once and both stand still.
const setReady = Promise.race([stage.ready, new Promise<void>((done) => setTimeout(done, 20000))]);
void setReady.then(() => { settled(); stage.settle(); });
/** The island that stands or is being built while people wait in the room of the totem, so that Start is quick. */
let standing = '';
/** What the host has said the next one is. */
let promised: [isle: number, size: number] | undefined;
let building: Promise<unknown> = Promise.resolve();
async function standBy(isle: number, size: number): Promise<void> {
  const key = `${isle}/${size}`;
  if (session || raising || !view || standing === key) return;
  standing = key;
  // One after the other: the ground of one island is never drawn on the next.
  const before = building;
  let done = () => {};
  building = new Promise<void>((ok) => (done = ok));
  await before;
  try { await stand(isle, size, () => !session && !raising && standing === key); } finally { done(); }
}
async function stand(isle: number, size: number, wanted: () => boolean): Promise<void> {
  if (!wanted()) return;
  const me = { ...member(), bot: false };
  await raiseIsland(isle, size);
  if (!wanted()) return;
  if (!lobby || lobby.hosting) await prepareHost(wanted);
  if (!wanted()) return;
  await view.ahead();
  const { Game } = await bring('hungry-totem');
  if (!wanted()) return;
  // Only its island is looked at, nothing in it ever moves.
  const still = new Game(fillWithBots([me], 5), seed(), isle, undefined, size, undefined, true);
  await rest();
  // Nobody waits for this one.
  if (wanted()) await view.begin(still.world, 0, undefined, 300000);
}

async function practice(role: Role): Promise<void> {
  if (!stepOut()) return;
  practiceRole = role;
  const me = { ...member(), bot: false, wants: role };
  const tonight = deck.tonight(toLearn() > 0);
  const isle = anyMap();
  waiting.begin(role);
  if (!(await raiseFor(isle, islandFor({}, crowd()))) || lobby) return;
  deck.took(tonight);
  localStorage.setItem('deck', deck.saved);
  const round = new HostSession(fillWithBots([me], crowd()), new Map(), 0, seed(), () => undefined, isle, undefined, undefined, islandFor({}, crowd()), undefined, matchNight(tonight, crowd()));
  round.kegs(booming([toBang()])).nooses(hanging(booming([toBang()])));
  // The first rounds alone are easier.
  const rounds = Number(localStorage.getItem('practised') ?? 0);
  round.soften([0.9, 0.65, 0.4][rounds] ?? 0.2);
  localStorage.setItem('practised', String(rounds + 1));
  void play(alone(round));
}

const askEnd = sure($<HTMLButtonElement>('calloff'), () => {
  if (session && session instanceof HostSession) session.callOff();
  $('pause').hidden = true;
});
/** Whoever runs a room's match can go straight to its ending, for everybody in it. Alone, Leave does as much. */
function offerEnd(): void {
  const may = !!lobby && !!session && session instanceof HostSession && session.mayCallOff;
  askEnd.calm();
  $('calloff').hidden = !may;
  $('calloff').textContent = lobby && may && (session as HostSession).crowd ? 'End for all' : 'End match';
}

/** Somebody more may come, as long as there is room for them. */
function offerSeat(): void {
  $('more').hidden = lobby ? lobby.shut || session?.world.duel?.runs.length === 1 || lobby.who.length >= MAX_PLAYERS : navigator.onLine === false;
}

function finish(): void {
  if (!session) return;
  finished = true;
  observe();
  whole.played();
  void stay();
  nightOver();
  controls.unlock();
  controls.lay();
  $('pause').hidden = true;
  $('end').hidden = false;
  stage.results(session.world, session.me);
  stage.show('end');
  const { duel: fight } = session.world;
  const chime = () => sound.play(won === undefined ? 'off' : won ? 'win' : 'lose');
  const won = fight ? duelScreens.over(session.world, session.me, chime) : showResults(session.world, session.me, stage.spots(), hud.ending);
  $('next-match').hidden = !lobby || fight?.runs.length === 1;
  $('again').hidden = !!lobby && (!lobby.hosting || session.world.duel?.runs.length === 1);
  $('hold2').hidden = !$('again').hidden || fight?.runs.length === 1;
  offerSeat();
  // After both rounds of a duel it waits for the crown.
  if (fight?.runs.length !== 2) chime();
  // Called off: nobody won, so there is nothing to tell. Nor does anybody wait for a show between two rounds.
  if (won === undefined || fight) return void reel.offer();
  // Without it the ending is what it was.
  const on = session;
  view.finale.held = true;
  void theShow().then(({ ShowTime }) => {
    if (session === on && finished) ending = emotes.crowd = new ShowTime(view, sound, reel, on);
  }).catch((e) => { console.error(e); if (session === on && finished) { view.finale.release(); void reel.offer(); } });
}

// --- The clock ---------------------------------------------------------------------------

const sleep = new Sleep();
addEventListener('online', () => lobby?.online());
const away = new Away((x, y, z) => view.spot(x, y, z));
/** When the last picture was drawn, on the picture's own clock. */
let drawnAt = 0;
ready.go = () => void controls.lock();
ready.turned = () => {
  const { role, look } = session!.world.players[session!.me];
  waiting.turn(role, session!.world.killerLook);
  if (role !== 'killer') waiting.alone(look, true);
};
// Whoever had not finished is in the match all the same.
ready.over = () => { controls.read(); if (!controls.active) void controls.lock(); };

/**
 * Pictures set the pace: each first brings the match up to its own moment, so everybody glides. Read off the clock whenever the code
 * gets round to it, bodies would tremble by centimetres. The ticker takes over when no pictures come: a hidden tab, or loading.
 * It keeps a little behind, so the next picture never finds the match ahead of it.
 */
startTicker(1000 / 120, () => {
  const now = performance.now();
  // The computer slept, or the phone was locked.
  if (sleep.check(now, Date.now(), document.hidden) && !loading) lobby?.wake();
  const needed = loading || now - drawnAt > 50;
  if (needed) run(now - 25);
  return needed;
});

/** Alone nobody is kept waiting, so a pause is one: a call or a locked phone must not cost the match. Half a second still runs: hands put down what they hold, legs stop. */
let still = 0;
const doze = new Doze();
function run(now: number): void {
  if (now <= clock) return;
  const alone = !lobby && playing && !finished && !loading && !$('pause').hidden;
  const begun = performance.now();
  const passed = (now - clock) / 1000;
  pace.pass(passed, !loading && (gatePlaying() ? !!lobby?.hosting && lobby.who.length > 1 : !!(session as HostSession | undefined)?.crowd));
  clock = now;
  if (studio.still || (alone && still > 30)) pace.forget();
  // Behind the loading picture the match may fall behind, but the page may not stand still.
  while (!(loading && performance.now() - begun > 8) && pace.step()) {
    if (gates.active?.match) { gates.active.tick(); continue; }
    totem.tick();
    still = alone ? still + 1 : 0;
    // The engine may start while the pause is open.
    if (!$('calloff').hidden && !(session as HostSession | undefined)?.mayCallOff) offerEnd();
  }
  if (playing && !finished && !loading) {
    diary.waits = !!lobby?.awaited;
    if ($('hud').classList.contains('mapped')) diary.uses({ map: true });
    observe();
  }
}

function islandTick(): void {
  const keys = playing && !finished && opening.hold(controls.read());
  // What is pressed at the loading picture moves nobody.
  const input = keys && !loading && !ready.open ? keys : idleInput(controls.yaw);
  input.here = ready.here(playing && !loading, !document.hidden);
  if (session && playing && !finished) {
    if (!loading) diary.uses(input);
    interact.press(input, session.world, session.me);
  }
  if (finished && ending?.takeWant()) input.act = true;
  if (session && playing && !finished) doze.step(session.world, session.me, input);
  // While somebody is awaited nobody moves. A host sees to that itself.
  if (lobby?.hosting || !lobby?.awaited) session?.tick(input);
}

let last = performance.now();
/** Seconds since the menu was last drawn. */
let idle = 0;
let wasGhost = false;
/** Whose turn it is on a weak machine, and seconds since each had one. */
let turn = false;
const since = { signs: 0, ears: 0 };
let wasUnder = 0;
/** The totem opens its mouth. */
function utter(tip: Tip): void {
  if (!tip.by) view.speak(tip.aside);
  sound.hear(tip);
}
const behind = new Behind();
function draw(now: number): void {
  requestAnimationFrame(draw);
  const from = performance.now();
  quality.turn(now);
  // The match goes on at every turn of the screen. The picture may come at every second one, evenly.
  drawnAt = now;
  if (!loading) {
    run(now);
    if (quality.skips(now)) return;
  }
  picture(now);
  if (!loading) quality.worked = (performance.now() - from) / 1000;
}
function picture(now: number): void {
  // Some browsers round their clock: two pictures may bear the same time.
  const dt = Math.min(Math.max((now - last) / 1000, 0.0005), 0.1);
  last = now;
  display.tuning = settingsBoard.isOpen;
  // A chapter of How to play is a lesson, played alone.
  display.hunted = !!session && !session.world.lesson;
  emotes.dress();
  if (arriving && document.body.dataset.stage) {
    arriving = false;
    $('lobby').classList.remove('seeks');
    $('wait').textContent = '';
    $('wait').classList.remove('busy');
    if (lobby) arrived?.();
    arrived = undefined;
  }
  nextGame.frame(now);
  const holding = nextGame.holding;
  for (const button of nextGameBlocked) button.disabled = holding;
  const inside = gates.frame(dt, now / 1000);
  // A game in which nobody waves needs no button for it.
  emotes.visit(inside && !!gates.active?.emote);
  if (inside) return;
  controls.fingers?.among(!!lobby);
  const time = now / 1000;
  away.update(lobby, playing && !finished && !loading ? session : undefined, time);
  if (!session || loading) {
    tutorial?.update(undefined, time);
    // The menu moves as smoothly as the screen can. Loading pictures move slowly: 30 a second, and loading gets the rest.
    idle += dt;
    if (idle < (!document.hasFocus() ? 0.06 : session ? 0.03 : 0)) return;
    if (session && ready.open) ready.update(session.world, session.me, !!lobby?.awaited);
    else if (session) waiting.people(session.world.players, session.me);
    else if ($('card').hidden) totem.lobby(idle, time);
    idle = 0;
    signs();
    return;
  }
  totem.frame(dt, now);
}

function islandFrame(dt: number, now: number): void {
  if (!session) return;
  const time = now / 1000;
  if (reel.step(now)) return;
  // The card with your role still covers it: the time to find out how much this machine can draw.
  quality.unseen = !$('card').hidden;
  session.frame(Math.min(1, Math.max(0, pace.owed + Math.min(0, now - clock) / 1000) / TICK), now);
  if (ending?.step(now)) return;
  const { me } = session, world = doze.see(session.world, me);
  const seen = asSeen(world, me);
  const mine = world.players[me];
  // Back from the dead, somewhere else: look at open ground, not at whatever the ghost was looking at.
  if (wasGhost && mine.status === 'up') {
    controls.yaw = lookOut(mine);
    controls.pitch = 0.05;
  }
  wasGhost = mine.status === 'ghost';
  // The ground lets him out somewhere else, in the black: he looks at open ground towards whoever is nearest.
  if (mine.under >= MOVED && wasUnder < MOVED) {
    const prey = world.players.filter((p) => p !== mine && p.status === 'up').sort((a, b) => dist(a, mine) - dist(b, mine))[0];
    controls.yaw = lookOut(mine, prey);
    controls.pitch = 0;
  }
  // He looks into the mouth that takes him.
  if (mine.under > 0 && wasUnder <= 0 && swallowing(world) === mine) {
    const stone = world.items.find((i) => i.kind === 'totem')!;
    controls.yaw = Math.atan2(stone.x - mine.x, stone.z - mine.z);
    controls.pitch = 0;
  }
  wasUnder = mine.under;

  tutorial.update(session, time);
  if (tutorial.watch) {
    const off = Math.atan2(tutorial.watch.x - mine.x, tutorial.watch.z - mine.z) - controls.yaw;
    controls.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-4 * dt));
  }
  opening.step(time, world, me);
  const news = [...unsaid, ...session.takeEvents(), ...tutorial.takeEvents()];
  unsaid = opening.on ? news.filter((e) => e.type === 'tip') : [];
  for (const e of news) {
    if (unsaid.includes(e)) continue;
    const waits = hud.event(e, time);
    interact.event(e, world, me);
    reactions.event(e, world, me);
    hunter.event(e, world);
    // On a slow line the epilogue may come after the results are up.
    if (e.type === 'end' && finished && !world.duel) showResults(world, me, stage.spots(), e);
    view.effects.event(e, world);
    if (e.type === 'tip') { if (!waits) utter(e); }
    else sound.hear(e);
    heard(e);
    if (e.type === 'sound') {
      if (e.name === 'yell') view.speak();
      if (e.name === 'cannon') {
        view.fired(e);
        const d = dist(e, mine);
        if (d < 26) view.bump(1.8 * (1 - d / 26));
        view.creatures.scare(e.x, e.z);
      }
      if (e.name === 'flock') view.flight.rise(e, view.camera.position, time);
      if (e.name === 'groan') view.dust.rise(e, view.camera.position, time);
      if (e.name === 'laugh') view.limber(world, me);
      if ((e.name === 'hit' || e.name === 'punch') && dist(e, mine) < 6) view.bump(0.7);
    }
    if (e.type === 'blast') {
      // You feel it in your knees long before you see who lit it.
      const d = dist(e, mine);
      if (d < 32) view.bump(2.2 * (1 - d / 32) ** 1.5);
      view.creatures.scare(e.x, e.z);
    }
    if (e.type === 'shot') {
      if (e.hit === me) view.bump(1);
      // Birds go up over the place, so everybody can see where it was.
      view.creatures.scare(e.x, e.z);
    }
  }
  if (ready.open) ready.update(world, me, !!lobby?.awaited);
  else if (world.phase === 'reveal') waiting.people(world.players, me);
  if (playing) {
    // Would it hit? The signs, the dot and the thumb's button ask. He is further than a guest sees him.
    const eye = controls.first ? { yaw: 0, pitch: 0 } : controls.lead;
    const aim = aiming.update(seen.signs, me, controls.yaw + eye.yaw, controls.pitch + eye.pitch, session instanceof GuestSession ? Math.min(0.4, (session.trip + session.delay) / 1000) : 0);
    hud.sure = aim.sure;
    controls.armed = !finished && !!world.players[me] && world.players[me].role !== 'killer' && !!gunOf(world, world.players[me]);
    hud.onAir = voice.calls;
    if (controls.fingers) controls.fingers.onAir = hud.onAir;
    controls.pocketed = !finished && !!pocketOf(world, world.players[me] ?? { gadget: -1 });
    controls.slow = finished ? 1 : view.eye.slow;
    hud.pushes = controls.pushes;
    hud.mapYaw = controls.yaw;
    interact.lead = aim.spot;
    hud.opens(sound.airy = quiet.update(seen.signs, me));
    // Weak machines: signs and ears take turns, each every other picture.
    const turns = PLAIN && !finished && view.ready;
    turn = !turn;
    since.signs += dt;
    since.ears += dt;
    if (!turns || turn) {
      hud.calls = view.calls;
      hud.update(seen.signs, me, time, since.signs, controls.held('Tab') || controls.held('KeyM'), view.ready && !opening.on, seen.ears);
      if (hud.spoken) utter(hud.spoken);
      hud.spoken = undefined;
      since.signs = 0;
    } else hud.follow(seen.signs, me, time);
    interact.update(seen.signs, me, dt, time);
    hunter.update(world, me, dt, time, !sound.live);
    duelScreens.frame(world);
    sound.listening = hunter.hears;
    bargain.update(world, me);
    // Not with the map or the pause open, nor in the first moments.
    const face = settings.faces ? reactions.update(seen.signs, me, time, dt, !$('pause').hidden || !$('card').hidden || $('hud').matches('.mapped, .opening')) : undefined;
    const whose = face && world.players[face.who];
    portrait.update(face, whose ? lookKey({ role: 'survivor', look: whose.look }, world.killerLook) : '', face?.who === me, dt, time, face && face.who !== me ? hud.portrait(face.who) : undefined);
    controls.fingers?.update(world, me, session instanceof GuestSession ? session.trip : 0, aim.sure);
    controls.fingers?.show(hud.first);
    controls.fingers?.teach(hud.teaches);
    if (!turns || !turn) {
      sound.tick(since.ears, seen.ears, me);
      sound.leaves(view.finale.on ? view.finale.gone : -9);
      sound.wild(view.creatures.animals, view.touchables.people);
      since.ears = 0;
    }
    // The first night has no results.
    if (world.phase === 'over' && !finished && !world.lesson) totem.end();
  }
  emotes.update();
  if (playing && !finished && $('card').hidden) stage.show();
  // The settings lie over the card, and what is chosen there is measured again.
  const rests = behind.still(ready.open && !settingsBoard.isOpen, quality.known, dt);
  if (!stage.covers && !rests) view.render(seen.eyes, me, controls, dt, time, world);
  const ground = view.ground();
  if (ground && playing && !finished) sound.stone(ground);
  stage.render(dt, time);
  if (finished) signs();
}

/** When the names of the ending were last to be seen. For a moment after that they still fade. */
let named = -1e4;
/** Names hang over the people on the set, wherever the camera drifts. */
function signs(): void {
  const open = [settingsBoard, house, manual, whatsNew].some((b) => b.isOpen) || emotes.open;
  // Slop's menu, and the view that leans after the mouse, only with nothing in front.
  if (stage.plaza) stage.plaza.clear = stage.onPlaza && !open && !seeking && !raising && (stage.plaza.title ? !$('home').hidden : !$('lobby').hidden);
  if (!stage.covers && stage.showing !== 'menu' && stage.showing !== 'lobby') return;
  if (finished) {
    if (document.body.dataset.finale === 'roles') named = last;
    if (last - named < 700) hangNames([...$('results').children] as HTMLElement[], stage.spots());
  } else if (!$('lobby').hidden && !stage.covers) {
    // The photograph or the home screen still stands. After a match it is the boat, where nobody is at your place.
    if ((document.body.dataset.stage ?? 'menu') !== 'menu') return;
    hangSigns([$('self')], stage.spots());
    naming.seen();
  } else if (!$('lobby').hidden && stage.onPlaza) {
    const walking = stage.plaza!.walking;
    if (walking) {
      const far = (gate: Gate) => { const [x, z] = padOf(gate); return Math.hypot(x - walking.x, z - walking.z); };
      const near = GATES.reduce((a, b) => (far(b) < far(a) ? b : a));
      const approaching = far(near) < 8 ? near : undefined;
      if (approaching && !here(approaching.game)) void approach(approaching.game as GameName);
      const wait = $('wait');
      if (gates.called) wait.textContent ||= gateWait;
      // Nobody waits at a doorway: nothing may say so.
      else if (wait.textContent === gateWait ? !stage.plaza!.waits : wait.textContent === gateOffline && approaching?.game !== 'hungry-totem') wait.textContent = '';
    }
    stage.plaza!.hands.on = !stage.plaza!.title && !settingsBoard.isOpen && !house.isOpen && !manual.isOpen && !whatsNew.isOpen && !emotes.open && !seeking && !raising;
    hangOnPlaza([...$('members').children] as HTMLElement[], stage.spots());
    naming.seen();
  } else if (!$('lobby').hidden) {
    if ($('wait').textContent === gateWait) $('wait').textContent = '';
    const next = lobby?.hosting ? lobby.ahead(SEATS) : promised;
    if (lobby && next && stage.camped) void standBy(...next).catch(() => undefined);
    // Who has not come in from the plaza yet has no place at the fire.
    const here = stage.plaza?.inside && stage.plaza.here;
    const rows = [...$('members').children] as HTMLElement[];
    hangSigns(rows.map((row, i) => {
      row.classList.toggle('off', !!here && !here[i]);
      return row.classList.contains('mine') ? $('self') : row;
    }), stage.spots());
    naming.seen();
  } else if (!$('home').hidden) hangSigns([$('self')], stage.spots().slice(0, 1));
}

// --- Menus ----------------------------------------------------------------------------------

// Older versions stored earned pins separately from the character.
for (const key of ['deeds', 'things', 'wears']) localStorage.removeItem(key);
const nameBox = $<HTMLInputElement>('name');
nameBox.value = localStorage.getItem('name') ?? '';
/** Whoever you were given the first time, you stay. */
let look = known ?? Math.floor(Math.random() * LOOKS);
if (known === null) localStorage.setItem('dealt', '1');
savePerson(look);
const board = new Board($('whom'), (to) => {
  wish = to;
  lobby?.change(member());
});
function wear(next: number): void {
  look = (next + LOOKS) % LOOKS;
  posePhoto(look);
  savePerson(look);
  if (!lobby) return onlyMe();
  lobby.change(member());
  gather();
}
/** Nobody but me. */
function onlyMe(): void {
  stage.setFriends([member()]);
  stage.gather([member()], 0);
}
/** Everybody in the room. */
function gather(list: Member[] = lobby?.who.length ? lobby.who : [member()]): void {
  fillRoom(list, lobby?.me ?? 0, lobby?.faces);
  board.wear(look);
  $('learn').hidden = hasGuests();
  stage.setFriends(list);
  stage.gather(list.map((m, i) => ({ look: m.look, name: m.name, peer: lobby?.who[i]?.peer })), lobby?.me ?? 0);
  stage.remember(list.filter((_, i) => i !== (lobby?.me ?? 0)).map((m) => m.name));
}
document.querySelectorAll<HTMLButtonElement>('[data-look]').forEach((b) => {
  const step = Number(b.dataset.look);
  b.innerHTML = icon(step < 0 ? 'left' : 'right');
  b.onclick = () => {
    // From here on it is your own choice.
    localStorage.removeItem('dealt');
    wear(look + step);
  };
});

/** You came with a look that was dealt to you, and somebody here has the same one: you get another. Chosen ones are never touched. */
let apart = 0;
function unlike(list: Member[], me: number, waited = false): void {
  clearTimeout(apart);
  if (!localStorage.getItem('dealt')) return;
  const looks = list.map((m) => m.look);
  const other = otherLook(looks, me, LOOKS, waited);
  if (other !== undefined) wear(other);
  // Whoever came after me gets the first word. They stay as they are? Then they chose it.
  else if (!waited && looks.some((l, i) => i !== me && l === looks[me])) apart = window.setTimeout(() => lobby && !playing && !raising && unlike(lobby.who, lobby.me, true), 1500);
}

/** Whom the others wait for: the host is the first in the list. */
function waitFor(list: Member[]): string {
  return `You’re in when ${callOf(list[0])} starts`;
}

/** What I would like to be in the next match. */
let wish: Wish | undefined;
function member(): Member {
  const name = plain(nameBox.value, 14);
  localStorage.setItem('name', name);
  return { name: name || 'Tourist', look, ...(wish && { wish }), ...(toLearn() ? { fresh: toLearn() } : {}), ...(toBang() ? { quiet: toBang() } : {}) };
}

/** The sign over your head. Friends see the name a moment after the last letter, or when you are done. */
let telling = 0;
function call(): void {
  clearTimeout(telling);
  lobby?.change(member());
}
nameBox.addEventListener('input', () => {
  localStorage.setItem('name', nameBox.value.trim());
  askName();
  clearTimeout(telling);
  telling = window.setTimeout(call, 250);
});
nameBox.addEventListener('blur', call);
const naming = new Naming($('self'), nameBox);
/** Among friends the sign asks for a name until there is one. Nothing waits for it. */
function askName(): void {
  $('self').classList.toggle('asks', !nameBox.value.trim() && (!!guestOf || !!lobby));
}

slots($('tiles'));
const codeTiles = slots($('code'));
/** The camp answers what the host chose, and shows the computer players who will come. */
const camp = () => {
  const rules = lobby?.rules ?? {}, people = lobby?.who.length ?? 1;
  const bots = seatsFor(rules, people, SEATS) - people;
  // Whoever sits at the fire needs no head on the post.
  fillBots(stage.setRules(rules, bots, people) ? 0 : bots);
};
const house = new HouseBoard(() => lobby, SEATS, camp);
/** What the host changed, and what comes of it. */
const hosted = () => { house.show(); camp(); };
let entering = 0;
/** One tap on a game, and it goes through the same door as a code. */
const games = new Games((code, host) => void openRoom(code, false, { host }));
/** On the way into somebody's room, and nobody has answered yet. `picked`: from the list, or a code typed in. */
let seeking: { code: string; picked?: { host?: string } } | undefined;
let arriving = false;
let arrived: (() => void) | undefined;
let patience = 0;
let checkCode = checkRelease();
function noAnswer(): string {
  if (navigator.onLine === false) return 'You’re offline. Reconnect and try again.';
  if (seeking?.picked?.host) return 'No answer. Try another game.';
  return seeking?.picked ? 'No answer yet. Check the code with your friend.' : 'No answer yet. Ask your friend to keep the room open.';
}
function seek(next?: typeof seeking): void {
  clearTimeout(patience);
  // Found, but the plaza is still being built: the card stays, or there is only an empty sky.
  arriving = !next && (arriving || !!seeking) && !document.body.dataset.stage;
  $('lobby').classList.toggle('seeks', !!next || arriving);
  seeking = next;
  $('leave').toggleAttribute('data-back', !!next);
  $('retry').hidden = true;
  $('leave').textContent = !next ? 'Leave' : next.picked && !next.picked.host ? 'Edit code' : 'Back';
  if (!next) return;
  const offline = navigator.onLine === false;
  $('wait').textContent = offline ? noAnswer() : next.picked ? `Joining ${next.picked.host || next.code}` : 'Finding your friend';
  $('wait').classList.toggle('busy', !offline);
  if (offline) {
    $('retry').hidden = false;
    return;
  }
  patience = window.setTimeout(() => {
    void checkCode(() => seeking === next);
    $('wait').textContent = noAnswer();
    $('wait').classList.remove('busy');
    $('retry').hidden = false;
  }, NO_ANSWER);
}
/** Strangers find this room in the list. Whoever takes a room over that they did not find there keeps it to those with the code. */
let listed = false;
let shown = '';
function tellList(): void {
  const mine = !!lobby?.hosting;
  $('listed').hidden = !mine;
  $('listed').ariaChecked = String(listed);
  $('listed').querySelector('span')!.textContent = listed ? 'Public' : 'Code only';
  const { name, look } = member();
  const room = mine && listed && !lobby!.shut ? { code: lobby!.code, host: name, look, people: Math.max(1, lobby!.who.length), most: MAX_PLAYERS, playing: gatePlaying() || raising || loading || (playing && !finished) } : undefined;
  if (room) lobby!.strangers = true;
  if (mine) sessionStorage.setItem('listed', listed ? lobby!.code : '');
  const says = room ? JSON.stringify(room) : '';
  if (says === shown) return;
  shown = says;
  showRoom(room);
}
$('listed').onclick = () => {
  listed = !listed;
  localStorage.setItem('listed', listed ? 'yes' : 'no');
  tellList();
};
// A new name, a match that begins or ends: whatever changes is there a second later.
setInterval(tellList, 1000);
const comeback = new Comeback($('rejoin'), $('host'), member, (code) => void openRoom(code, false));
async function openRoom(code: string, made: boolean, picked?: { host?: string }): Promise<void> {
  const turn = ++entering;
  const known = stepped?.code === code;
  stepped = undefined;
  checkCode = checkRelease();
  comeback.stop();
  // A quick return through the same link must let the goodbye leave first.
  // Trystero rejects a second join while the previous room is still open.
  if (code === leavingCode) {
    await gone;
    if (turn !== entering) return;
  }
  const key = await claimKey(code);
  if (turn !== entering) return;
  // Whoever made the room and closed the tab makes it again, with the match that was on.
  const mine = made || isHost(code, key);
  const saved = mine ? keptMatch(code, key) : undefined;
  const { resume: old, url } = saved ? await hostPage(code, saved) : {};
  if (turn !== entering) return;
  if (url) return location.replace(url);
  // A friend may already be hosting. Never overwrite an unreadable save with an empty room.
  const hosting = saved ? !!old && !behindGate(old) : mine;
  // A match that was on goes on at once.
  if (old) {
    $('wait').textContent = gateWait;
    await again(() => Promise.all([hungry(), engine()]), () => turn === entering);
  }
  if (turn !== entering) return;
  lobby?.close();
  garland.enter(code);
  codeTiles.show(code);
  lobby = undefined;
  gather();
  $('start').hidden = !hosting;
  $('duel').hidden = true;
  fillWhom();
  hosted();
  $('wait').textContent = '';
  $('wait').classList.remove('busy');
  seek(hosting ? undefined : { code, picked });
  history.replaceState(history.state, '', `#${code}`);
  // Practice was asked for and has not begun: its loading picture would stay over the room.
  if (raising) showMenu('lobby');
  else show('lobby');
  const called = performance.now();
  let met = hosting;
  const reached = (failed: boolean, why?: string) => {
    seek();
    if (met && failed) note('step', { what: `room closed, ${why}` });
    if (!met) note('join', { ms: Math.round(performance.now() - called), relays: Object.values(getRelaySockets()).filter((s) => s.readyState === 1).length, failed, why });
    met = true;
  };
  nextGame.reset();
  gates.newRoom();
  promised = undefined;
  // Away for long, a friend may be running it by now. Then I am a guest in it.
  lobby = new Lobby(code, hosting && !(old && longAgo(code, key)), member(), {
    moved(mine) {
      nextGame.reset();
      if (mine) seek();
      if (!mine) forgetRoom(code, key);
      $('start').hidden = !mine;
      showDuel();
      if (mine) $('wait').textContent = '';
      hosted();
      if (finished) $('again').hidden = !($('hold2').hidden = mine);
    },
    members(list, running, called = false) {
      gates.active?.match?.members();
      nextGame.members();
      reached(false);
      if (!running) void stage.found();
      else if (!called && !old) {
        // The host's room list can arrive just before the invitation into play.
        setTimeout(() => {
          if (turn === entering && without && !session && !raising) void stage.found();
        }, 1000);
      }
      without = running && !called;
      offerSeat();
      gather(list);
      if (lobby && !running && !playing) unlike(list, lobby.me);
      showDuel();
      hosted();
      const hosting = !lobby || lobby.hosting;
      // Whoever is being taken into the match sees only that something moves.
      const say = () => {
        $('wait').classList.toggle('busy', !hosting && called);
        if (!hosting) $('wait').textContent = running && !called ? 'You are in as soon as a place is free.' : '';
      };
      if (arriving) arrived = say;
      else say();
      fillWhom(hosting || running || called ? undefined : list[0]);
      $('hold2').textContent = waitFor(list);
      if (!hosting && !running && (session || !$('card').hidden)) showMenu('lobby');
    },
    ahead(isle, size) {
      // Built once somebody is through the gate, see signs().
      promised = [isle, size];
    },
    called: () => void hungry().catch(() => undefined),
    raise(world, me) {
      waiting.begin(world.players[me].role, world.killerLook, false, !!world.lesson, world.players.length);
      duelScreens.card(world, me);
      return raiseFor(world.map, world.size, false);
    },
    start(next) {
      nextGame.clear();
      gates.cancel();
      remember(code);
      rememberPage(code);
      totem.session(next);
    },
    keep(pack) {
      keepRoom(code, key);
      keepMatch(code, key, pack);
    },
    other(playing, again, build) {
      if (!lobby) return;
      seek();
      void renew(lobby, playing ? build : undefined);
      if (lobby.hosting || !(playing || again)) return;
      $('wait').classList.remove('busy');
      $('wait').textContent = playing ? 'Your friend is playing a different version.' : 'Your friend has an older page. Ask them to reload it.';
    },
    gatePlaying,
    gateSave: (whole) => gates.active?.match?.save(whole),
    gateSeat: (peer) => !!gates.active?.match?.seated(peer),
    gateOn: (saved, alone) => gates.resume(saved as Partial<Kept> ?? {}, alone),
    gateOver: () => !!gates.active?.current?.finished,
    gate: (peer, data) => gates.receive(peer, data),
    nextGame: (peer, data) => nextGame.receive(peer, data),
    gateCast: (peer, bytes) => gates.active?.heard?.(peer, bytes),
    place: (peer, bytes) => stage.plaza?.heard(peer, bytes),
    emote(who, seat, emote) {
      if (gates.active?.emote) return gates.active.emote(who, emote);
      const key = stage.emote(stage.showing === 'end' ? seat : who, emote);
      const at = session?.world.players[seat];
      const look = key ?? (at && lookKey(at, session!.world.killerLook));
      // From where they stand in the picture. You yourself are heard in the middle.
      const spots = stage.spots(), spot = seat === session?.me || who === lobby?.me ? undefined : stage.showing === 'end' ? spots.find((s) => s.id === seat) : spots[who];
      if (look) sound.call(who, look, emote, spot ? (spot.x / innerWidth) * 2 - 1 : 0);
      ending?.cheer(seat, emote);
    },
    cut(off) {
      if (!lobby) return;
      if (seeking && !off) return seek(seeking);
      $('wait').textContent = off ? 'Trying to connect. Check your internet' : lobby.hosting ? '' : 'Finding your friend';
      $('wait').classList.toggle('busy', off || !lobby.hosting);
    },
    found() {
      if (!seeking) return;
      seek();
      $('wait').textContent = arriving ? 'Finding your friend' : '';
      $('wait').classList.toggle('busy', arriving);
    },
    slow() {
      if (!seeking) return;
      $('wait').textContent = noAnswer();
      $('wait').classList.remove('busy');
    },
    stuck(yes) {
      const mine = !lobby || lobby.hosting;
      if (yes) $('wait').textContent = `${mine ? 'A friend cannot get in' : 'Still trying'}. Try another network.`;
      else if (mine) $('wait').textContent = '';
    },
    waiting() {
      gates.cancel();
      // A friend goes on with it, or I do.
      if (gates.active?.match && !gates.active.current) {
        gates.active.end();
        stage.plaza?.slop.say('Your host left. Back to the plaza!');
      }
      // The results stay up until they have been read, and in a match everybody stands still.
      if ((session || !$('card').hidden) && !finished && !lobby?.awaited) showMenu('lobby');
      $('wait').textContent = 'Waiting for your friend to come back';
      $('wait').classList.add('busy');
    },
    off(who) {
      showMenu('lobby');
      $('wait').textContent = who && `${who} left`;
      $('wait').classList.remove('busy');
    },
    closed(reason) {
      nextGame.reset();
      gates.cancel();
      const failed = !!seeking;
      const chose = !!seeking?.picked;
      reached(true, whyOf(reason));
      lobby = undefined;
      void stage.found();
      if (failed) void checkCode(() => turn === entering && !lobby);
      tellList();
      history.replaceState(history.state, '', location.pathname + location.search);
      if (finished) {
        $('hold2').hidden = true;
        offerSeat();
      } else showMenu(chose ? 'games' : 'home', reason);
    },
  }, undefined, key, old);
  // A room of one's own begins with what its host chose last time.
  if (made) lobby.choose(keptRules());
  listed = made ? localStorage.getItem('listed') !== 'no' : lobby.hosting ? sessionStorage.getItem('listed') === code : !!picked?.host;
  tellList();
  // From here the big button opens a room of one's own again, so it says so.
  guestOf = '';
  delete $('host').dataset.room;
  $('host').ariaLabel = null;
  $('host').textContent = 'Play';
  askName();
  // Who you are is asked right here. With a keyboard one can type at once.
  // Whoever holds a key down to talk would write it into the name.
  if (!known) naming.open(!controls.touch && !(voice.on && settings.push));
  // Practice takes another one from here on.
  if (lobby.hosting) lobby.prepare(SEATS);
  if (hosting && !old) void stage.found();
}

/** Two versions of the game met in a room. Whoever has the old page gets the new one, a host only when no match is on. */
let renewing: Lobby | undefined;
async function renew(room: Lobby, build?: string): Promise<void> {
  if (renewing === room) return;
  renewing = room;
  if (!room.hosting && build) {
    const back = await roomPage(room.code, build);
    if (back && room === lobby && !room.hosting && !session && !gatePlaying()) return location.replace(back);
  }
  const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
  // Right after a release the server may hand out the old page for a little longer.
  for (let n = 0; n < 12 && room === lobby; n++) {
    const script = await otherPage();
    while (script && room === lobby && room.hosting && (session || busy.soon())) await pause(500);
    if (room !== lobby || (!room.hosting && (session || gatePlaying() || room.who.length))) break;
    if (script && room === lobby) return goTo(script);
    await pause(5000);
  }
  if (renewing === room) renewing = undefined;
}

/** The room somebody stepped out of to learn or to practise. `mine`: I run it. */
let stepped: { code: string; mine: boolean } | undefined;
/** Whoever has friends in a room of their own stays with them. */
const hasGuests = () => !!lobby?.hosting && lobby.who.length > 1;
/** Out of the room for a lesson. False: a friend has just come, and that goes first. */
function stepOut(): boolean {
  if (hasGuests()) {
    show('lobby');
    return false;
  }
  if (!lobby) return true;
  const at = { code: lobby.code, mine: lobby.hosting };
  quitRoom();
  stepped = at;
  return true;
}
/** Back at the fire, in the room one came from. */
async function toCamp(screen: 'lobby' | 'school' = 'lobby'): Promise<void> {
  const at = stepped, turn = entering;
  if (!at) return showMenu(screen === 'school' ? 'school' : 'home');
  showMenu('lobby');
  await gone;
  if (stepped !== at || turn !== entering) return;
  await openRoom(at.code, at.mine);
  // The next chapter is one press away. A guest sees first whether the friend is still there.
  if (screen === 'school' && lobby?.code === at.code && lobby.hosting && !$('lobby').hidden) show('school');
}
/** Out of a match, by oneself or with friends. */
const leaveMatch = () => (stepped ? void toCamp() : leaveRoom());

function leaveRoom(): void {
  quitRoom();
  showMenu();
  void stage.found();
}
function quitRoom(): void {
  nextGame.reset();
  const turn = ++entering;
  garland.enter('');
  // Offer a way back on the menu only while a match is on.
  const on = !!lobby && ((playing && !finished) || gatePlaying());
  const left = lobby;
  if (left && gatePlaying()) remember(left.code);
  leavingCode = left?.code ?? '';
  // A friend goes on hosting. With nobody there, the match waits for me here.
  gone = (left ? left.handOver() : Promise.resolve(true)).then(async (taken) => {
    if (!taken) left!.close('', on);
    // Let the last word go and the old line close before listening in the same room.
    if (left) await new Promise((done) => setTimeout(done, 400));
    if (turn === entering && !lobby) void comeback.listen();
  });
  // Practice says nothing about the match with friends.
  if (left && !on) remember(undefined);
  lobby = undefined;
  seek();
  tellList();
  history.replaceState(history.state, '', location.pathname + location.search);
}

/** Someone sent a link: the one big button joins them. */
let guestOf = '';
$('host').onclick = async () => {
  if (guestOf) return openRoom(guestOf, false);
  show('games');
};
$('make').onclick = async () => {
  const turn = entering;
  await codeReady;
  // A fast click can beat the first 3D picture. The room opens over the picture of the plaza, which
  // the living one takes over from the same place. Without it, wait until the opening sky has faded out.
  if (!stands()) {
    await stage.ready;
    await Promise.allSettled($('scene').getAnimations().map((a) => a.finished));
  }
  // They went back, or into another room.
  if (turn !== entering || $('games').hidden) return;
  return openRoom(newCode(), true);
};
const joinCode = $<HTMLInputElement>('joincode');
function enterCode(): void {
  show('join');
  joinCode.focus();
  joinCode.select();
}
$('joiner').onclick = enterCode;
// The whole link pasted where the code belongs. Only follow it on submit.
let invitation: string | undefined;
joinCode.addEventListener('paste', (e) => {
  const text = e.clipboardData?.getData('text') ?? '';
  const code = codeIn(text);
  if (code.length !== 5) return;
  e.preventDefault();
  joinCode.value = code;
  joinCode.dispatchEvent(new Event('input', { bubbles: true }));
  invitation = inviteSite(text, location.origin);
});
$('join').onsubmit = (e) => {
  e.preventDefault();
  const code = cleanCode(joinCode.value);
  if (invitation?.endsWith('#' + code)) return location.assign(invitation);
  if (code.length === 5) return openRoom(code, false, {});
  $('tiles').classList.add('wrong');
  shake($('tiles'));
  joinCode.setAttribute('aria-invalid', 'true');
  joinCode.focus();
};
joinCode.addEventListener('input', () => {
  invitation = undefined;
  const wrong = /[^a-z]/i.test(joinCode.value);
  $('tiles').classList.toggle('wrong', wrong);
  for (const tile of $('tiles').querySelectorAll('i')) tile.classList.toggle('invalid', /[^a-z]/i.test(tile.textContent ?? ''));
  $('join').querySelector('label')!.textContent = wrong ? 'Use five letters' : 'Room code';
  if (wrong) joinCode.setAttribute('aria-invalid', 'true');
  else joinCode.removeAttribute('aria-invalid');
  $('join').querySelector<HTMLButtonElement>('.main')!.disabled = !joinCode.validity.valid;
});
nameBox.onkeydown = (e) => {
  // The Enter that brought you in is still held down.
  if (e.repeat && e.key === 'Enter') return;
  // In the room Enter must not run on into Start.
  if (e.key === 'Enter') controls.touch || lobby ? nameBox.blur() : $('host').focus();
  if (e.key === 'Escape') nameBox.blur();
};
$('practice').onclick = () => show('solo');
document.querySelectorAll<HTMLButtonElement>('[data-role]').forEach((b) => {
  const role = b.dataset.role as Role;
  b.onclick = () => practice(role);
  // The one you point at steps up to the fire.
  b.onpointerenter = b.onfocus = () => pose(role === 'killer' ? 'fisherman' : lookKey({ role: 'survivor', look }, 'clown'));
});
/** One screen back. What was asked for there and is still being built does not open any more. A loading picture stays until its match is there. */
function back(): void {
  // Nobody has answered yet: the button on that card.
  if (seeking && !$('lobby').hidden) return $('leave').click();
  if (stepped) return void ($('card').hidden && toCamp());
  if (raising && $('card').hidden) return showMenu();
  const inner = !$('solo').hidden || (!$('school').hidden && $('chapters').classList.contains('whos'));
  show(!$('join').hidden ? 'games' : inner ? 'school' : lobby ? 'lobby' : 'home');
}
document.querySelectorAll<HTMLButtonElement>('[data-back]').forEach((b) => (b.onclick = back));
$('leave').onclick = () => {
  const picked = seeking?.picked;
  leaveRoom();
  if (picked?.host) show('games');
  else if (picked) enterCode();
};
$('retry').onclick = async () => {
  const again = seeking;
  if (!again) return;
  seek(again);
  lobby?.close();
  const turn = ++entering;
  // The last try needs a moment to leave the line.
  await new Promise((done) => setTimeout(done, 600));
  if (turn === entering) void openRoom(again.code, false, again.picked);
};
$('quit').onclick = $('home2').onclick = leaveMatch;
$('outside').onclick = () => stage.plaza?.comeOut();
const totem: GateGame<Session> = {
  lobby: (dt, time) => stage.render(dt, time),
  async start(room) {
    if (raising || session || playing || gatePlaying() || nextGame.holding) return;
    if (await raiseFor(...room.ahead(SEATS)) && room === lobby && !nextGame.holding) room.start(SEATS);
  },
  session: play,
  tick: islandTick,
  frame: islandFrame,
  sound: (effects, music) => sound.levels(effects, music),
  end: finish,
};
/** Coming near a gate brings its game. Only crossing the threshold or joining a round opens it. */
const come = (game: GameName): Promise<unknown> => {
  if (game !== 'hungry-totem') return bring(game);
  if (lobby?.hosting) void engine().catch(() => undefined);
  return hungry();
};
const here = (game: string) => game === 'hungry-totem' && stage.camped;
let retryGate = 0;
function approach(game: GameName): Promise<unknown> {
  if (performance.now() < retryGate) return Promise.resolve();
  return come(game).catch(() => {
    retryGate = performance.now() + 3000;
    if (game !== 'hungry-totem') stage.plaza?.slop.say('Try again in a moment!');
  });
}
// The camp stands in for a plaza that would not come.
stage.onLost = () => void approach('hungry-totem');
$('start').onclick = () => { if (lobby) totem.start(lobby); };
const gates = new Shell({
  drawing: display, stage, controls, sound, test: params.has('test'),
  room: () => lobby,
  island: () => !!session,
  back: () => showMenu('lobby'),
  leave: leaveRoom,
  invite: () => invite(),
  settings: () => settingsBoard.open(),
  tuning: () => settingsBoard.isOpen,
  mic: () => voice.turn(!voice.on),
  speaking: () => voice.on,
  nextGame: {
    open: () => nextGame.open(),
    holding: () => nextGame.holding,
    reading: () => nextGame.holding || nextGame.dialog.open,
    departing: () => nextGame.departing,
    started: () => nextGame.clear(),
  },
});
const nextGame = new NextGame({
  room: () => lobby,
  result: () => {
    if (!lobby) return;
    if (finished && (session instanceof HostSession || session instanceof GuestSession) && session.world.duel?.runs.length !== 1) {
      return `hungry-totem:${session.match}`;
    }
    const match = gates.active?.match;
    if (gates.active?.current?.finished && match) return `${match.game}:${match.number}`;
  },
  leaveResults: (gate) => {
    const room = lobby, plaza = stage.plaza;
    // Behind the closed hole, or the results stand before an empty sky until the plaza is drawn.
    const leave = () => {
      if (!room || lobby !== room) return;
      gates.active?.end();
      if (session) room.finish();
      if (plaza?.inside !== gate) plaza?.enter(false);
      showMenu('lobby');
    };
    if (plaza && !plaza.wipe.busy) plaza.wipe.close(gate.color, leave);
    else leave();
  },
  walk: (gate) => {
    const plaza = stage.plaza;
    if (!plaza || plaza.wipe.busy) return false;
    if (plaza.inside === gate) return gate.load ? !!gates.active?.visible : !stage.onPlaza && stage.covers;
    if (plaza.inside) plaza.comeOut();
    else if (stage.onPlaza) plaza.walkToGate(gate);
    return false;
  },
});
const nextGameBlocked = ['start', 'duel', 'again'].map((id) => $<HTMLButtonElement>(id));
$('next-match').onclick = () => nextGame.open();

stage.onFound = (plaza) => {
  void stage.ready.then(() => keepGame('plaza'));
  plaza.listen = (list, me, yaw, title) => sound.park?.update(list, me, yaw, title);
  plaza.wipe.cue = (way) => sound.wipe(way);
  gates.connect(plaza);
  const afterShell = plaza.ready;
  plaza.ready = (gate) => {
    if (!gate.load) {
      if (here(gate.game)) {
        if ($('wait').textContent === gateWait) $('wait').textContent = '';
        return true;
      }
      void approach(gate.game as GameName);
      if (gate.game === 'hungry-totem' && !$('wait').textContent) $('wait').textContent = gateWait;
      return false;
    }
    const there = afterShell(gate), wait = $('wait');
    if (!there && !wait.textContent) wait.textContent = gateWait;
    else if (there && wait.textContent === gateWait) wait.textContent = '';
    return there;
  };
  plaza.tell = (bytes) => lobby?.place(bytes);
  plaza.talking = () => new Set([...$('members').children].flatMap((row, i) => row.classList.contains('speaks') ? [i] : []));
  plaza.act = (emote) => emotes.say(emote);
  plaza.slop.voice = (name, take, rate) => sound.chirp(name, take, rate);
};
/** Offered to whoever hosts exactly one friend. `false` here takes the button away again. */
const duels = true;
function showDuel(): void {
  $('duel').hidden = !duels || !lobby?.mayDuel;
  if (duels && lobby && view) waiting.runner(look);
}
/** From the results of a match back to the room. */
function toRoom(room: Lobby): void {
  room.finish();
  showMenu('lobby');
  // finish announced it before we let go of the previous match.
  void standBy(...room.ahead(SEATS));
}
async function duel(): Promise<void> {
  const room = lobby;
  if (nextGame.holding || !room?.mayDuel || !(await raiseFor(...room.arena)) || room !== lobby || nextGame.holding) return;
  // They may have gone while the island was built.
  if (room.mayDuel) room.challenge();
  else if (room.hosting) toRoom(room);
  else showMenu('lobby');
}
$('duel').onclick = () => void duel();
$('learn').onclick = () => show('school');
/** Phones have their own way to send a link. Elsewhere it is copied. */
async function invite(code = lobby?.code): Promise<string> {
  const url = `${location.origin}/#${code}`;
  try {
    // What was sent shows in the share sheet itself.
    if (controls.touch && navigator.share) {
      await navigator.share({ url });
      return '';
    }
    await navigator.clipboard.writeText(url);
  } catch {
    // They closed the share sheet, or the browser keeps the clipboard to itself. Then the code has to do.
    if (controls.touch && 'share' in navigator) return '';
    shake($('code'));
    inviteSays('invite', 'Use code', code);
    clearTimeout(said);
    said = window.setTimeout(inviteSays, 2200);
    return 'Use code ' + code;
  }
  inviteSays('done', 'Copied');
  clearTimeout(said);
  said = window.setTimeout(inviteSays, 2200);
  return 'Link copied';
}
let said = 0;
/** `letters`: what is left to tell a friend. In a match the code stands nowhere else. */
function inviteSays(sign: Parameters<typeof icon>[0] = 'invite', words = 'Invite', letters = ''): void {
  $('callin').innerHTML = letters || icon(sign);
  $('callin').classList.toggle('round', !letters);
  $('callin').classList.toggle('done', sign === 'done');
  $('more').innerHTML = letters || `${icon(sign)}<span>${words}</span>`;
  $('more').ariaLabel = letters || words;
  $('invite').innerHTML = letters ? words : `${icon(sign)}${words}`;
  $('invite').classList.toggle('done', sign === 'done');
  $('invite').classList.toggle('fallback', !!letters);
}
inviteSays();
$('callin').onclick = () => void invite();
/** On the plaza whoever hosts also finds here who else may come in. It hangs there until something else is pressed. */
$('invite').onclick = () => {
  $('lobby').classList.add('invites');
  void invite();
};
addEventListener('pointerdown', (e) => {
  if (!(e.target as Element | null)?.closest?.('#listed, #invite')) $('lobby').classList.remove('invites');
}, { capture: true });
/** On the last page. After a match alone there is no room yet: the link goes out first, because browsers allow that only right at the press, and then its room opens. */
$('more').onclick = async () => {
  if (lobby) return invite();
  await codeReady;
  if (lobby || !finished) return;
  const code = newCode();
  void invite(code);
  showMenu('lobby');
  return openRoom(code, true);
};
$('resume').onclick = () => void controls.lock();
/** All the controls of this device (manual.ts). */
const manual = new Manual(controls.touch);
$('controls').onclick = () => void manual.open();
$('which').onclick = () => void manual.open(session?.world.players[session.me]?.role === 'killer');
$('again').onclick = () => {
  if (nextGame.holding) return;
  if (!lobby) practice(practiceRole);
  else if (lobby.duel && lobby.mayDuel) void duel();
  else toRoom(lobby);
};
const leavePad = (e: Event) => { if (!e.isTrusted || !onPad()) return; delete document.body.dataset.pad; signsChanged(); };
addEventListener('keydown', leavePad);
addEventListener('pointerdown', leavePad);
controls.onPause = () => {
  if (!gates.active?.visible || gates.active.gamepad) return false;
  if (!padCovered()) gates.active.back();
  return true;
};
/** The press that closes the settings is not one for the game underneath. */
let boardPress = false;
controls.onMenu = (pad, now, dt = 1 / 60) => {
  if (nextGame.dialog.open) return padMenu(pad, now, undefined, nextGame.dialog);
  boardPress = settingsBoard.isOpen || boardPress && !!pad?.buttons.some((b) => b.pressed);
  const visit = gates.active?.visible ? gates.active : undefined;
  // In a round the left button is for doing things, so there one waves with down on the cross, as in Hungry Totem.
  if (visit && emotes.pad(pad, visit.current && !visit.current.finished ? visit.walks ? 13 : -1 : 2)) return;
  if (visit?.gamepad && !settingsBoard.isOpen) return boardPress ? undefined : visit.gamepad(pad, now, dt);
  if (finished && !settingsBoard.isOpen && !manual.isOpen && !emotes.open) return padMenu(pad, now, undefined, $('end'));
  const hands = stage.plaza?.hands, wheel = !gates.active?.visible && (emotes.open || !padCovered()) && emotes.pad(pad);
  if (hands?.on && hands.pad(wheel || padCovered() ? undefined : pad, now, dt)) hands.turned = now / 1000;
  if (!wheel) padMenu(pad, now, hands?.on ? hands.down : undefined);
};
const settingsBoard = new SettingsBoard(controls.touch, whole);
$('gear').innerHTML = icon('gear');
$('gear').onclick = $('tune').onclick = () => settingsBoard.open();
$('sound').innerHTML = $('hush').innerHTML = icon('sound');
$('sound').onclick = $('hush').onclick = () => hush(!silent());
follow(() => {
  // levels() wakes a muted mix. Only the game on screen should hear a settings change.
  const game = gates.active;
  if (game?.visible && game.ownSound) game.sound?.(settings.sounds, settings.music);
  else totem.sound(settings.sounds, settings.music);
  for (const id of ['sound', 'hush']) $(id).setAttribute('aria-pressed', String(!silent()));
});
// Beside the way out it needs no board of its own.
document.querySelector('#lobby .voice')?.classList.add('round');
watchSelf();
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && finished && !$('end').hidden) {
    // Many still press it from the match. It goes back to the room once the buttons are there, and never out of a friend's room.
    if (!$('home2').checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) return;
    if (!lobby) leaveMatch();
    else if (!$('again').hidden) toRoom(lobby);
    return;
  }
  if (e.key === 'Escape' && !$('menu').hidden && $('home').hidden && (seeking || $('lobby').hidden)) back();
});
// A host who reloads opens the same room again.
addEventListener('pagehide', () => {
  showRoom(undefined);
  lobby?.close('', true);
});
// Phones keep a page they left as it was, and show it again with every line cut.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

if (controls.touch) watchPhone();
// Going back stops a match, closes what is open, and leaves only from the menu itself.
mindBack(() => {
  if (nextGame.dialog.open) nextGame.dialog.close();
  else if (emotes.open) emotes.close(0);
  else if (whole.back()) return true;
  else if (manual.isOpen) manual.close();
  else if (settingsBoard.isOpen) settingsBoard.back();
  else if (house.isOpen) house.back();
  else if (whatsNew.isOpen) whatsNew.close();
  else if (gates.active?.visible) gates.active.back();
  else if (playing && !finished) {
    controls.unlock();
    // In the opening a mouse may not be locked yet, and then nobody hears of it.
    if (!document.pointerLockElement) $('pause').hidden = ready.open;
  } else if (!$('menu').hidden && ((seeking && !$('lobby').hidden) || ($('home').hidden && $('lobby').hidden))) back();
  else return playing || !!lobby;
  return true;
}, () => location.pathname + location.search + (lobby ? `#${lobby.code}` : ''));
// An installed app that is open already gets a friend's link as a new end of its address.
addEventListener('hashchange', () => {
  const code = cleanCode(location.hash);
  if (code.length !== 5 || code === lobby?.code) return;
  // Friends in a match are not left by a tap. A chapter and Practice wait for nobody.
  if (lobby && (gates.active?.match || (playing && !finished))) return history.replaceState(history.state, '', `#${lobby.code}`);
  if (goesIn(code)) {
    if ($('menu').hidden) showMenu('lobby');
    // Another room: one meets its people outside, not at the fire.
    if (stepped) stage.plaza?.enter();
    void openRoom(code, false);
  } else {
    if (lobby) leaveRoom();
    askFirst(code);
    showMenu();
  }
});

/** A link goes straight in. But with voice left on, the microphone would open for whoever sent it, so a room I was never in takes one press first. */
const goesIn = (code: string) => knowsRoom(code) || (!!nameBox.value && !voice.on);
function askFirst(code: string): void {
  guestOf = code;
  $('host').dataset.room = code;
  $('host').ariaLabel = 'Join ' + code;
  $('host').textContent = 'Join';
}
if (controls.touch) holdRoom(() => lobby?.code);
const invited = cleanCode(location.hash) || (controls.touch ? heldRoom() : '');
// From here the buttons work. Until then the script in index.html answers.
document.body.dataset.up = 'yes';
// Without a graphics card nothing here can help. The browser's own switch can: said once.
const drawnBy = display.element.dataset.card ?? '';
const slowNote = SOFT.test(drawnBy) && !params.has('test') && !localStorage.getItem('soft') ? 'Slow? Turn on graphics acceleration in your browser settings.' : '';
if (slowNote) localStorage.setItem('soft', '1');
showMenu('home', slowNote);
if (invited.length !== 5 || !goesIn(invited)) void stage.found();
if (invited.length === 5) {
  if (goesIn(invited)) void openRoom(invited, false);
  else {
    askFirst(invited);
    askName();
    if (!controls.touch) nameBox.focus();
  }
} else void comeback.listen();
// What was pressed before all this was here (index.html). Not when the link has already taken them into the room.
if (!lobby && !entering && document.body.dataset.pressed) document.getElementById(document.body.dataset.pressed)?.click();
// For scripts, and for public/playlog.js to say what was going on.
Object.assign(window, { game: () => ({ gate: gates.active, casino: gates.active, opening, ready, where: where(), ears: sound.health, doing: loading ? 'loading' : !playing ? 'menu' : finished ? 'results' : 'match', portrait, reactions, studio, idleInput, session, lobby, controls, view: view ?? display, stage, voice, reel, ending, places: PLACES, screens: duelScreens, decor: DECOR, hides: HIDING_SPOTS, locks: LOCKS, cannons: () => CANNONS, boat: BOAT, pier: PIER, land: landHeight, isle: { ROOFS, SPARE, BRIDGES, FALLS, STREAMS, ROADS, SPOTS } }) });
requestAnimationFrame(draw);
keepGames(stage.ready, () => stage.onPlaza && !stage.plaza?.walking?.speed && !session && !raising && !loading);
