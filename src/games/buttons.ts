/** The buttons of a game: a cap with the key or the pad's button and a word, or on a phone a picture round the right thumb. */
import { button, el } from '../dom';
import { onPad } from '../gamepad';
import type { Controls } from '../input';
import { did, knows } from '../known';
import { capOf, type Deed } from '../settings';
import { icon, SIGN_NAMES, type IconName } from '../ui';

type Told<W, T> = T | ((w: W, me: number) => T);
export interface GameButton<W, A> {
  /** As few letters as will do. No word: no button, for now. */
  label: Told<W, string>;
  key: string;
  action: A;
  /** A name from OWN below or from SIGNS in ui.ts, or an <svg>. Without one the word finds its own. */
  icon?: Told<W, string>;
  /** False or less than 1 dims it, and a number shows how far along it is. The rules still decide. */
  ready?(w: W, me: number): boolean | number;
}

const drawn = (inside: string) => `<svg class="ui-icon" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${inside}</g></svg>`;
const OWN: Record<string, string> = {
  roll: drawn('<circle cx="24" cy="26" r="9" fill="currentColor" stroke="none"/><path d="M7 28a17.500 17.500 0 0 1 32-11M40 6v12H28"/>'),
  build: drawn('<path d="M6 10h36v29H6zM6 24.500h36M24 10v14.500M15 24.500V39M33 24.500V39" stroke-width="4.500"/>'),
  smash: drawn('<path d="M9 8h22l5 5v9H9z" fill="currentColor"/><path d="M22 22v20" stroke-width="8"/>'),
  push: drawn('<path d="M6 24h22M19 13l11 11-11 11" stroke-width="7"/><path d="M41 7v34" stroke-width="6"/>'),
  pull: drawn('<path d="M42 24H20M29 13L18 24l11 11" stroke-width="7"/><path d="M7 7v34" stroke-width="6"/>'),
  ghost: drawn('<path fill-rule="evenodd" d="M9 42V22a15 15 0 0 1 30 0v20l-7.500-5-7.500 5-7.500-5zM18 17.500a3 4 0 1 0 .1 0zM30 17.500a3 4 0 1 0 .1 0z" fill="currentColor" stroke-width="2"/>'),
  call: drawn('<path d="M7 19v10h7l14 9V10l-14 9z" fill="currentColor" stroke-width="4"/><path d="M36 18c3 4 3 8 0 12"/>'),
  left: drawn('<path d="M41 24H9M22 10L8 24l14 14" stroke-width="8"/>'),
  right: drawn('<path d="M7 24h32M26 10l14 14-14 14" stroke-width="8"/>'),
  up: drawn('<path d="M24 41V9M10 22L24 8l14 14" stroke-width="8"/>'),
  down: drawn('<path d="M24 7v32M10 26l14 14 14-14" stroke-width="8"/>'),
};
/** Words that games have used, and the picture for each. */
const WORDS: [RegExp, string][] = [
  [/throw|toss|pebble|lob/, 'throw'], [/roll|dodge|dash|spin/, 'roll'], [/build|wall|block/, 'build'], [/smash|stomp|break/, 'smash'],
  [/push|shove|bump|rock/, 'push'], [/pull|tug|heave/, 'pull'], [/hit|punch|slap|whack/, 'fist'], [/grab|take|pick|catch|use|hold/, 'take'],
  [/drop|put/, 'drop'], [/lamp|light|snuff/, 'lantern'], [/door|slam|open/, 'door'], [/boo|scare|haunt/, 'ghost'],
  [/whistle|call|shout|honk/, 'call'], [/check|look|search|rattle/, 'search'], [/work|chop|fix|mend/, 'gear'], [/steal/, 'take'],
  [/hide/, 'hide'], [/hook|fish/, 'hook'], [/run|sprint/, 'run'], [/jump|hop/, 'jump'],
  [/port|left/, 'left'], [/starboard|right/, 'right'], [/straight|ahead|climb|up/, 'up'], [/down|duck/, 'down'],
];
/** What a word looks like, if anybody has thought of it. */
export const wordPicture = (word: string): string | undefined => WORDS.find(([like]) => word.toLowerCase().split(/[^a-z]+/).some((one) => like.exec(one)?.index === 0))?.[1];
const picture = (name: string): string => name.startsWith('<') ? name : OWN[name] ?? icon(SIGN_NAMES.includes(name as never) ? name as IconName : 'take');

