import { ahead, page } from 'virtual:athens-racing';
import type { Library, Visit } from '../gate';
import type { Lobby } from '../../net/lobby';
import type { Figure } from './figure';
import { RaceRoom, type Kept } from './room';

/** What the game's page finds on its frame (race/Tools/address.js). */
interface Friends {
  room: RaceRoom;
  /** Its switches, as after the # of an address. They live through a new start of the page. */
  hash: string;
  volume: number;
  /** Set by the page: how loud it is, and silence for good. */
  loud?(value: number): void;
  quiet?(): void;
  /** How far the screen's corners and bars reach in, by side. */
  safe(): Record<string, string>;
  reload(): void;
  lost(): void;
  leave(): void;
  invite(): Promise<string>;
  /** Where to next: everybody votes. */
  next?(): void;
  /** Votes are being counted, or everybody is on the way. */
  holding(): boolean;
  /** The body of whoever drives as `id`, or my own. */
  figure(id?: string): Promise<Figure>;
  mic(): void;
  speaking(): boolean;
}

function safe(): Record<string, string> {
  const probe = document.createElement('div'), sides = ['top', 'right', 'bottom', 'left'];
  probe.style.cssText = 'position:fixed;visibility:hidden;' + sides.map((s) => `padding-${s}:env(safe-area-inset-${s})`).join(';');
  document.body.append(probe);
  const look = getComputedStyle(probe), wide = Object.fromEntries(sides.map((s) => [s, look.getPropertyValue(`padding-${s}`)]));
  probe.remove();
  return wide;
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Athens Racing is a finished game that owns a whole page: its keys, its canvas, its workers, its styles. So it gets one, in a
 * frame, made when somebody goes in and thrown away when they leave. Nothing of it stays behind. The room, the friends and the
 * voices are the plaza's. This file is all that stands between the two.
 */
class Racing implements Visit {
  readonly ownSound = true;
  private frameBox?: HTMLIFrameElement;
  private room: RaceRoom;
  private gone = new AbortController();
  private effects = 1;
  private dipped = 1;
  private tries = 0;
  private friends: Friends;

  constructor(app: Library) {
    this.room = new RaceRoom(app.room, (winner) => app.finish(winner));
    this.friends = {
      room: this.room, hash: '', volume: 1, safe,
      reload: () => { setTimeout(() => this.open()); },
      // A file did not come. The browser keeps the others, so again is quick.
      lost: () => { if (this.tries++ < 5) setTimeout(() => { if (!this.gone.signal.aborted) this.open(); }, 1500 * this.tries); },
      leave: () => { if (this.room.meeting) this.room.end(); else app.outside(); },
      next: app.nextGame && (() => app.nextGame?.open()),
      holding: () => !!app.nextGame?.holding(),
      invite: async () => await app.invite() ?? '',
      figure: async (id) => {
        const { figureOf } = await import('./figure');
        return figureOf(this.room.lookOf(id), this.gone.signal);
      },
      mic: app.mic,
      speaking: app.speaking,
    };
  }

  /** The files, while somebody walks up. The page then finds them in the browser. */
  async prepare(): Promise<void> {
    const { signal } = this.gone;
    await Promise.all(ahead.map(async (file) => {
      for (let pause = 500; !signal.aborted; pause = Math.min(8000, pause * 2)) {
        try {
          const got = await fetch(file, { signal, priority: 'low' });
          if (got.ok) return void await got.blob();
        } catch { /* A bad connection: again. */ }
        await wait(pause);
      }
    }));
  }

  get visible(): boolean { return !!this.frameBox; }
  get match(): RaceRoom | undefined { return this.room.meeting ? this.room : undefined; }
  get current(): { finished: boolean } | undefined { return this.room.meeting && this.room.players.length ? { finished: this.room.done } : undefined; }

  private open(): void {
    this.shut();
    if (this.gone.signal.aborted) return;
    const box = this.frameBox = document.createElement('iframe');
    box.title = 'Athens Racing';
    box.allow = 'fullscreen; gamepad; autoplay';
    box.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2;background:#070b11';
    (box as HTMLIFrameElement & { friends?: Friends }).friends = this.friends;
    document.body.append(box);
    // Written, not `srcdoc`: once our worker keeps the page, Firefox does not count such a frame as ours ('self') and blocks all its files.
    const inside = box.contentDocument!;
    inside.open();
    inside.write(page);
    inside.close();
    box.contentWindow?.focus();
    box.focus();
  }
  private shut(): void {
    const box = this.frameBox;
    if (!box) return;
    this.room.detach();
    this.friends.quiet?.();
    this.friends.loud = this.friends.quiet = undefined;
    // Let go of the graphics memory now, not when the browser finds the time.
    for (const canvas of box.contentDocument?.querySelectorAll('canvas') ?? []) canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    delete (box as HTMLIFrameElement & { friends?: Friends }).friends;
    box.remove();
    this.frameBox = undefined;
    window.focus();
  }

  frame(): void { if (!this.frameBox) this.open(); }
  tick(): void { this.room.tick(); }
  /** Android's Back is Escape in there. */
  back(): void {
    const inside = this.frameBox?.contentWindow as (Window & typeof globalThis) | null | undefined;
    if (inside?.document.body?.dataset.ready) inside.dispatchEvent(new inside.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    else this.friends.leave();
  }
  /** The page reads the gamepad itself. */
  gamepad(): void { /* Not twice. */ }

  receive(_room: Lobby, peer: string, message: unknown): void { this.room.receive(peer, message); }
  heard(peer: string, bytes: Uint8Array): void { this.room.motion(peer, bytes); }
  goOn(_room: Lobby, kept: Partial<Kept>, alone = false): void {
    try {
      this.room.goOn(kept, alone);
    } catch (error) {
      console.warn('The race could not go on.', error);
      this.end();
    }
  }
  end(): void { this.room.end(); }

  sound(effects: number): void { this.effects = effects; this.loud(); }
  dip(to: number): void { this.dipped = to; this.loud(); }
  private loud(): void {
    const volume = this.effects * this.dipped;
    if (volume === this.friends.volume) return;
    this.friends.volume = volume;
    this.friends.loud?.(volume);
  }

  dispose(): void {
    this.gone.abort();
    this.shut();
    void import('./figure').then(({ forget }) => forget(), () => undefined);
  }
}

export default (app: Library): Visit => new Racing(app);
