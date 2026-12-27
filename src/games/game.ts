/** The ordinary gate. The host owns the rules, each visitor owns its scenery and the room owns the friends. */
import { PerspectiveCamera } from 'three';
import { pictureHeight } from '../glass';
import { wearing, type Wear } from '../render/cast';
import { Follow } from '../render/follow';
import { day, LitScene, type Mood } from '../render/light';
import { nameAt, oneName, type NameBox } from '../render/onename';
import { shadeUnder } from '../render/shade';
import { Actor, Place } from '../render/stage';
import { PRONE, WIND } from '../render/surface';
import { keyOf, type Deed } from '../settings';
import { walker } from '../sim/stride';
import { icon } from '../ui';
import { Round, type Library, type Visit } from './gate';
import type { Open } from './load';
import type { Session } from './party/session';
import { idleInput, type Rules } from './party/types';
import type { Runner } from './party/walking';
import './game.css';

type World = { players: Runner[]; clock: number };
export interface Game<W extends World, A, E> {
  title: string;
  players: [min: number, max: number];
  rules: Rules<W, A, E>;
  /** Seat of the winner or words for a tie, cooperative result, etc. */
  winner(w: W): number | string;
  /** The light. The plaza's day unless you say otherwise. */
  mood?: Mood;
  /** Of the main button. */
  color?: string;
  music?: Library['sound']['tune'];
  outfit?: Wear;
  /** Build once per visit. Attach listeners with signal. The drawing owns everything in the scene. */
  scene(scene: LitScene, signal: AbortSignal): void | ((w: W, dt: number, seconds: number, me: number) => void);
  clear?: Parameters<Follow['update']>[4];
  event?(e: E, me: number, sound: Library['sound']): void;
  prompt?(w: W, me: number): string;
  buttons?: { label: string; key: string; action: A }[];
}

export function game<W extends World, A, E>(spec: Game<W, A, E>): Open {
  return (app) => new Play(app, spec);
}

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => Object.assign(document.createElement(tag), { textContent: text });
function button(label: string, press: () => void, kind = '') {
  return Object.assign(element('button', label), { type: 'button', className: kind, onclick: press });
}

class Play<W extends World, A, E> extends Round<W, A, E> implements Visit {
  private visit = new AbortController();
  private scene: LitScene;
  private draw: ReturnType<Game<W, A, E>['scene']>;
  private place = new Place(0, 0, 0);
  private camera = new PerspectiveCamera(55, 1, 0.1, 200);
  private follow = new Follow();
  private actors: Actor[] = [];
  private labels: HTMLElement[] = [];
  private gone = new Set<number>();
  private root = element('section');
  private menu = element('div');
  private mic = button('Microphone', this.app.mic, 'mic');
  private prompt = element('strong');
  private hint = element('aside');
  private taught = false;
  private winner?: number;
  private thumbs = document.getElementById('thumbs');
  private page = '';
  private paused = false;
  private locked = false;
  private walked = 0;
  private grounded = true;
  visible = false;

  constructor(app: Library, private spec: Game<W, A, E>) {
    super(app, spec.rules, spec.players);
    const { signal } = this.visit;
    this.scene = new LitScene(spec.mood ?? day, signal);
    this.draw = spec.scene(this.scene, signal);
    this.root.className = 'gate-play';
    if (spec.color) this.root.style.setProperty('--gold', spec.color);
    app.sound.tune = spec.music ?? 'plaza';
    this.menu.id = 'gate-menu';
    this.mic.innerHTML = icon('mic');
    this.mic.ariaLabel = 'Microphone';
    this.hint.hidden = true;
    this.root.append(this.menu, this.prompt, this.mic, this.hint);
    if (this.thumbs) this.root.append(this.thumbs);
    for (const [i, { label, action }] of (spec.buttons ?? []).entries()) {
      const b = button(label, () => this.current?.act(action), 'move');
      b.style.setProperty('--n', String(i));
      this.root.append(b);
    }
    addEventListener('keydown', (e) => {
      if (e.repeat || app.tuning() || !this.visible) return;
      if (e.code === 'Escape') this.back();
    }, { signal });
    document.body.append(this.root);
  }