/** Middles of the round buttons, left of and above the jump button's, in CSS pixels. The first is its own place, for a game where nobody jumps. */
export const SPOTS = [[0, 0], [96, 0], [66, 74], [0, 100], [72, 144], [0, 172]] as const;

export class Buttons<W, A> {
  readonly all: { b: HTMLButtonElement; spec: GameButton<W, A>; was: string; hidden: boolean; full: number }[];

  constructor(specs: GameButton<W, A>[], private game: string, private controls: Pick<Controls, 'touch' | 'tapped'>, jumps: boolean, press: (action: A) => void) {
    this.all = specs.map((spec, i) => {
      const b = button(typeof spec.label === 'string' ? spec.label : '', 'move', () => {});
      const go = () => { this.learn(b.ariaLabel ?? ''); press(spec.action); };
      // A second finger never clicks, and the first is on the stick.
      b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); go(); });
      b.onclick = (e) => { if (!e.detail) go(); };
      const [left, above] = SPOTS[Math.min(i + Number(jumps), SPOTS.length - 1)];
      for (const [name, value] of [['n', i], ['left', `${left}px`], ['above', `${above}px`]]) b.style.setProperty(`--${name}`, String(value));
      return { b, spec, was: '', hidden: false, full: 1 };
    });
  }

  private learn(word: string): void { did(`${this.game} ${word}`); }

  /** The actions whose keys went down. */
  tapped(): A[] {
    return this.all.filter(({ spec, hidden, b }) => {
      const down = !hidden && this.controls.tapped(spec.key);
      if (down) this.learn(b.ariaLabel ?? '');
      return down;
    }).map(({ spec }) => spec.action);
  }

  /** Only touches the page when something is different. */
  show(w: W, me: number): void {
    const { touch } = this.controls;
    for (const one of this.all) {
      const { b, spec } = one, now = <T>(v: Told<W, T>) => typeof v === 'function' ? (v as (w: W, me: number) => T)(w, me) : v;
      const word = now(spec.label);
      if (!word !== one.hidden) b.hidden = one.hidden = !word;
      if (!word) continue;
      const found = (spec.icon && now(spec.icon)) ?? wordPicture(word);
      const cap = touch ? '' : capOf(spec.key as Deed, icon);
      // On a phone the picture is enough once it was pressed twice, if it is one that says something.
      const quiet = touch && !!found && knows(`${this.game} ${word}`);
      const is = [word, found, cap, touch, quiet, onPad()].join('|');
      if (is !== one.was) {
        one.was = is;
        b.ariaLabel = word;
        const parts: HTMLElement[] = [];
        if (touch) parts.push(Object.assign(el('i'), { innerHTML: picture(found ?? 'take') }));
        else if (cap) {
          parts.push(Object.assign(el('kbd'), { innerHTML: cap }));
          parts[0].classList.toggle('round', onPad());
        }
        // An arrow for a word would only be there twice.
        if (!quiet && (!touch || /[a-z]{2}/i.test(word))) parts.push(el('b', '', word));
        b.replaceChildren(...parts);
      }
      const ready = spec.ready?.(w, me) ?? true, full = Math.round(Math.max(0, Math.min(1, Number(ready))) * 50) / 50;
      if (full === one.full) continue;
      one.full = full;
      b.classList.toggle('wait', full < 1);
      b.style.setProperty('--full', `${full * 100}%`);
    }
  }
}
