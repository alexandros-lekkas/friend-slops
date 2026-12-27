/** The ordinary gate. The host owns the rules, each visitor owns its scenery and the room owns the friends. */
import { closest } from '../render/company';
import { el, button } from '../dom';
import { padSign } from '../gamepad';
import { Box3, Group, MathUtils, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { pictureHeight } from '../glass';
import { wearing, type Wear } from '../render/cast';
import { Follow } from '../render/follow';
import { day, LitScene, type Mood } from '../render/light';
import { clearTo, fadeTo, freeCamera, hides, inWay, mayFade, type Inside } from '../render/makeway';
import { clearNames, nameAt, type NameBox } from '../render/onename';
import { shadeUnder } from '../render/shade';
import { Shore } from '../render/shore';
import { Actor, Place } from '../render/stage';
import { PRONE, SEEN, WIND } from '../render/surface';
import { keyOf, swaying, type Deed } from '../settings';
import { walker } from '../sim/stride';
import { icon } from '../ui';
import { Round, type Library, type Visit } from './gate';
import type { Open } from './load';
import type { Session } from './party/session';
import { idleInput, type Body, type Rules } from './party/types';
import type { Runner } from './party/walking';
import { Buttons, type GameButton } from './buttons';
import { Juice } from './juice';
import './game.css';

type World = { players: Runner[]; clock: number };
/** Hang things on these. They stay on when somebody changes clothes. */
export interface Anchors { /** On top of the head. */ head: Object3D; /** Between the shoulders. */ chest: Object3D; /** In the fist. */ hand: Object3D }
/** Colours of the writing and of what it is written on, and a font. */
export interface Style { letters: string; plate: string; font?: string }
export interface PropRound<W> { world: W; poses: Body[]; me: number; readonly snapshotClock?: number }
export interface Props<W> {
  press(s: PropRound<W>, action: unknown): void;
  frame(s: PropRound<W> | undefined, dt: number): Body[] | undefined;
  pose(actor: Actor, id: number): void;
}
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
  style?: Style;
  music?: Library['sound']['tune'];
  /** From calm (0) to full percussion (1). */
  tension?(w: W, me: number): number;
  /** Named effects to make before this game's first round. */
  sounds?: readonly string[];
  outfit?: Wear;
  /** Show nameplates during play. Defaults to true. */
  names?: boolean;
  arms?(w: W, id: number, time: number, actor: Pick<Actor['person'], 'arms'>): void;
  /** Points or the like by seat, for the results. */
  scores?(w: W): number[];
  /** Whether this viewer can draw a person and their name, including on the host. */
  visible?(w: W, id: number, viewer: number): boolean;
  /** Build once per visit. Attach listeners with signal. The drawing owns everything in the scene.
   *  What it returns runs in every picture, in the lobby too, with a world that has not begun. */
  scene(scene: LitScene, signal: AbortSignal, juice: Juice): void | ((w: W, dt: number, seconds: number, me: number, people: Anchors[]) => void);
  /** Sand and sea: how high the ground is. People walk at 0, and the sea lies 0.6 lower. */
  shore?(x: number, z: number): number;
  /** A fixed view with screen-relative controls. Returns true when it set the camera. */
  view?(camera: PerspectiveCamera, w: W, dt: number, stage: boolean): boolean;
  /** True: the floor rises and falls, as on stairs, people always stand on it and nobody jumps. With `floor` in the rules they
   *  can jump, and nothing is needed here. A function answers for rules that move people in their own way: does this seat touch the ground? */
  floor?: boolean | ((w: W, seat: number) => boolean);
  /** Where a person is drawn, just before drawing: change `runner`, for a load carried by two. */
  pose?(id: number, count: number, runner: { x: number; y: number; z: number; yaw: number }): void;
  /** The match has ended or been left: put away what only it needed. */
  stopped?(): void;
  /** Walls the camera must stay out of: whether one is nearer than pad to this spot. Loose things and people fade by themselves. */
  inside?: Inside;
  event?(e: E, me: number, sound: Library['sound'], juice: Juice): void;
  prompt?(w: W, me: number): string;
  firstPerson?: boolean;
  props?(scene: LitScene, camera: PerspectiveCamera, signal: AbortSignal): Props<W>;
  /** The point a disguised player or spectator follows. Network bodies stay public. */
  follow?(w: W, seat: number): Pick<Body, 'x' | 'y' | 'z'> | undefined;
  /** Keep the mouse available for aiming gestures in an overview game. */
  freeCursor?: boolean;
  /** Label and icon may be functions `(w, me)`, `ready` dims. See buttons.ts. */
  buttons?: GameButton<W, A>[];
}

