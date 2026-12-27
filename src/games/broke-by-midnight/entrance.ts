/** Keep the usual walking and shoulder view on the floor. Sitting gives each table its own camera and pointer. */
import { PLAIN } from '../../render/quality';
import { padSign } from '../../gamepad';
import { choose, keyOf, settings } from '../../settings';
import { Round, type Library } from '../gate';
import { Sound } from './audio';
import type { Session } from '../party/session';
import { RULES } from './sim/game';
import type { World, Act, Event } from './sim/world';
import { padMenu } from '../../padmenu';
import { Results } from './ui/results';
import { Stake } from './ui/stake';
import { Controls } from './party/input';
import { idleInput } from '../party/types';
import type { Actor, Cast } from './render/stage';
import { View } from './render/view';
import './settings.css';
import { leaveTables } from './games/leave';
import { closeHall, hall, openHall, screen } from './screen';
import { queued } from './games/sink/rules';
import { sitHint } from './hint';
import { shares, stands } from './sim/final';
import { PLACES } from './sim/room';
import { standings } from './sim/world';
import { $, button, el, icon } from './ui/dom';
import { Hud } from './ui/hud';
import { WORDMARK } from '../../plaza/wordmark';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import style from './entrance.css?inline';
import play from './ui/play.html?raw';

// Signs, chips and cards are painted with these letters, and paint does not wait for a font.
if (globalThis.document?.fonts) await Promise.allSettled(['800', '900'].map((weight) => document.fonts.load(`${weight} 20px Nunito`)));

/** One table at the door. Scenery and controls belong to one visit. */
export default (app: Library) => new Casino(app);

class Casino extends Round<World, Act, Event> {
  readonly ownSound = true;
  readonly view: View;
  readonly controls: Controls;
  private hud: Hud;
  private results = new Results((a) => this.act(a));
  private stake: Stake;
  private audio?: Sound;
  private wasBusy = false;
  private board = '';
  private lastVoice?: boolean;

  emote(row: number, n: number): void {
    this.view.emote(this.match?.seatOf(row) ?? row, n, !this.current || this.intermission);
  }