  back(): void {
    if (!this.match) this.app.outside();
    else if (this.paused) this.resume();
    else if (this.current && !this.current.finished) this.pause();
  }
  private pause(): void {
    this.paused = true;
    this.app.controls.unlock();
  }
  private resume(): void {
    this.paused = this.locked = false;
    void this.app.controls.lock(document.body.dataset.pad !== undefined);
  }
  session(next: Session<W, A, E>): void {
    const { controls } = this.app;
    controls.yaw = next.world.players[next.me].yaw;
    controls.pitch = 0.08;
    this.winner = undefined;
    if (!controls.touch && !this.taught) {
      const pad = document.body.dataset.pad !== undefined;
      const key = (k: Deed) => keyOf(k).replace(/^Key/, '');
      const move = pad ? 'Left stick' : [key('KeyW'), key('KeyA'), key('KeyS'), key('KeyD')].join('');
      this.hint.replaceChildren(element('kbd', move), ' Move ', element('kbd', pad ? 'A' : key('Space')), ' Jump ',
        element('kbd', pad ? 'Start' : 'Esc'), ' Pause');
    }
    this.grounded = true;
    this.walked = 0;
    this.follow = new Follow();
    this.resume();
  }
  protected stopped(): void { this.app.controls.unlock(); }
  emote(row: number, emote: number): void {
    const actor = this.actors[this.match?.seatOf(row) ?? row];
    if (actor) {
      actor.act(emote, performance.now() / 1000);
      this.app.sound.call(row, actor.key, emote, 0);
    }
  }

  tick(): void {
    const s = this.current;
    if (!s || !this.match?.ready()) return;
    if (this.paused && s.world.players.length === 1) return;
    const controls = this.paused || this.app.tuning() ? undefined : this.app.controls;
    if (controls && this.spec.buttons) {
      for (const b of this.spec.buttons) if (controls.tapped(b.key)) s.act(b.action);
    }
    const input = controls?.read();
    if (input?.jump || s.world.clock >= 5) this.taught = true;
    if (input?.emote) this.app.room()?.emote(input.emote);
    s.tick(input ?? idleInput(this.app.controls.yaw));
    if (document.hidden) s.take();
  }