export function game<W extends World, A, E>(spec: Game<W, A, E>): Open {
  return (app) => new Play(app, spec);
}

type Box = Omit<NameBox, 'id' | 'far'>;
/** Half as high as a name with its rim. */
const HALF = 14.5;
/** Loose things in the scene, not the ground or the walls around everybody. */
const LOOSE = 12;
const [SIZE, CHEST, AT] = [new Vector3(), new Vector3(), new Vector3()];
const loose = (o: Object3D) => { const { x, z } = new Box3().setFromObject(o).getSize(SIZE); return x < LOOSE && z < LOOSE; };

class Play<W extends World, A, E> extends Round<W, A, E> implements Visit {
  private visit = new AbortController();
  private scene: LitScene;
  private draw: ReturnType<Game<W, A, E>['scene']>;
  private juice: Juice;
  private feet: { grounded: boolean; distance: number; side: number; squash: number; size: number }[] = [];
  private place = new Place(0, 0, 0);
  private camera = new PerspectiveCamera(55, 1, 0.1, 200);
  private props?: Props<W>;
  private follow = new Follow();
  private actors: Actor[] = [];
  private anchors: (Anchors & Record<string, Object3D>)[] = [];
  private things: Object3D[];
  /** What may fade and has had its glassy look made, and whether the card is getting it now. */
  private glazed = new WeakSet<Object3D>();
  private glazing = false;
  private shore?: Shore;
  private reach?: ReturnType<typeof clearTo>;
  /** Who stands in the lobby, in a world of their own that never starts. */
  private idle?: { key: string; world: W };
  private labels: HTMLElement[] = [];
  private rows = new Map<number, number>();
  private buttons?: Buttons<W, A>;
  /** Where names may not be, measured now and then. */
  private fixed = { for: '', age: 0, boxes: [] as Box[] };
  /** What this game put on the page beside the kit's own. */
  private own: Element[] = [];
  private root = el('section');
  private menu = el('div');
  private mic = button('Microphone', 'mic', this.app.mic);
  private prompt = el('strong');
  private hint = el('aside');
  private count = el('div');
  private counted = false;
  /** Where the big number stands. */
  private counts?: Box;
  private ending = 0;
  private ended = false;
  private visualTime?: number;
  private taught = false;
  private winner?: number;
  private thumbs = document.getElementById('thumbs');
  private page = '';
  private paused = false;
  get walks(): boolean { return !this.paused; }
  private locked = false;
  private walked = 0;
  private grounded = true;
  visible = false;

