/** Keyboard and mouse, fingers, or a gamepad. */
import { idleInput, type Input } from './sim/game';
import { clamp } from './sim/island';
import { choose, meant, settings, signsChanged, usable } from './settings';
import { Steering } from './steering';
import { Touch } from './touch';
import { pickPad, showPad } from './gamepad';

/** Q let go sooner than this, in ms, was a tap. */
const TAP = 250;
/** Gamepad buttons, by the key they stand for. Numbers are the standard layout: 0 is the bottom button, 7 the right trigger. */
const PAD: [button: number, key: string][] = [
  [0, 'Space'], [1, 'KeyG'], [2, 'KeyE'], [3, 'KeyF'], [4, 'KeyQ'], [6, 'Grab'], [5, 'Click'], [7, 'Click'],
  [10, 'ShiftLeft'], [11, 'KeyV'], [12, 'KeyL'], [13, 'KeyB'], [15, 'KeyR'], [8, 'Tab'], [9, 'Escape'],
];

export class Controls extends Steering {
  /** From behind, your body aims a little beside the camera, so that the dot is true: render/camera.ts. */
  lead = { yaw: 0, pitch: 0 };
  /** Through your own eyes. V switches. */
  get first(): boolean { return settings.first; }
  set first(on: boolean) { choose('first', on); this.tilt(0); }
  /** How far the view turns for a move of the mouse, the stick or a finger. 1 is normal. */
  get sense(): number { return (this.touch ? settings.finger : settings.look) * this.slow; }
  /** Less than 1 while you aim (render/camera.ts). */
  slow = 1;
  /** The musket is in your hands: holding on aims it, and letting go throws nothing. */
  armed = false;
  /** A short tap on Q keeps it at the cheek, for laptops that ignore the trackpad while a key is down. */
  private sighted = false;
  /** When Q went down to aim, or -1: the tap that lowers it does not raise it again. */
  private raisedAt = -1;
  /** Between two matches nobody holds a musket: Q must not raise the last one behind the loading picture. */
  lay(): void {
    this.armed = this.sighted = false;
    this.raisedAt = -1;
    this.slow = 1;
  }
  private lastMove = 0;
  private lastTime = 0;
  private taps = new Set<string>();
  /** What the mouse holds down. */
  private clicked = new Set<string>();
  /** Lets automated tests play without a real mouse lock. */
  forced = false;
  /** Phones and tablets have no mouse to lock, so they get a stick and buttons. */
  readonly touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  private touching = false;
  /** Playing with a gamepad only, so the mouse is free. */
  private padded = false;
  /** The browser will not lock the mouse, so it plays without: moving turns, and at the side of the window the view goes on turning. */
  private loose = false;
  /** It was refused for good before, so there is no need to wait and see again. */
  private denied = false;
  private asking = 0;
  /** Where the free mouse is, from -1 at the left side of the window to 1 at the right. */
  private side = 0;
  /** A match is on, paused or not. */
  private playing = false;
  /** Somebody wants to walk, whether they get anywhere or not. */
  pushes = false;
  /** The stick, the look finger and the buttons of a phone. */
  readonly fingers?: Touch;
  /** The emote wheel (emotes.ts) takes the mouse while it is open, and leaves the number it chose here. */
  wheel?: { readonly open: boolean; steer(dx: number, dy: number): void; aim(x: number, y: number): void };
  emote = 0;
  /** Something is in the pocket: R uses it. With an empty one it hits, as ever. */
  pocketed = false;

