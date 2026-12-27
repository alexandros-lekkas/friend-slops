/** Browser pads share one positional layout, including older Linux USB layouts. */
export function standardPad(raw: Gamepad): Gamepad {
  const axis = (i: number, fallback = 0) => Number.isFinite(raw.axes[i]) ? Math.max(-1, Math.min(1, raw.axes[i])) : fallback;
  const axes = Array.from({ length: 4 }, (_, i) => axis(i));
  const buttons = Array.from({ length: 17 }, (_, i) => raw.buttons[i] ?? { pressed: false, touched: false, value: 0 });
  // Linux's legacy USB layout puts the triggers on axes and the cross on axes 6/7.
  if (raw.mapping !== 'standard' && raw.axes.length === 8 && raw.buttons.length >= 11 && /xbox|x-box|xinput|045e|xpad/i.test(raw.id)) {
    axes[3] = axis(4);
    const order = [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10];
    order.forEach((from, to) => { if (from >= 0) buttons[to] = raw.buttons[from] ?? buttons[to]; });
    const button = (amount: number) => { const value = Math.max(0, Math.min(1, amount)); return { pressed: value > 0.5, touched: value > 0, value }; };
    buttons[6] = button((1 + axis(2, -1)) / 2);
    buttons[7] = button((1 + axis(5, -1)) / 2);
    buttons[12] = button(-axis(7)); buttons[13] = button(axis(7));
    buttons[14] = button(-axis(6)); buttons[15] = button(axis(6));
    axes[2] = axis(3);
  }
  return { id: raw.id, index: raw.index, connected: raw.connected, timestamp: raw.timestamp, mapping: 'standard', axes, buttons, vibrationActuator: raw.vibrationActuator, hapticActuators: raw.hapticActuators } as Gamepad;
}

/** Prefer a hand doing something over a drifting stick or a timestamp that changes at rest. */
export function pickPad(pads: readonly (Gamepad | null)[]): Gamepad | undefined {
  const live = pads.filter((p): p is Gamepad => !!p?.connected).map(standardPad);
  const busy = (p: Gamepad) => Number(p.buttons.some(b => b.pressed) || p.axes.some(x => Math.abs(x) > 0.3));
  return live.sort((a, b) => busy(b) - busy(a) || b.timestamp - a.timestamp)[0];
}

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu'];
export function signs(id = ''): readonly string[] {
  if (/054c|dualsense|dualshock|playstation/i.test(id)) return ['×', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options'];
  if (/057e|nintendo|joy-con|pro controller/i.test(id)) return ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+'];
  // Most pads without a name of their own copy the Xbox lettering.
  return XBOX;
}
let current: Gamepad | undefined;
let shown = '';
export function padSign(button: number): string { return signs(current?.id)[button] ?? String(button); }
/** Somebody plays with a pad now, not with keys, a mouse or fingers. */
export const onPad = (): boolean => typeof document !== 'undefined' && document.body?.dataset?.pad !== undefined;
/** Says whether the signs have to be drawn again. */
export function showPad(pad: Gamepad): boolean {
  current = pad;
  if (!document.body) return false;
  const fresh = !onPad() || shown !== pad.id;
  document.body.dataset.pad = '';
  if (shown !== pad.id) {
    shown = pad.id;
    signs(pad.id).forEach((word, i) => document.body.style.setProperty(`--pad-${i}`, JSON.stringify(word)));
  }
  document.querySelectorAll<HTMLElement>('[data-pad-sign]').forEach(e => { const sign = padSign(Number(e.dataset.padSign)); if (e.textContent !== sign) e.textContent = sign; });
  return fresh;
}
/** Optional feedback must never stop input on browsers with no actuator or one that rejects. */
export function padPulse(): void {
  try {
    if (current?.vibrationActuator) void current.vibrationActuator.playEffect('dual-rumble', { duration: 24, strongMagnitude: 0.08, weakMagnitude: 0.16 }).catch(() => {});
    else void current?.hapticActuators?.[0]?.pulse(0.12, 24).catch(() => {});
  }
  catch { /* Not every actuator implements dual-rumble. */ }
}

/** One direction immediately, then an unhurried repeat. Used by menus and table boards. */
export class PadRepeat {
  private held = -1;
  private again = 0;
  read(pad: Gamepad | undefined, now: number, sticks = true): number {
    const ways = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    const way = pad ? ways.findIndex(([x, y], i) => pad.buttons[12 + i]?.pressed || (sticks && pad.axes[0] * x + pad.axes[1] * y > 0.6)) : -1;
    const go = way >= 0 && (way !== this.held || now >= this.again);
    if (go) this.again = now + (way === this.held ? 110 : 380);
    this.held = way;
    return go ? way + 12 : -1;
  }
}
