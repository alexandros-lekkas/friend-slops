import { PadRepeat, padPulse } from './gamepad';
import { closePadKeys, openPadKeys, padTyping } from './padkeys';
import './pad.css';
import { reducedMotion } from './settings';
/** A gamepad on the menus: the cross or the stick goes from one thing to the next, the bottom button presses it, the right one goes back. */
/** One step along a slider, for keys and gamepads. */
export function nudge(input: HTMLInputElement, way: number): void {
  const [low, high] = [Number(input.min), Number(input.max)];
  input.value = String(Math.min(high, Math.max(low, Number(input.value) + (way * (high - low)) / 20)));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const WAYS = [[0, -1, 12], [0, 1, 13], [-1, 0, 14], [1, 0, 15]] as const;
const repeat = new PadRepeat();
let pressed = new Set<number>();

/** The screen on top, and what can be pressed on it. */
function things(root?: HTMLElement): HTMLElement[] {
  const top = root ?? ['pad-keys', 'patches', 'emotes', 'guide', 'manual', 'settings', 'house', 'tidings', 'gate-menu', 'pause', 'end', 'menu'].map((id) => document.getElementById(id)).find((s) => s && !s.hidden);
  return [...(top?.querySelectorAll<HTMLElement>('button, input, a[href], summary') ?? [])].filter((b) => !(b as HTMLButtonElement).disabled && !(b as HTMLInputElement).readOnly && (b as HTMLInputElement).type !== 'hidden' && b.checkVisibility?.({ visibilityProperty: true }) !== false && b.offsetWidth > 0);
}
const middle = (b: Element) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

let looks = 0;
/** A board that opens under a gamepad shows at once where you are. Asked for now and then, as it measures the page. */
function rest(now: number, root?: HTMLElement): void {
  looks = now + 150;
  const at = ((root?.getRootNode() as ShadowRoot | undefined)?.activeElement ?? document.activeElement) as HTMLElement | null;
  if (document.body.dataset.pad === undefined || at && at !== document.body && at.offsetWidth) return;
  const all = things(root);
  (all.find((b) => b.matches('.main')) ?? all[0])?.focus({ focusVisible: true, preventScroll: true } as FocusOptions);
}

/** With every picture while nobody plays. */
export function padMenu(pad: Gamepad | undefined, now: number, walking?: Set<string>, root?: HTMLElement): void {
  const down = new Set([0, 1].filter((n) => pad?.buttons[n]?.pressed));
  // On the plaza the stick walks (src/plaza/hands.ts), unless a board is open in front of it.
  const walks = !!walking && !padCovered();
  if (!walks) walking?.delete('PadA');
  const way = pad ? WAYS.findIndex(([x, y, n]) => pad.buttons[n]?.pressed || (!walks && pad.axes[0] * x + pad.axes[1] * y > 0.6)) : -1;
  const fresh = [...down].filter((n) => !pressed.has(n));
  pressed = down;
  // A jumps until a direction on the cross gives a button focus.
  if (!down.has(0)) walking?.delete('PadA');
  if (walks && fresh.includes(0) && document.activeElement === document.body && way < 0) {
    walking?.add('PadA');
    return;
  }
  const step = repeat.read(pad, now, !walks);
  const go = step >= 0;
  if (!go && !fresh.length) return void (pad && !walks && now >= looks && rest(now, root));
  document.body.dataset.pad = '';
  const all = things(root);
  // The pages before a match have one thing to press, and it needs no looking for.
  if (!all.length && fresh.includes(0)) return document.querySelector<HTMLElement>('#card:not([hidden]) #next')?.click();
  const active = (root?.getRootNode() as ShadowRoot | undefined)?.activeElement ?? document.activeElement;
  const at = all.find((b) => b === active);
  if (fresh.includes(1) && padTyping()) return closePadKeys(true);
  if (!root && fresh.includes(1) && document.querySelector('#emotes:not([hidden]), #patches:not([hidden])')) return void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  const action = fresh.includes(1)
    ? all.find((b) => b.matches('#guide > .btn, #manual > .btn, #settings > .btn.round, #house .foot .btn.round, #tidings > .btn.round, [data-back], #resume'))
    : fresh.includes(0) ? at ?? all.find(b => b.matches('.main')) ?? all[0] : undefined;
  if (action) {
    if (action.matches?.('input:not([type=range]):not([type=checkbox]):not([type=radio])')) openPadKeys(action as HTMLInputElement);
    else action.click();
    padPulse();
    // Opening another page hides its launcher. Leave the new page ready for the next press.
    if (!root && (!action.offsetWidth || document.activeElement !== action)) {
      const next = things();
      if (!next.includes(document.activeElement as HTMLElement)) (next.find((b) => b.matches('.main')) ?? next[0])?.focus();
    }
    return;
  }
  if (fresh.includes(1)) return void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
  const [x, y] = WAYS[way] ?? [0, 0];
  // A long sheet is turned, not walked over.
  const roll = document.querySelector('#tidings:not([hidden]) .roll');
  if (roll && y) return roll.scrollBy({ top: y * 90, behavior: reducedMotion() ? 'instant' : 'smooth' });
  if (!at) return (all.find((b) => b.matches('.main')) ?? all[0])?.focus({ focusVisible: true } as FocusOptions);
  if (x && at.matches('input[type=range], .range')) {
    nudge(at as HTMLInputElement, x);
    at.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const [ax, ay] = middle(at);
  // On the settings board, follow the rows: switches sit far to the right of sliders.
  const category = y && at.closest('#settings .category');
  let [best, to] = [1e9, undefined as HTMLElement | undefined];
  for (const b of all) {
    const [bx, by] = middle(b);
    const [ahead, aside] = [(bx - ax) * x + (by - ay) * y, Math.abs((bx - ax) * y) + Math.abs((by - ay) * x)];
    const score = ahead + aside * (category && b.closest('#settings .category') === category ? 0.05 : 2.5);
    if (b === at || ahead < 6 || score >= best) continue;
    [best, to] = [score, b];
  }
  to ??= all[(all.indexOf(at) + (x + y < 0 ? -1 : 1) + all.length) % all.length];
  to?.focus({ focusVisible: true } as FocusOptions);
  to?.scrollIntoView({ block: 'nearest' });
}

/** Boards capture both sticks; walking resumes only when they close. */
export function padCovered(): boolean {
  return ['pad-keys', 'patches', 'emotes', 'guide', 'manual', 'settings', 'house', 'tidings'].some(id => {
    const e = document.getElementById(id); return !!e && !e.hidden && e.checkVisibility?.({ visibilityProperty: true }) !== false;
  });
}
