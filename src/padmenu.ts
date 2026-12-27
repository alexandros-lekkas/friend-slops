/** A gamepad on the menus: the cross or the stick goes from one thing to the next, the bottom button presses it, the right one goes back. */
/** One step along a slider, for keys and gamepads. */
export function nudge(input: HTMLInputElement, way: number): void {
  const [low, high] = [Number(input.min), Number(input.max)];
  input.value = String(Math.min(high, Math.max(low, Number(input.value) + (way * (high - low)) / 20)));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const WAYS = [[0, -1, 12], [0, 1, 13], [-1, 0, 14], [1, 0, 15]] as const;
let held = -1;
let again = 0;
let pressed = new Set<number>();

/** The screen on top, and what can be pressed on it. */
function things(root?: HTMLElement): HTMLElement[] {
  const top = root ?? ['emotes', 'guide', 'manual', 'settings', 'house', 'tidings', 'gate-menu', 'pause', 'end', 'menu'].map((id) => document.getElementById(id)).find((s) => s && !s.hidden);
  return [...(top?.querySelectorAll<HTMLElement>('button, input') ?? [])].filter((b) => !(b as HTMLButtonElement).disabled && b.checkVisibility?.({ visibilityProperty: true }) !== false && b.offsetWidth > 0);
}
const middle = (b: Element) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

/** With every picture while nobody plays. */
export function padMenu(pad: Gamepad | undefined, now: number, walking?: Set<string>, root?: HTMLElement): void {
  const down = new Set([0, 1].filter((n) => pad?.buttons[n]?.pressed));
  // On the plaza the stick walks (src/plaza/hands.ts), unless a board is open in front of it.
  const walks = !!walking;
  const way = pad ? WAYS.findIndex(([x, y, n]) => pad.buttons[n]?.pressed || (!walks && pad.axes[0] * x + pad.axes[1] * y > 0.6)) : -1;
  const fresh = [...down].filter((n) => !pressed.has(n));
  pressed = down;
  // A jumps until a direction on the cross gives a button focus.
  if (!down.has(0)) walking?.delete('PadA');
  if (walking && fresh.includes(0) && document.activeElement === document.body && way < 0) {
    walking.add('PadA');
    return;
  }
  if (way !== held) again = now + 380;
  const go = way >= 0 && (way !== held || now > again);
  if (go && way === held) again = now + 110;
  held = way;
  if (!go && !fresh.length) return;
  if (document.body.dataset.plaza || document.getElementById('gate-menu')) document.body.dataset.pad = '';
  const all = things(root);
  // The pages before a match have one thing to press, and it needs no looking for.
  if (!all.length && fresh.includes(0)) return document.querySelector<HTMLElement>('#card:not([hidden]) #next')?.click();
  const active = (root?.getRootNode() as ShadowRoot | undefined)?.activeElement ?? document.activeElement;
  const at = all.find((b) => b === active);
  if (!root && fresh.includes(1) && document.querySelector('#emotes:not([hidden]), #patches:not([hidden])')) {
    return void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  }
  const action = fresh.includes(1)
    ? all.find((b) => b.matches('#guide > .btn, #manual > .btn, #settings > .btn.round, #house .foot .btn.round, #tidings > .btn.round, [data-back], #resume'))
    : fresh.includes(0) ? at : undefined;
  if (action) {
    action.click();
    // Opening another page hides its launcher. Leave the new page ready for the next press.
    if (!root && document.body.dataset.plaza && (!action.offsetWidth || document.activeElement !== action)) {
      const next = things();
      if (!next.includes(document.activeElement as HTMLElement)) (next.find((b) => b.matches('.main')) ?? next[0])?.focus();
    }
    return;
  }
  if (fresh.includes(1)) return;
  const [x, y] = WAYS[way] ?? [0, 0];
  // A long sheet is turned, not walked over.
  const roll = document.querySelector('#tidings:not([hidden]) .roll');
  if (roll && y) return roll.scrollBy({ top: y * 90, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  if (!at) return (all.find((b) => b.matches('.main')) ?? all[0])?.focus({ focusVisible: true } as FocusOptions);
  if (x && at.matches('.range')) return nudge(at as HTMLInputElement, x);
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
  to?.focus({ focusVisible: true } as FocusOptions);
  to?.scrollIntoView({ block: 'nearest' });
}