  constructor(private canvas: HTMLCanvasElement, private onLock: (locked: boolean) => void) {
    super();
    addEventListener('keydown', (e) => {
      // In a text box the keys are letters. With ?test the game has them all the time, also in the menus.
      if (!this.active || e.metaKey || (e.target as Element | null)?.matches?.('input:not([type=range]), textarea')) return;
      // Many crouch with Control out of habit. That must not swallow the other keys.
      if (e.ctrlKey || (usable(e.code) && !e.altKey)) e.preventDefault();
      if (e.code === 'Escape' && (this.padded || this.loose)) return this.pause();
      const key = meant(e);
      if (e.repeat) return void this.down.add(key);
      this.press(key);
      if (key === 'KeyQ') {
        this.raisedAt = this.armed && !this.sighted ? e.timeStamp : -1;
        this.sighted = false;
      }
    });
    addEventListener('keyup', (e) => {
      const key = meant(e);
      this.lift(key);
      if (key === 'KeyQ') {
        this.sighted = this.active && this.armed && this.raisedAt >= 0 && e.timeStamp - this.raisedAt < TAP;
        this.raisedAt = -1;
      }
      // A Mac never says which keys came up while Command was down.
      if (e.code.startsWith('Meta')) this.down.clear();
    });
    addEventListener('blur', () => {
      // As when a lock is lost.
      if (this.loose) this.pause();
      this.down.clear();
      this.pad(undefined, 0, 0);
    });
    addEventListener('mousedown', (e) => {
      if (!this.active || this.touch) return;
      // Back to the mouse.
      if (this.padded) return void this.lock(false);
      // It may have been refused only because nobody had clicked yet.
      if (this.loose) void this.ask();
      // The buttons at the side would go back a page, the wheel would scroll.
      if (e.button) e.preventDefault();
      const key = meant(e);
      this.clicked.add(key);
      this.press(key);
    });
    addEventListener('mouseup', (e) => {
      if (e.button > 2 && this.playing) e.preventDefault();
      const key = meant(e);
      this.lift(key);
      this.clicked.delete(key);
      // A trackpad has one button, and Control or a second finger decide which one it is. Once it is up, nothing of it stays down.
      if (e.buttons) return;
      for (const key of this.clicked) this.lift(key);
      this.clicked.clear();
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    // Two fingers on a trackpad would scroll, zoom or go back a page.
    for (const name of ['wheel', 'gesturestart', 'gesturechange']) addEventListener(name, (e) => { if (this.active) e.preventDefault(); }, { passive: false });
    addEventListener('mousemove', (e) => {
      if (!this.active || this.touch || this.padded) return;
      if (this.loose) this.side = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1);
      // Chrome now and then reports one huge jump that the hand never made.
      const size = Math.hypot(e.movementX, e.movementY);
      // After a hitch, one report holds several pictures' worth of movement.
      const waited = clamp((e.timeStamp - this.lastTime) / 16, 1, 4);
      const jumped = size > 350 * waited && size > this.lastMove * 8;
      this.lastMove = size;
      this.lastTime = e.timeStamp;
      if (jumped) return;
      if (this.wheel?.open) return this.wheel.steer(e.movementX, e.movementY);
      this.mouse(e.movementX, e.movementY);
    });
    addEventListener('gamepadconnected', () => {
      cancelAnimationFrame(this.padLoop);
      this.padLoop = requestAnimationFrame((now) => this.readPad(now, now));
    });
    this.padLoop = requestAnimationFrame((now) => this.readPad(now, now));
    document.addEventListener('mouseleave', () => (this.side = 0));
    document.addEventListener('pointerlockchange', () => {
      // The mouse was free in the middle of playing and is caught now: the click that did it counts, and what is held stays held.
      const goesOn = this.loose && !!document.pointerLockElement;
      this.padded = false;
      if (document.pointerLockElement) this.denied = false;
      this.setLoose(false);
      if (!goesOn) this.clear();
      this.onLock(this.active);
    });
    if (this.touch) this.fingers = new Touch(canvas, this);
  }

  private holding = false;
  private jumped = false;
  private twice = false;
  /** Keys, mouse, thumbs and pad all go through here. */
  press(key: string): void {
    // Remote keyboards can send another keydown without marking it as a repeat.
    if (key === 'KeyF' && this.down.has(key)) return;
    this.down.add(key);
    this.taps.add(key);
    if (key === 'KeyV') this.first = !this.first;
    // The game must see a gap between quick taps or the second cannot start a dive.
    if (key === 'Space' && this.jumped) this.twice = true;
  }
  lift(key: string): void { this.down.delete(key); }
  private clear(): void {
    this.down.clear();
    this.taps.clear();
    this.twice = this.jumped = false;
  }

  get active(): boolean {
    return this.forced || this.touching || this.padded || this.loose || document.pointerLockElement === this.canvas;
  }

  async lock(gamepad = document.body?.dataset.pad !== undefined): Promise<void> {
    this.playing = true;
    if (gamepad && !this.touch) {
      this.padded = true;
      this.onLock(true);
      return;
    }
    if (this.touch) {
      this.touching = true;
      this.fingers?.start();
      this.onLock(true);
      return;
    }
    const nth = ++this.asking;
    const settled = () => nth !== this.asking || !this.playing || this.forced || this.padded || document.pointerLockElement === this.canvas;
    // A friend pressed Start. Nobody clicked here just now, and without that browsers keep the mouse free: play at once, the first click catches it.
    const unasked = navigator.userActivation?.isActive === false && document.hasFocus();
    if (this.denied || unasked) this.setLoose(true);
    if (unasked) this.onLock(true);
    await this.ask();
    // Chrome refuses for about a second after Escape. Others say nothing at all, or lock a moment later.
    for (const wait of this.denied || unasked ? [] : [300, 1200, 300]) {
      if (settled()) break;
      this.onLock(this.active);
      await new Promise((done) => setTimeout(done, wait));
      if (!settled() && wait !== 300) await this.ask();
    }
    // Nobody may be stuck on the pause screen. In a window behind others the pause stays.
    if (!settled() && document.hasFocus()) this.setLoose(this.denied = true);
    if (nth === this.asking) this.onLock(this.active);
  }

  private async ask(): Promise<void> {
    try {
      // Straight from the mouse, without the system's acceleration, where the browser can.
      await this.canvas.requestPointerLock({ unadjustedMovement: true });
    } catch (e) {
      if ((e as DOMException)?.name === 'NotSupportedError') await Promise.resolve(this.canvas.requestPointerLock()).catch(() => undefined);
    }
  }

  private setLoose(on: boolean): void {
    if (this.loose === on) return;
    this.loose = on;
    this.side = 0;
    this.canvas.style.cursor = on ? 'none' : '';
    let before = 0;
    const turn = (now: number) => {
      if (!this.loose) return;
      const far = clamp((Math.abs(this.side) - 0.75) / 0.25, 0, 1);
      if (before && !this.wheel?.open) this.yaw -= Math.sign(this.side) * far * 2.6 * this.sense * Math.min(0.05, (now - before) / 1000);
      before = now;
      requestAnimationFrame(turn);
    };
    if (on) requestAnimationFrame(turn);
  }

  unlock(): void {
    this.playing = false;
    this.pause();
  }

  private pause(): void {
    this.asking++;
    if (this.touching || this.padded || this.loose) {
      this.touching = this.padded = false;
      this.setLoose(false);
      this.clear();
      this.fingers?.stop();
      this.onLock(false);
    }
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** A button press from any device, including a tap between ticks. Consumed by read(). */
  tapped(code: string): boolean { return this.active && this.taps.has(code); }
  held(code: string): boolean { return this.active && this.down.has(code); }

  /** What a gamepad does while nobody plays: padmenu.ts. */
  onMenu?: (pad: Gamepad | undefined, now: number, dt: number) => void;

  /** A hosted game can own pause while keeping the same movement controller. */
  onPause?: () => boolean;
  private padLoop = 0;
  private padHere = false;
  private padDown = new Set<number>();
  /** Gamepads have to be asked, once for every picture so that looking round is smooth. Their buttons press the same keys as everything else. */
  private readPad(now: number, before: number): void {
    const pad = pickPad(navigator.getGamepads());
    if (pad && (pad.buttons.some(b => b.pressed) || pad.axes.some(x => Math.abs(x) > 0.3)) && showPad(pad)) signsChanged();
    // Two buttons can hold Click. Only release it when both come up.
    const pressed = new Set(PAD.map(([n]) => n).filter(n => pad?.buttons[n]?.pressed));
    for (const [n, key] of PAD) {
      if (pressed.has(n) === this.padDown.has(n)) continue;
      if (!pressed.has(n)) {
        if (!PAD.some(([o, same]) => same === key && pressed.has(o))) this.lift(key);
      } else if (key === 'Escape') this.padPause();
      else if (this.active) this.press(key);
    }
    this.padDown = pressed;
    // The pages before a match are pressed like a menu, though the mouse is already caught.
    const dt = (now - before) / 1000;
    if (!this.active || !document.getElementById('card')?.hidden) this.onMenu?.(pad ?? undefined, now, dt);
    this.pad(this.active ? pad ?? undefined : undefined, now, dt, !this.wheel?.open);
    this.padLoop = requestAnimationFrame((next) => this.readPad(next, now));
    if (!pad) {
      // Unplugged in the middle of a match. Without one from the start the mouse is only left free, for games that need its arrow.
      if (this.padded && this.padHere) this.padPause();
      this.padHere = false;
      return;
    }
    this.padHere = true;
    if (this.active && this.wheel?.open && Math.hypot(pad.axes[2], pad.axes[3]) > 0.5) this.wheel.aim(pad.axes[2] * 74, pad.axes[3] * 74);
  }

  /** Start stops the match, and starts it again without a mouse. */
  private padPause(): void {
    if (this.onPause?.()) return;
    if (this.active) return this.pause();
    if (!this.playing) return;
    // Start must not put the player back in the match underneath a board.
    if (['settings', 'manual'].some((id) => document.getElementById(id)?.hidden === false)) return;
    this.padded = true;
    this.onLock(true);
  }

  read(): Input {
    const on = (...codes: string[]) => codes.some((c) => this.down.has(c));
    const tapped = (code: string) => this.taps.has(code);
    const input = idleInput(this.yaw + (this.first ? 0 : this.lead.yaw));
    // Paused too: a musket that is lit still goes off where it was aimed.
    input.pitch = this.pitch + (this.first ? 0 : this.lead.pitch);
    this.pushes = false;
    if (this.active) {
      Object.assign(input, this.direction(this.fingers?.stick));
      this.pushes = !!(input.mx || input.mz);
      // A tap can start and end between two reads.
      input.jump = !this.twice && (input.jump || tapped('Space'));
      input.use = on('KeyE');
      input.tapUse = tapped('KeyE');
      input.feed = tapped('KeyF');
      input.drop = tapped('KeyG');
      input.lantern = tapped('KeyL');
      input.act = (tapped('Click') || (tapped('KeyR') && !this.pocketed)) && !this.wheel?.open;
      input.gadget = this.pocketed && !this.wheel?.open && (on('KeyR') || tapped('KeyR'));
      for (let n = 1; n < 10; n++) if (tapped(`Digit${n}`)) input.emote = n;
      input.emote ||= this.emote;
      input.grab = on('Grab', 'KeyQ') || (this.sighted && this.armed);
      input.first = this.first;
    }
    // The shot itself is still an aimed one. The other button takes over: let go, it lowers the gun as ever.
    if (!this.active || !this.armed || input.act || on('Grab')) this.sighted = false;
    this.emote = 0;
    // Pausing puts down what you hold, instead of throwing it.
    if (!this.active && this.holding && !this.armed) input.drop = true;
    this.holding = input.grab;
    this.taps.clear();
    if (this.twice) this.taps.add('Space');
    this.twice = false;
    this.jumped = input.jump;
    return input;
  }
}
