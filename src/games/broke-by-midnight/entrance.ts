/** Keep the usual walking and shoulder view on the floor. Sitting gives each table its own camera and pointer. */
import type { Drawing } from '../../render/drawing';
import { PLAIN } from '../../render/quality';
import { choose, keyOf, settings } from '../../settings';
import type { Lobby } from '../../net/lobby';
import type { GateGame } from '../gate';
import { Sound } from './audio';
import { invited, Match, type TableSession } from './match';
import { Results } from './ui/results';
import { Controls } from './party/input';
import { idleInput } from './party/types';
import type { Actor } from './render/stage';
import { View } from './render/view';
import { leaveTables } from './games/leave';
import { closeHall, hall, openHall, screen } from './screen';
import { queued } from './games/sink/rules';
import { mayPlay } from './sim/evening';
import { shares } from './sim/final';
import { PLACES } from './sim/room';
import { standings, type Act } from './sim/world';
import { $, button, el, icon } from './ui/dom';
import { Hud } from './ui/hud';
import { WORDMARK } from '../../plaza/wordmark';
import style from './entrance.css?inline';
import play from './ui/play.html?raw';

interface Library {
  drawing: Drawing;
  room(): Lobby | undefined;
  outside(): void;
  finish(): void;
  leave(): void;
  invite(): void;
  settings(): void;
  tuning(): boolean;
  mic(): void;
  speaking(): boolean;
  talking(): Set<number>;
  test: boolean;
}

/** One table at the door. Scenery and controls belong to one visit. */
export class Casino implements GateGame<TableSession> {
  readonly view: View;
  readonly controls: Controls;
  private hud: Hud;
  private results = new Results((a) => this.act(a));
  private audio?: Sound;
  private walked = 0;
  private wasBusy = false;
  private board = '';
  private lastVoice?: boolean;
  match?: Match;
  current?: TableSession;

  constructor(private app: Library) {
    screen.innerHTML = `<style>${style}</style><div id="view"></div>
      <section id="door"><div id="title">${WORDMARK}</div>
        <button class="btn" id="back">Plaza</button><div id="front"></div>
      </section>${play}
      <div id="pause" hidden><div id="actions"></div></div>`;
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
    hall.addEventListener('pointerdown', () => this.wake(), { capture: true, signal });
  }

  get visible(): boolean { return !hall.hidden; }
  get paused(): boolean { return !$('pause').hidden || this.app.tuning(); }
  private get seated(): boolean { return (this.current?.world.players[this.current.me]?.at ?? -1) >= 0; }
  private get intermission(): boolean { return this.current?.world.phase === 'night' || this.current?.world.phase === 'final' || this.current?.world.phase === 'over'; }
  private get busy(): boolean { return this.seated || this.intermission; }

  sound(effects: number, music: number): void {
    if (!this.audio) return;
    this.audio.volume = effects;
    this.audio.music = music;
    this.audio.muted = !this.visible;
  }
  private wake(): void {
    this.audio ??= new Sound();
    this.sound(settings.sounds, settings.music);
    if (this.audio.ctx.state === 'suspended') void this.audio.ctx.resume();
  }