  constructor(app: Library) {
    super(app, RULES);
    screen.innerHTML = `<style>${style}</style><div id="view"></div>
      <section id="door"><div id="title">${WORDMARK}</div>
        <button class="btn" id="back">Plaza</button><div id="front"></div>
      </section>${play}
      <div id="pause" hidden><div id="actions"></div></div>`;
    this.stake = new Stake((a) => this.act(a));
    const signal = openHall();
    const floor = $('view');
    this.view = new View(app.drawing, PLAIN);
    this.controls = new Controls(floor, $('stick'), signal);
    hall.addEventListener('mousemove', (e) => {
      this.view.mouse.x = (e.clientX / innerWidth) * 2 - 1;
      this.view.mouse.y = (e.clientY / innerHeight) * 2 - 1;
    }, { signal });
    const controls = this.controls;
    hall.classList.toggle('touch', controls.touch);
    controls.owns = () => !!this.current && this.visible && !this.paused && !this.intermission && (controls.active || this.seated);
    controls.navigating = () => !controls.owns() || this.seated;
    controls.onLock = (on) => { if (!on && this.current && !this.busy && !this.paused) this.pause(); };
    controls.onKey = (code) => this.key(code);
    this.hud = new Hud((a) => this.act(a), () => this.audio, controls.touch, app.invite);
    controls.onTableButton = button => controls.owns() && this.seated && this.hud.panels.pad(button);
    this.hud.panels.onLeave = () => this.act({ k: 'leave' });
    $('back').onclick = () => this.back();
    $('next').onclick = () => {
      if (this.current?.world.phase === 'night') this.act({ k: 'ready' });
      else if (this.current?.world.phase === 'over' && app.room()?.hosting) this.end();
    };
    $('again').onclick = () => this.again();
    $('next-match').onclick = () => app.nextGame?.open();
    $('talk').onclick = app.mic;
    $('t-menu').onclick = () => this.pause();
    $('t-menu').append(icon('menu'));
    $('t-throw').append(icon('shoe'));
    $('t-shove').append(icon('shove'));
    const jump = $('t-jump');
    jump.onpointerdown = (e) => {
      jump.setPointerCapture(e.pointerId);
      controls.press('Jump');
    };
    jump.onlostpointercapture = () => controls.down.delete('Jump');
    for (const [id, key] of [['t-use', 'KeyE'], ['t-shove', 'Click'], ['t-throw', 'KeyF']]) {
      $(id).onpointerdown = (e) => { e.preventDefault(); this.key(key); };
    }
    floor.addEventListener('pointerdown', () => {
      if (this.current && !this.busy && !this.paused && (controls.free || !controls.active)) void controls.lock();
    }, { signal });
    addEventListener('keydown', (e) => {
      if (!this.visible || e.repeat || app.tuning()) return;
      if (e.code === 'Escape') return this.back();
      if (!controls.owns() || !this.seated) return;
      if (e.code === 'Tab') this.hud.panels.tab(e.shiftKey);
      if (e.code === 'Enter') { e.preventDefault(); this.hud.panels.press(); }
    }, { signal });
    // An iPhone counts the lifted finger as the touch that allows sound, not the one put down.
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(type, () => this.wake(), { capture: true, passive: true, signal });
    hall.addEventListener('click', (e) => { if (e.composedPath().some((n) => n instanceof HTMLButtonElement)) this.audio?.click(); }, { capture: true, signal });
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.hidden ? this.audio?.rest() : this.wake(), { signal });
  }

  prepare(waited: () => boolean): Promise<void> {
    return this.view.prepare(() => this.stageFirst(), waited);
  }

  async prepareRound(): Promise<void> {
    const s = this.current;
    let phase: World['phase'] | undefined;
    do {
      phase = s?.world.phase;
      await this.view.prepare(() => this.stageFirst(), () => true, () => this.current === s);
    } while (this.current === s && s?.world.phase !== phase);
  }

  private stageFirst(): void {
    const s = this.current;
    s?.frame(1);
    const cast = !s || s.world.phase === 'lobby' || this.intermission ? this.cast(s?.world) : undefined;
    this.view.frame(0.016, s, new Set(), this.controls.yaw, this.controls.pitch, cast, false);
  }

  gamepad(pad: Gamepad | undefined, now: number, dt: number): void {
    if (this.current?.world.phase === 'over') return padMenu(pad, now, undefined, $('receipt'));
    if (!this.match) return padMenu(pad, now, undefined, $('door'));
    this.controls.gamepad(pad, now, dt);
    if (pad) this.rest();
    if (this.current?.world.phase === 'final') this.stake.gamepad(pad, now);
  }
  get visible(): boolean { return !hall.hidden; }
  get paused(): boolean { return !$('pause').hidden || this.app.tuning(); }
  get walks(): boolean { return !this.paused && !this.busy; }
  private get seated(): boolean { return (this.current?.world.players[this.current.me]?.at ?? -1) >= 0; }
  private get intermission(): boolean { return this.current?.world.phase === 'night' || this.current?.world.phase === 'final' || this.current?.world.phase === 'over'; }
  private get busy(): boolean { return this.seated || this.intermission; }

  sound(effects: number, music: number): void { this.audio?.levels(effects, music); }
  /** Voice chat, 1 is nobody speaking. */
  dip(to: number): void { this.audio?.dip(to); }
  private wake(): void {
    if (!this.visible || (typeof document !== 'undefined' && document.hidden)) return;
    if (!this.audio) {
      this.audio = new Sound((name) => this.app.sound.piece(name), this.controls.touch || PLAIN);
      this.sound(settings.sounds, settings.music);
      this.dip(this.app.sound.dipped);
    }
    this.audio.wake();
  }

  private pause(): void {
    if (!this.match || this.intermission) return;
    $('pause').hidden = false;
    $('hud').inert = true;
    this.controls.unlock();
    $('actions').replaceChildren(...this.pauseChoices(() => this.resume()).map(({ label, main, press }) =>
      button(label, main ? 'btn main' : 'btn', press!)));
  }
  private resume(): void {
    $('pause').hidden = true;
    $('hud').inert = false;
    if (!this.busy) void this.controls.lock();
  }
  dispose(): void {
    hall.hidden = true;
    this.current = this.match = undefined;
    this.controls.forced = false;
    this.controls.unlock();
    leaveTables();
    closeHall();
    this.audio?.close();
    this.audio = undefined;
    this.view.dispose();
  }
  private act(a: Act): void { this.audio?.click(); this.current?.act(a); }
  protected moved(): void { if (this.paused) this.pause(); }
  protected stopped(): void { this.audio?.clear(); this.controls.unlock(); }
  session(_next: Session<World, Act, Event>): void {
    this.wake();
    if (this.app.room()?.hosting) void this.controls.lock();
    this.controls.forced = this.app.test && !this.controls.touch;
    this.controls.yaw = Math.PI;
    this.controls.pitch = 0;
    this.hud.reset();
    this.board = '';
    if (this.controls.touch) void this.controls.lock();
    else if (!this.controls.active && !this.controls.locking) this.controls.free = true;
  }

  /** The free seat nearest me, roughly where I look. */
  private guide = '';
  private reach(): number {
    this.guide = '';
    const session = this.current;
    if (!session || this.seated) return -1;
    const me = session.poses[session.me];
    if (!me) return -1;
    const w = session.world, p = w.players[session.me];
    if (!p) return -1;
    const found = sitHint(w, p, me, session.world.players);
    this.guide = found.guide;
    return found.seat;
  }
  /** Escape, Android Back and the lobby button all leave the frontmost screen. */
  back(): void { this.key('Escape'); }

  /** The board on top, where the pad goes from button to button. */
  private get layer(): string { return this.paused ? '#pause' : this.intermission ? '#receipt' : '#door'; }
  private buttons(): HTMLButtonElement[] { return [...screen.querySelectorAll<HTMLButtonElement>(this.layer + ' button:enabled')].filter(b => b.offsetWidth); }
  /** With a pad it shows at once which button is pressed next. */
  private rest(): void {
    if (document.body.dataset.pad === undefined || this.current && !this.paused && (!this.intermission || this.current.world.phase === 'final')) return;
    const at = screen.activeElement as HTMLElement | null;
    if (at?.offsetWidth && at.closest(this.layer)) return;
    const buttons = this.buttons();
    (buttons.find(b => b.classList.contains('main')) ?? buttons[0])?.focus({ preventScroll: true });
  }

  private key(code: string): void {
    if (this.app.tuning()) return;
    if (code === 'Escape' || code === 'Back') {
      if (!this.match) this.app.outside();
      else if (!this.current) this.end();
      else if (this.paused) this.resume();
      else if (this.seated && code === 'Back') this.act({ k: 'leave' });
      else if (!this.intermission) this.pause();
      return;
    }
    if (code === 'PadA' || code === 'Up' || code === 'Down') {
      // The last stake has a slider as well: stake.ts.
      if (this.current?.world.phase === 'final') return;
      if (this.seated && !this.paused && !this.intermission) {
        if (code === 'PadA') this.hud.panels.press();
        else this.hud.panels.tab(code === 'Up');
      } else if (!this.current || this.current.world.phase === 'lobby' || this.paused || this.intermission) {
        const buttons = this.buttons();
        if (!buttons.length) return;
        const at = buttons.findIndex(b => b === screen.activeElement);
        if (code === 'PadA') (buttons[at] ?? buttons.find(b => b.classList.contains('main')) ?? buttons[0])?.click();
        else buttons[(at < 0 ? code === 'Up' ? buttons.length - 1 : 0 : (at + (code === 'Up' ? -1 : 1) + buttons.length) % buttons.length)]?.focus();
      }
      return;
    }
    if (!this.current || this.paused || this.intermission) return;
    if (code === 'KeyE') {
      const s = this.reach();
      if (this.seated) this.act({ k: 'leave' });
      else if (s >= 0) this.act({ k: 'sit', s });
      else if (queued(this.current.world, this.current.world.players[this.current.me])) this.act({ k: 'scrub' });
    }
    if (code === 'Click' && !this.seated) this.act({ k: 'shove' });
    if ((code === 'KeyF' || code === 'Grab') && !this.seated) this.act({ k: 'throw' });
    if (code === 'Space' && this.seated) this.hud.panels.press();
    if (code === 'KeyV' && !this.seated) {
      choose('first', !settings.first);
      this.controls.tilt(0);
    }
    if (code === 'KeyI') this.app.invite();
  }

  tick(): void {
    const s = this.current;
    if (!s || !this.match?.ready()) return;
    const me = s.world.players[s.me];
    s.tick(me.at >= 0 ? idleInput(PLACES[me.at].seats[me.seat].yaw) : this.paused || this.intermission ? idleInput(this.controls.yaw) : this.controls.read());
    if (typeof document !== 'undefined' && document.hidden) s.take();
  }

  private cast(w?: World, ranks = w && this.intermission ? standings(w) : [], showing = false): Cast {
    // The last wheel stands before everybody still in, also while the receipt is read.
    const last = Boolean(w?.final && ranks.some((a) => !a.out)), seen = !last || stands(w!);
    const crew = ranks.length ? ranks.filter((a) => !last || !a.out).map((a): Actor => {
      const crown = seen && shares(w!, ranks, a.p);
      const sad = !crown && (a.out || a.worth < 0);
      return { id: a.p < 0 ? 200 + a.look : a.p, look: a.look, crown, mood: sad ? 'sad' : crown ? 'glad' : undefined };
    }) : (this.app.room()?.who ?? []).map(({ look }, id) => ({ id, look }));
    return { rail: ranks.length ? 0.51 : 0.68, choosing: false, crew, last: last ? { free: showing ? this.stake.free : 0, sign: showing ? this.stake.sign : () => undefined } : undefined, podium: !!ranks.length && ranks[0].worth !== ranks[1]?.worth };
  }

  /** At the rail before the start, and on the podium after each night. */
  lobby(dt: number, _seconds: number): void {
    const room = this.app.room();
    if (!room) return;
    hall.hidden = false;
    hall.classList.remove('playing');
    const s = this.current, w = s?.world;
    const over = w?.phase === 'over', night = w?.phase === 'night' || w?.phase === 'final';
    const ranks = w && (night || over) ? standings(w) : [];
    if (w && s && (night || over)) {
      $('pause').hidden = $('door').hidden = true;
      $('hud').inert = false;
      this.board = '';
      if (w.phase === 'final') { this.results.hide(); this.stake.frame(w, s.me, ranks); }
      else { this.stake.hide(); this.results.frame(w, s.me, room.hosting, ranks, !!this.app.nextGame); ($('again') as HTMLButtonElement).disabled = !!this.app.nextGame?.holding(); }
    } else {
      this.results.hide();
      this.stake.hide();
      const key = JSON.stringify([room.hosting, room.who.length, !!this.match, this.app.nextGame?.holding()]);
      if (key !== this.board) {
        this.board = key;
        $('door').hidden = false;
        $('back').textContent = this.match && this.current ? 'Menu' : 'Plaza';
        const front = $('front');
        front.replaceChildren();
        if (this.match) front.append(el('strong', '', 'Waiting for friends…'));
        else for (const { label, main, press, disabled } of this.lobbyChoices(room)) {
          const item = press ? button(label, main ? 'btn main' : 'btn', press) : el('strong', '', label);
          if (item instanceof HTMLButtonElement) item.disabled = !!disabled;
          front.append(item);
        }
      }
    }
    this.view.frame(dt, s, new Set(), 0, 0, this.cast(w, ranks, true));
    this.audio?.frame(w?.phase === 'lobby' ? undefined : w, s?.poses, s?.me);
  }

  frame(dt: number, now: number): void {
    hall.hidden = false;
    const s = this.current;
    if (!s || s.world.phase === 'lobby') return this.lobby(dt, now);
    if (!this.audio) this.wake();
    s.frame(1);
    const { world: w, me, poses } = s, controls = this.controls;
    for (const e of s.take()) {
      this.view.event(e, w, poses, me);
      this.audio?.event(e, w, poses, me);
      this.hud.event(e, w, me);
      if (e.k === 'morning') { controls.yaw = Math.PI; controls.pitch = 0; }
    }
    const busy = this.busy;
    if (busy !== this.wasBusy) {
      this.wasBusy = busy;
      if (busy) controls.unlock();
      else if (!this.paused) { controls.yaw = poses[me].yaw; controls.pitch = 0; void controls.lock(); }
    }
    $('hud').hidden = this.intermission;
    hall.classList.toggle('film', w.dragging);
    if (this.intermission) return this.lobby(dt, now);
    hall.classList.add('playing');
    this.results.hide();
    this.stake.hide();
    $('door').hidden = true;
    // Chrome can grant the lock a frame after Start or after leaving a table.
    if (!controls.active && !controls.locking && !busy && !this.paused) this.pause();
    if (this.paused && controls.active && !controls.forced) controls.unlock();
    const talking = this.app.talking(), seat = this.reach();
    const padded = document.body.hasAttribute('data-pad');
    const use = padded ? padSign(2) : keyOf('KeyE').replace(/^Key/, '');
    const hint = this.guide || seat >= 0 ? (controls.touch ? '' : use + '  ') + (this.guide.replace('Sit · ', '') || PLACES[seat].name) : controls.free && !padded ? 'Click to look around' : '';
    this.hud.frame(s, hint, dt, talking);
    hall.classList.toggle('seated', this.seated);
    $('cue-walk').hidden = controls.walked || this.seated;
    $('cue-look').hidden = controls.looked || this.seated;
    if (this.lastVoice !== this.app.speaking()) {
      this.lastVoice = this.app.speaking();
      $('talk').replaceChildren(icon(this.lastVoice ? 'mic' : 'micOff'));
      $('talk').setAttribute('aria-pressed', String(this.lastVoice));
    }
    $('talk').classList.toggle('loud', talking.has(me));
    const wash = seat < 0 && w.players[me] && queued(w, w.players[me]);
    $('t-use').classList.toggle('on', seat >= 0 || wash);
    if (controls.touch) $('t-use').textContent = wash ? 'Wash' : 'Sit';
    this.audio?.frame(w, poses, me);
    this.view.frame(dt, s, talking, controls.yaw, controls.pitch);
  }
}