  constructor(app: Library, private spec: Game<W, A, E>) {
    super(app, spec.rules, spec.players, true);
    const { signal } = this.visit;
    this.scene = new LitScene(spec.mood ?? day, signal);
    this.juice = new Juice(this.scene);
    const bare = new Set(this.scene.children), page = new Set(document.body.children ?? []);
    this.draw = spec.scene(this.scene, signal, this.juice);
    this.things = this.scene.children.filter((o) => !bare.has(o) && loose(o));
    this.props = spec.props?.(this.scene, this.camera, signal);
    if (spec.shore) this.scene.add(this.shore = new Shore(spec.shore, this.scene));
    if (spec.inside) this.reach = clearTo(spec.inside);
    this.root.className = 'gate-play';
    if (app.controls.touch) this.root.dataset.touch = '';
    const { letters, plate, font } = spec.style ?? {};
    for (const [name, value] of Object.entries({ gold: spec.color, letters, plate, font })) if (value) this.root.style.setProperty('--' + name, value);
    if (letters) this.root.dataset.style = '';
    if (spec.sounds?.length) app.sound.need(...spec.sounds);
    app.sound.tune = spec.music ?? 'plaza';
    this.menu.id = 'gate-menu';
    this.mic.innerHTML = icon('mic');
    this.mic.ariaLabel = 'Microphone';
    this.hint.hidden = true;
    this.count.className = 'count';
    this.count.hidden = true;
    this.root.append(this.menu, this.prompt, this.mic, this.hint, this.count);
    if (this.thumbs) {
      this.root.append(this.thumbs);
      // Its own picture is on a sheet that only the island loads.
      const jump = this.thumbs.querySelector('.jump > span');
      if (jump) {
        const was = jump.innerHTML;
        jump.innerHTML = icon('jump');
        signal.addEventListener('abort', () => { jump.innerHTML = was; }, { once: true });
      }
      if (spec.floor === true) this.root.dataset.floor = '';
    }
    if (spec.buttons) {
      this.buttons = new Buttons(spec.buttons, app.id, app.controls, spec.floor !== true, (action) => this.act(action));
      this.root.append(...this.buttons.all.map(({ b }) => b));
    }
    addEventListener('keydown', (e) => {
      if (e.repeat || app.tuning() || !this.visible) return;
      if (e.code === 'Escape') this.back();
    }, { signal });
    this.own = [...document.body.children ?? []].filter((e) => !page.has(e) && !(e instanceof HTMLScriptElement));
    document.body.append(this.root);
  }

  private act(action: A): void {
    const s = this.current;
    if (!s || s.finished || this.paused || !this.match?.ready()) return;
    this.props?.press(s, action);
    s.act(action);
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
    void this.app.controls.lock(this.spec.freeCursor || document.body.dataset.pad !== undefined);
  }
  session(next: Session<W, A, E>): void {
    const { controls } = this.app;
    controls.yaw = next.world.players[next.me].yaw;
    controls.pitch = 0.08;
    this.winner = undefined;
    this.counted = this.ended = false;
    this.ending = 0;
    this.visualTime = undefined;
    if (!controls.touch && !this.taught) {
      const pad = document.body.dataset.pad !== undefined;
      const key = (k: Deed) => keyOf(k).replace(/^Key/, '');
      const move = pad ? 'Left stick' : [key('KeyW'), key('KeyA'), key('KeyS'), key('KeyD')].join('');
      const sign = (button: number) => { const it = el('kbd', '', padSign(button)); it.dataset.padSign = String(button); return it; };
      this.hint.replaceChildren(el('kbd', '', move), ' Move ');
      if (this.spec.floor !== true) this.hint.append(pad ? sign(0) : el('kbd', '', key('Space')), ' Jump ');
      this.hint.append(pad ? sign(9) : el('kbd', '', 'Esc'), ' Pause');
    }
    this.grounded = true;
    this.walked = 0;
    this.feet = [];
    this.follow = new Follow();
    this.resume();
  }
  protected winnerSeat(): number | undefined {
    if (!this.current?.finished) return undefined;
    const result = this.spec.winner(this.current.world);
    return typeof result === 'number' && Number.isInteger(result) && result >= 0 ? result : undefined;
  }