  private pause(): void {
    if (!this.match || this.intermission) return;
    $('pause').hidden = false;
    $('hud').inert = true;
    this.controls.unlock();
    $('actions').replaceChildren(
      button('Resume', 'btn main', () => this.resume()),
      button('Settings', 'btn', this.app.settings),
      this.app.room()?.hosting ? button('End game', 'btn', () => this.end()) : button('Leave room', 'btn', this.app.leave),
    );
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
    if (this.audio) {
      this.audio.muted = true;
      void this.audio.ctx.close();
      this.audio = undefined;
    }
    this.view.dispose();
  }
  private act(a: Act): void { this.audio?.click(); this.current?.act(a); }
  start(room: Lobby): void {
    if (this.match || !room.hosting || room.who.length < 1) return;
    this.wake();
    void this.controls.lock();
    this.match = this.make(room);
    this.match.start();
  }
  private make(room: Lobby): Match {
    return new Match(room, (s) => this.session(s), () => {
      this.current = this.match = undefined;
      this.controls.unlock();
      this.app.finish();
    });
  }
  receive(room: Lobby, peer: string, message: unknown): void {
    if (invited(message) && !room.hosting && !this.match) {
      this.match = this.make(room);
      this.match.join(message);
    } else this.match?.receive(peer, message);
  }
  session(next: TableSession): void {
    this.current = next;
    this.controls.forced = this.app.test && !this.controls.touch;
    this.controls.yaw = Math.PI;
    this.controls.pitch = 0;
    this.hud.reset();
    this.board = '';
    this.walked = 0;
    if (this.controls.touch) void this.controls.lock();
    else if (!this.controls.active && !this.controls.locking) this.controls.free = true;
  }
  end(): void { this.match?.end(); }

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
    const guide = w.phase === 'day' && (!p.sat || p.out === 'alley');
    let best = -1, score = 2.1, nearest = Infinity;
    PLACES.forEach((place, s) => place.seats.forEach((seat, i) => {
      if (!mayPlay(w, p, place) || w.tables[s].poker?.hands.some((h) => h.seat === i && h.p < 0 && !h.out && h.won === undefined)) return;
      if (session.world.players.some((p) => p.here && p.at === s && p.seat === i)) return;
      const dx = place.x - me.x, dz = place.z - me.z;
      const facing = (dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw)) / (Math.hypot(dx, dz) || 1);
      if (guide && !['shark', 'shop', 'bar'].includes(place.kind)) {
        const far = Math.hypot(seat.x - me.x, seat.z - me.z);
        if (far < nearest) {
          nearest = far;
          const angle = Math.atan2(seat.x - me.x, seat.z - me.z) - me.yaw;
          const arrow = '↑↖←↙↓↘→↗'[(Math.round(angle * 4 / Math.PI) + 80) % 8];
          this.guide = `Sit · ${place.name}${far > 2.1 ? ' ' + arrow + ' ' + Math.ceil(far) + 'm' : ''}`;
          if (far <= 2.1) [best, score] = [s, far];
        }
        return;
      }
      if (facing < 0.45) return;
      const value = Math.hypot(seat.x - me.x, seat.z - me.z) + (1 - facing) * 0.7;
      if (value < score) [best, score] = [s, value];
    }));
    if (best < 0 && queued(w, p)) this.guide = p.plateAt ? 'Washing…' : 'Wash a plate';
    return best;
  }
  /** Escape, Android Back and the lobby button all leave the frontmost screen. */
  back(): void { this.key('Escape'); }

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
      if (this.seated && !this.paused && !this.intermission) {
        if (code === 'PadA') this.hud.panels.press();
        else this.hud.panels.tab(code === 'Up');
      } else if (!this.current || this.current.world.phase === 'lobby' || this.paused || this.intermission) {
        const layer = this.paused ? '#pause' : this.intermission ? '#receipt' : '#door';
        const buttons = [...screen.querySelectorAll<HTMLButtonElement>(layer + ' button:enabled')].filter(b => b.offsetWidth);
        if (!buttons.length) return;
        const at = buttons.findIndex(b => b === screen.activeElement);
        if (code === 'PadA') (buttons[at] ?? buttons.find(b => b.classList.contains('main')) ?? buttons[0])?.click();
        else buttons[(Math.max(0, at) + (code === 'Up' ? -1 : 1) + buttons.length) % buttons.length]?.focus();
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
    if (document.hidden) s.take();
  }

  /** At the rail before the start, and on the podium after each night. */
  lobby(dt: number, _seconds: number): void {
    const room = this.app.room();
    if (!room) return;
    hall.hidden = false;
    const s = this.current, w = s?.world;
    const over = w?.phase === 'over', night = w?.phase === 'night' || w?.phase === 'final';
    const ranks = w && (night || over) ? standings(w) : [];
    const crew = ranks.length ? ranks.map((a): Actor => {
      const crown = shares(w!, ranks, a.p);
      const sad = !crown && (a.out || a.worth < 0);
      return { id: a.p < 0 ? 200 + a.look : a.p, look: a.look, crown, mood: sad ? 'sad' : crown ? 'glad' : undefined };
    }) : room.who.map(({ look }, id) => ({ id, look }));
    if (w && s && (night || over)) {
      $('pause').hidden = $('door').hidden = true;
      $('hud').inert = false;
      this.board = '';
      this.results.frame(w, s.me, room.hosting, ranks);
    } else {
      this.results.hide();
      const key = JSON.stringify([room.hosting, room.who.length, !!this.match]);
      if (key !== this.board) {
        this.board = key;
        $('door').hidden = false;
        $('back').textContent = this.match && this.current ? 'Menu' : 'Plaza';
        const front = $('front');
        front.replaceChildren();
        if (this.match) front.append(el('strong', '', 'Waiting for friends…'));
        else {
          front.append(button(`Invite · ${room.code}`, 'btn', this.app.invite));
          if (room.hosting) front.append(button('Start', 'btn main', () => this.start(room)));
          else front.append(el('strong', '', `Waiting for ${room.who[0]?.name ?? 'host'}`));
        }
      }
    }
    this.view.frame(dt, s, new Set(), 0, 0, { rail: ranks.length ? 0.51 : 0.68, choosing: false, crew, podium: !!ranks.length && ranks[0].worth !== ranks[1]?.worth });
    this.audio?.frame(undefined);
  }

  frame(dt: number, now: number): void {
    hall.hidden = false;
    const s = this.current;
    if (!s || s.world.phase === 'lobby') return this.lobby(dt, now / 1000);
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
    if (this.intermission) return this.lobby(dt, now / 1000);
    this.results.hide();
    $('door').hidden = true;
    // Chrome can grant the lock a frame after Start or after leaving a table.
    if (!controls.active && !controls.locking && !busy && !this.paused) this.pause();
    if (this.paused && controls.active && !controls.forced) controls.unlock();
    const talking = this.app.talking(), seat = this.reach();
    const use = keyOf('KeyE').replace(/^Key/, '');
    const hint = this.guide || seat >= 0 ? (controls.touch ? '' : use + '  ') + (this.guide || PLACES[seat].name) : controls.free ? 'Click to look around' : '';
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
    const mine = poses[me];
    if (mine && !this.seated && mine.y < 0.05) {
      this.walked += Math.hypot(mine.vx, mine.vz) * dt;
      if (this.walked > 1.35) { this.walked = 0; this.audio?.step(1); }
    }
    this.audio?.frame(w, mine);
    this.view.frame(dt, s, talking, controls.yaw, controls.pitch);
  }
}