  private screen(room: NonNullable<ReturnType<Library['room']>>, state: string): void {
    const { app, spec, menu, current } = this;
    const n = room.who.length;
    const key = JSON.stringify([state, room.hosting, n, room.who[0]?.name]);
    if (this.page === key) return;
    this.page = key;
    this.root.dataset.screen = state;
    menu.replaceChildren();
    menu.hidden = state === 'play';
    if (this.thumbs) this.thumbs.hidden = !menu.hidden;
    if (menu.hidden) return;
    const actions = element('div'), title = element('h1', spec.title);
    menu.append(title, actions);
    if (state === 'wait') {
      actions.append(element('b', 'Waiting for friends…'));
      if (room.hosting) actions.append(button('Cancel', () => this.end()));
      return;
    }
    const result = state === 'results';
    if (state === 'pause') title.textContent = 'Paused';
    if (result && current) {
      const win = spec.winner(current.world);
      if (typeof win === 'number') this.winner = win;
      title.textContent = typeof win === 'number' ? current.world.players[win].name + ' wins!' : win;
      this.stopped();
    }
    const choices = state === 'pause' ? this.pauseChoices(() => this.resume()) : this.lobbyChoices(room, result);
    if (state !== 'pause' && (!result || room.hosting)) {
      choices.unshift({ label: 'Plaza', back: true, press: result ? () => this.end() : app.outside });
    }
    for (const { label, main, press, back, leave } of choices) {
      const item = press ? button(label, press, main ? 'main' : leave ? 'leave' : '') : element('b', label);
      if (back) item.dataset.back = '';
      actions.append(item);
    }
    if (document.body.dataset.pad !== undefined) actions.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true });
  }

  frame(dt: number, seconds: number): void {
    const { app, current: s, scene, camera, actors, spec } = this, room = app.room();
    if (!room) return;
    this.visible = true;
    const waiting = this.match?.waitingForFriends;
    if (s && !s.finished && !this.paused) {
      if (app.controls.active) this.locked = true;
      else if (this.locked) this.pause();
    }
    const state = !this.match ? 'lobby' : s?.finished ? 'results' : this.paused ? 'pause' : waiting ? 'wait' : 'play';
    this.screen(room, state);
    this.hint.hidden = state !== 'play' || app.controls.touch || this.taught;
    if (this.mic.ariaPressed !== String(app.speaking())) this.mic.ariaPressed = String(app.speaking());
    const talking = app.talking(), stage = !s || state === 'wait' || state === 'results';
    const people = s?.world.players ?? room.who;
    const labels: NameBox[] = [];
    app.drawing.fit.update(scene, dt);
    camera.aspect = innerWidth / pictureHeight();
    WIND.value = seconds;
    PRONE.value = 0;
    s?.frame(1);
    if (s) {
      for (const e of s.take()) spec.event?.(e, s.me, app.sound);
      this.draw?.(s.world, dt, seconds, s.me);
    }
    const p = s?.poses[s.me];
    if (stage || !p) {
      if (camera.view?.enabled) camera.clearViewOffset();
      camera.fov = 46;
      camera.position.set(0, 1.85, Math.max(5.15, people.length * 1.65 / camera.aspect));
      camera.lookAt(0, 0.9, 0);
      camera.updateProjectionMatrix();
    } else {
      this.follow.update(camera, { ...p, speed: Math.hypot(p.vx, p.vz) }, app.controls, dt, spec.clear);
      const grounded = p.y <= 0.001;
      if (grounded !== this.grounded) app.sound.effect(grounded ? 'land' : 'jump');
      this.grounded = grounded;
      if (grounded && (this.walked += Math.hypot(p.vx, p.vz) * dt) >= 1.35) {
        this.walked %= 1.35;
        app.sound.effect('step-planks');
      }
    }
    camera.updateMatrixWorld();
    scene.aim(stage ? 0 : p!.x, stage ? 0 : p!.y, stage ? 0 : p!.z);
    for (const a of actors.splice(people.length)) a.dispose();
    for (const label of this.labels.splice(people.length)) label.remove();
    people.forEach((f, id) => {
      const key = wearing(spec.outfit ?? 'plaza', f.look);
      if (actors[id]?.key !== key) {
        actors[id]?.dispose();
        actors[id] = new Actor(this.place, key, [0, 0], 0, false, f.look + 0.3).enter(scene);
      }
      const actor = actors[id], pose = s?.poses[id];
      const body = stage || !pose ? walker((id - (people.length - 1) / 2) * 1.35, 0, 0)
        : { ...pose, grounded: pose.y <= 0.001, speed: Math.hypot(pose.vx, pose.vz) };
      const away = s && !s.world.players[id].here;
      actor.mood.act = this.winner === id ? 'win' : undefined;
      actor.walk(body, dt, seconds, away);
      if (!this.labels[id]) this.root.append(this.labels[id] = element('span'));
      const label = this.labels[id], spot = nameAt(camera, body, id, 1.92);
      label.hidden = !!(spot.hidden || away || (state === 'results' && (people.length === 1 || id === this.winner)) || (!stage && id === s?.me));
      if (label.hidden) return;
      if (label.textContent !== f.name) label.textContent = f.name;
      label.classList.toggle('speaks', talking.has(id));
      label.classList.toggle('me', stage && people.length > 1 && id === (s?.me ?? room.me));
      label.style.transform = 'translate(' + spot.x + 'px,' + (spot.y + (stage && camera.aspect > 2 ? 5 : -6)) + 'px) translate(-50%, -100%)';
      labels.push({ ...spot, w: label.offsetWidth / 2, h: 14, far: actor.spot.distanceTo(camera.position) });
    });
    oneName(labels, this.gone);
    for (const id of this.gone) this.labels[id].hidden = true;
    const prompt = state === 'play' && s ? spec.prompt?.(s.world, s.me) ?? '' : '';
    if (prompt !== this.prompt.textContent) this.prompt.textContent = prompt;
    shadeUnder(camera, actors);
    app.drawing.draw(scene, camera, seconds);
  }

  dispose(): void {
    this.visit.abort();
    this.app.sound.tune = undefined;
    this.stopped();
    if (this.thumbs) {
      this.thumbs.hidden = false;
      document.getElementById('hud')!.append(this.thumbs);
    }
    this.root.remove();
    for (const a of this.actors) a.dispose();
    this.app.drawing.release(this.scene);
    this.current = this.match = undefined;
    this.visible = false;
  }
}