  protected stopped(): void { this.app.controls.unlock(); this.spec.stopped?.(); }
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
    // Bots wait too. Only friends would notice.
    if (this.paused && this.app.room()?.who.length === 1) return;
    const controls = this.paused || this.app.tuning() ? undefined : this.app.controls;
    if (controls) for (const action of this.buttons?.tapped() ?? []) this.act(action);
    if (controls && this.spec.view) controls.yaw = Math.PI;
    const input = controls?.read();
    if (input?.jump || s.world.clock >= 5) this.taught = true;
    if (input?.emote) this.app.room()?.emote(input.emote);
    s.tick(input ?? idleInput(this.app.controls.yaw));
    if (document.hidden) s.take();
  }

  /** On the ground, not in the air. */
  private stands(s: Session<W, A, E>, id: number, p: Body): boolean {
    const { floor, rules } = this.spec;
    if (typeof floor === 'function') return floor(s.world, id);
    if (floor || !rules.floor) return floor || p.y <= 0.001;
    // The others are drawn a little late, and the ground may have moved since.
    return id === s.me ? p.y <= rules.floor(s.world, p.x, p.z, id) + 0.1 : s.world.players[id].grounded;
  }

  private screen(room: NonNullable<ReturnType<Library['room']>>, state: string): void {
    const { app, spec, menu, current } = this;
    const n = room.who.length;
    const key = JSON.stringify([state, room.hosting, n, room.who[0]?.name, app.nextGame?.holding()]);
    if (this.page === key) return;
    this.page = key;
    this.root.dataset.screen = state;
    menu.replaceChildren();
    menu.hidden = state === 'play';
    if (this.thumbs) this.thumbs.hidden = !menu.hidden;
    if (menu.hidden) return;
    const actions = el('div'), title = el('h1', '', spec.title);
    menu.append(title);
    const scores = state === 'results' && current && spec.scores?.(current.world);
    if (scores) {
      const list = el('ol');
      scores.map((n, id) => ({ n, id })).sort((a, b) => b.n - a.n).forEach(({ n, id }) => {
        const row = el('li', '', current.world.players[id].name + ' ');
        row.append(el('b', '', String(n)));
        list.append(row);
      });
      menu.append(list);
    }
    menu.append(actions);
    if (state === 'wait') {
      actions.append(el('b', '', 'Waiting for friends…'));
      if (room.hosting) actions.append(button('Cancel', '', () => this.end()));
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
    for (const { label, main, press, back, leave, disabled } of choices) {
      const item = press ? button(label, main ? 'main' : leave ? 'leave' : '', press) : el('b', '', label);
      if (back) item.dataset.back = '';
      if (item instanceof HTMLButtonElement) item.disabled = !!disabled;
      actions.append(item);
    }
    if (document.body.dataset.pad !== undefined) actions.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true });
  }

  /** The world before a round, with everybody in their seats. */
  private lobby(who: { name: string; look: number }[]): W {
    const key = JSON.stringify(who.map(({ name, look }) => [name, look]));
    if (this.idle?.key !== key) {
      const { world, join } = this.spec.rules.create();
      for (const { name, look } of who) join(name, look);
      this.idle = { key, world };
    }
    return this.idle!.world;
  }

  /** What lies on the picture and no name may cover: the line at the top, the buttons and whatever the game itself put on the page. */
  private front(prompt: string, state: string, count: string): Box[] {
    const key = [prompt, state, count, innerWidth, innerHeight].join('|');
    if (this.fixed.for === key && ++this.fixed.age < 15) return this.fixed.boxes;
    const boxes: Box[] = [], room = innerWidth * innerHeight / 4;
    const add = (e: Element, deep = 0) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      // A sheet over the whole picture is not in the way, but what stands on it is.
      if (width * height > room) { if (deep < 3) for (const child of e.children) add(child, deep + 1); }
      else if (width && height && e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) !== false) boxes.push({ x: x + width / 2, y: y + height / 2, w: width / 2 + 3, h: height / 2 + 3 });
    };
    this.counts = undefined;
    if (count) {
      add(this.count);
      this.counts = boxes[0];
    }
    for (const e of [...this.root.querySelectorAll(':scope > strong, :scope > button, #thumbs > button, h1, ol'), document.getElementById('gate-wave'), ...this.own]) if (e) add(e);
    this.fixed = { for: key, age: 0, boxes };
    return boxes;
  }

  /** Whatever may have to make way gets its glassy shaders in the lobby and before Go. In a round it would stop the picture. */
  private glaze(): void {
    if (this.glazing) return;
    const fresh = [...this.things, ...this.actors.flatMap((a) => a.ready ? [a.person.root] : [])].filter((o) => !this.glazed.has(o));
    if (!fresh.length) return;
    for (const o of fresh) {
      this.glazed.add(o);
      mayFade(o);
    }
    this.glazing = true;
    void this.app.drawing.getReady(this.scene, this.camera, () => !this.visit.signal.aborted)
      .catch((error) => console.warn('What fades could not get ready.', error)).then(() => { this.glazing = false; });
  }

  /** Between the camera and you, or right before the camera. */
  private makeWay(dt: number, me: Runner | undefined): void {
    const cam = this.camera.position;
    if (me) CHEST.set(me.x, me.y + 1.2, me.z);
    for (const thing of this.things) {
      if (!thing.visible && (thing.userData.fade ?? 1) === 1) continue;
      fadeTo(thing, me && hides(thing, cam, CHEST) ? 0 : 1, dt);
    }
    this.actors.forEach(({ person: { root } }, id) => {
      AT.copy(root.position).y = me ? CHEST.y + (cam.y - CHEST.y) / 2 : 0;
      // With your back to a wall your own head would fill the picture.
      const hidden = me && (id === this.current?.me ? cam.distanceTo(CHEST) < 1.5 : inWay(AT, cam, CHEST, 0.5));
      fadeTo(root, hidden ? 0 : 1, dt);
    });
  }

  frame(dt: number, seconds: number): void {
    const { app, current: s, scene, camera, actors, spec } = this, room = app.room();
    if (!room) return;
    this.visible = true;
    const waiting = this.match?.waitingForFriends;
    const justEnded = !!s?.finished && !this.ended;
    if (justEnded && s) {
      this.ended = true;
      this.ending = swaying() ? 0.65 : 0;
      const win = spec.winner(s.world);
      if (typeof win === 'number') {
        this.winner = win;
        const p = s.world.players[win];
        if (p) this.juice.burst('confetti', p.x, p.y + 1, p.z);
      }
    }
    const ending = this.ending > 0;
    this.ending = Math.max(0, this.ending - dt);
    const visualDt = ending ? dt * 0.22 : dt;
    this.visualTime = (this.visualTime ?? seconds - visualDt) + visualDt;
    const visualTime = this.visualTime;
    if (s && !s.finished && !this.paused) {
      if (app.controls.active) this.locked = true;
      else if (this.locked) this.pause();
    }
    const state = !this.match ? 'lobby' : s?.finished && !ending ? 'results' : this.paused && !ending ? 'pause' : waiting ? 'wait' : 'play';
    // Everybody lines up for the results, so the winner gets theirs there as well.
    if (state === 'results' && this.root.dataset.screen !== 'results' && this.winner !== undefined && s) this.juice.burst('confetti', (this.winner - (s.world.players.length - 1) / 2) * 1.35, 1.9, 0);
    this.screen(room, state);
    if (s?.countdown) this.counted = true;
    const count = state === 'play' && s && !s.finished && this.counted ? (s.countdown ? String(Math.ceil(s.countdown / 60)) : s.world.clock < 0.6 ? 'Go!' : '') : '';
    this.count.hidden = !count;
    if (this.count.textContent !== count) this.count.textContent = count;
    this.hint.hidden = state !== 'play' || app.controls.touch || this.taught;
    if (this.mic.ariaPressed !== String(app.speaking())) this.mic.ariaPressed = String(app.speaking());
    const talking = app.talking(), stage = !s || state === 'wait' || state === 'results';
    const people = s?.world.players ?? room.who;
    const labels: NameBox[] = [];
    this.juice.begin(visualDt);
    app.drawing.fit.update(scene, dt);
    camera.aspect = innerWidth / pictureHeight();
    WIND.value = visualTime;
    PRONE.value = 0;
    s?.frame(1);
    app.sound.tension = s && !stage ? spec.tension?.(s.world, s.me) ?? 0 : 0;
    if (s) for (const e of s.take()) spec.event?.(e, s.me, app.sound, this.juice);
    const poses = this.props?.frame(stage ? undefined : s, dt) ?? s?.poses;
    const pose = s && poses?.[s.me];
    const focus = s && spec.follow?.(s.world, s.me);
    const p = pose && focus ? { ...pose, ...focus } : pose;
    const framed = s && spec.view?.(camera, s.world, dt, stage);
    if (!framed && (stage || !p)) {
      if (camera.view?.enabled) camera.clearViewOffset();
      // Before a wall it stays nearer and sees wider.
      const far = Math.max(5.15, people.length * 1.65 / camera.aspect), near = Math.max(2, this.reach?.(0, 0, Math.PI, far) ?? far);
      camera.fov = Math.min(88, 2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(23)) * far / near)));
      camera.position.set(0, 1.85, near);
      camera.lookAt(0, 0.9, 0);
      camera.updateProjectionMatrix();
    } else if (!stage && p) {
      if (!framed && spec.firstPerson) {
        camera.position.set(p.x, p.y + 1.55, p.z);
        camera.rotation.set(-app.controls.pitch, app.controls.yaw + Math.PI, 0, 'YXZ');
        camera.fov = this.follow.lens(camera.aspect, Math.hypot(p.vx, p.vz), dt, 0);
        camera.updateProjectionMatrix();
      } else if (!framed) this.follow.update(camera, { ...p, speed: Math.hypot(p.vx, p.vz) }, app.controls, dt, this.reach);
      if (spec.inside) freeCamera(camera.position, p, spec.inside);
      const grounded = this.stands(s!, s!.me, pose!);
      if (grounded !== this.grounded) app.sound.effect(grounded ? 'land' : 'jump');
      this.grounded = grounded;
      if (grounded && (this.walked += Math.hypot(p.vx, p.vz) * dt) >= 1.35) {
        this.walked %= 1.35;
        app.sound.effect('step-planks');
      }
    }
    if (p) {
      const { elements: m } = camera.matrixWorld;
      app.sound.ear = { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-m[8], -m[10]), people: poses };
    } else app.sound.ear = undefined;
    this.juice.camera(dt, camera);
    scene.aim(stage ? 0 : p!.x, stage ? 0 : p!.y, stage ? 0 : p!.z);
    for (const a of actors.splice(people.length)) a.dispose();
    for (const label of this.labels.splice(people.length)) label.remove();
    const company = actors.flatMap((a, id) => {
      a.p.id = id;
      return s && (!s.world.players[id].here || spec.visible?.(s.world, id, s.me) === false) ? [] : [a.p];
    });
    people.forEach((f, id) => {
      const key = wearing(spec.outfit ?? 'plaza', f.look);
      if (actors[id]?.key !== key) {
        actors[id]?.dispose();
        actors[id] = new Actor(this.place, key, [0, 0], 0, false, f.look + 0.3).enter(scene);
        this.feet[id] = { grounded: true, distance: 0, side: 1, squash: 0, size: actors[id].person.root.scale.x };
        const hold = this.anchors[id] ??= { head: new Group(), chest: new Group(), hand: new Group() };
        actors[id].person.anchor(hold);
      }
      const actor = actors[id], pose = poses?.[id];
      const body = stage || !pose ? walker((id - (people.length - 1) / 2) * 1.35, 0, 0)
        : { ...pose, grounded: this.stands(s!, id, pose), speed: Math.hypot(pose.vx, pose.vz) };
      if (!stage) spec.pose?.(id, people.length, body);
      const away = s && (!s.world.players[id].here || spec.visible?.(s.world, id, s.me) === false);
      actor.mood.company = company;
      actor.mood.look = talking.size ? closest(actor.p, company, talking) : undefined;
      actor.mood.start = !!actor.mood.look;
      actor.mood.act = this.winner === id ? 'win' : undefined;
      this.props?.pose(actor, id);
      actor.walk(body, visualDt, visualTime, away);
      const foot = this.feet[id] ??= { grounded: body.grounded, distance: 0, side: 1, squash: 0, size: actor.person.root.scale.x };
      if (!stage && !away) {
        if (body.grounded && !foot.grounded) {
          if (swaying()) foot.squash = 0.2;
          this.juice.burst('dust', body.x, body.y, body.z, 0.5);
        }
        if (body.grounded && (foot.distance += body.speed * dt) >= 0.8) {
          foot.distance %= 0.8;
          this.juice.foot(body.x, body.y, body.z, body.yaw, foot.side);
          foot.side *= -1;
        }
      }
      foot.grounded = body.grounded;
      if (foot.squash > 0) {
        foot.squash = Math.max(0, foot.squash - visualDt);
        const squash = foot.squash / 0.2, { size } = foot;
        actor.person.root.scale.set(size * (1 + squash * 0.1), size * (1 - squash * 0.16), size * (1 + squash * 0.1));
      }
      if (s && !stage && !away) spec.arms?.(s.world, id, seconds, actor.person);
      if (!this.labels[id]) this.root.append(this.labels[id] = el('span'));
      const label = this.labels[id], spot = nameAt(camera, body, id, 1.92);
      label.hidden = !!((!stage && spec.names === false) || spot.hidden || away || (state === 'results' && (people.length === 1 || id === this.winner)) || (!stage && id === s?.me));
      if (label.hidden) return;
      if (label.textContent !== f.name) label.textContent = f.name;
      label.classList.toggle('speaks', talking.has(id));
      label.classList.toggle('me', stage && people.length > 1 && id === (s?.me ?? room.me));
      // From here on the middle of the name.
      labels.push({ id, x: spot.x, y: spot.y + (stage && camera.aspect > 2 ? 5 : -6) - HALF, w: label.offsetWidth / 2, h: HALF, far: actor.spot.distanceTo(camera.position) });
    });
    SEEN.value.set(p?.x ?? 0, p?.z ?? 0);
    this.makeWay(dt, stage || framed ? undefined : p as Runner | undefined);
    // Before the game's own drawing, which may have its say about them.
    if (s && state === 'play') this.buttons?.show(s.world, s.me);
    this.draw?.(s?.world ?? this.lobby(room.who), visualDt, visualTime, s?.me ?? room.me, this.anchors);
    this.juice.end();
    this.shore?.update(visualTime, camera.position);
    const prompt = state === 'play' && s ? spec.prompt?.(s.world, s.me) ?? '' : '';
    if (prompt !== this.prompt.textContent) this.prompt.textContent = prompt;
    const mine = pose && !stage && !spec.firstPerson && spec.visible?.(s!.world, s!.me, s!.me) !== false ? nameAt(camera, pose, s!.me, 1.75) : undefined;
    const body = mine && !mine.hidden ? { x: mine.x, y: (mine.y + mine.feet) / 2, w: (mine.feet - mine.y) * 0.22, h: Math.max(0, mine.feet - mine.y) / 2 } : undefined;
    const names = new Map(clearNames(this.front(prompt, state, count), body, labels, this.rows, innerWidth, pictureHeight(), count ? this.counts : undefined).map((a) => [a.id, a]));
    for (const { id } of labels) {
      const at = names.get(id), label = this.labels[id];
      label.hidden = !at;
      if (at) label.style.transform = `translate(${at.x}px,${at.y}px) translate(-50%, -50%)`;
    }
    shadeUnder(camera, actors);
    app.drawing.draw(scene, camera, visualTime);
    this.glaze();
    this.juice.settle(camera);
  }

  dispose(): void {
    this.visit.abort();
    this.app.sound.tension = 0;
    this.app.sound.tune = undefined;
    this.app.sound.ear = undefined;
    this.stopped();
    if (this.thumbs) {
      this.thumbs.hidden = false;
      document.getElementById('hud')!.append(this.thumbs);
    }
    this.root.remove();
    for (const hold of this.anchors) this.scene.add(hold.head, hold.chest, hold.hand);
    for (const a of this.actors) a.dispose();
    this.app.drawing.release(this.scene);
    this.current = this.match = undefined;
    this.visible = false;
  }
}
