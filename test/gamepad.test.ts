import { afterEach, expect, it, vi } from 'vitest';
import { PadRepeat, padPulse, pickPad, showPad, signs, standardPad } from '../src/gamepad';

const pad = (extra: Partial<Gamepad> = {}) => ({ id: 'USB controller', connected: true, mapping: 'standard', timestamp: 1, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), ...extra }) as Gamepad;
afterEach(() => vi.unstubAllGlobals());
it('normalizes the legacy USB Xbox layout without guessing for unrelated controllers', () => {
  const raw = pad({ id: '045e Xbox USB', mapping: '', axes: [0.2, -0.3, -1, 0.4, -0.5, 1, -1, 1] });
  const p = standardPad(raw);
  expect(p.axes).toEqual([0.2, -0.3, 0.4, -0.5]);
  expect(p.buttons[6].pressed).toBe(false);
  for (const n of [7, 13, 14]) expect(p.buttons[n].pressed).toBe(true);
  for (const n of [12, 15]) expect(p.buttons[n].pressed).toBe(false);
  expect(standardPad({ ...raw, id: 'Unknown USB' }).axes).toEqual([0.2, -0.3, -1, 0.4]);
});
it('sanitizes missing and nonfinite axes, and tolerates short button arrays', () => {
  const p = standardPad(pad({ axes: [NaN, Infinity, 3], buttons: [] }));
  expect(p.axes).toEqual([0, 0, 1, 0]);
  expect(p.buttons).toHaveLength(17);
  expect(p.buttons.every(b => !b.pressed)).toBe(true);
});
it('ignores unplugged pads and prefers intentional input over stick drift', () => {
  const drift = pad({ index: 1, timestamp: 100, axes: [0.12, 0.1] });
  const live = pad({ axes: [0.8, 0] });
  expect(pickPad([null, { ...live, connected: false }, drift, live])?.index).toBe(0);
  expect(pickPad([null, { ...live, connected: false }])).toBeUndefined();
  expect(pickPad([live])?.connected).toBe(true);
});
it('repeats directions deliberately, resets on release, and leaves a walking stick alone', () => {
  const repeat = new PadRepeat(), stick = pad({ axes: [0, 1] });
  expect(repeat.read(stick, 0, false)).toBe(-1);
  expect(repeat.read(stick, 0)).toBe(13);
  expect(repeat.read(stick, 379)).toBe(-1);
  expect(repeat.read(stick, 380)).toBe(13);
  expect(repeat.read(stick, 489)).toBe(-1);
  expect(repeat.read(stick, 490)).toBe(13);
  repeat.read(undefined, 491);
  expect(repeat.read(stick, 492)).toBe(13);
});
it('updates positional signs when the connected controller changes and treats rumble as optional', async () => {
  const node = { dataset: { padSign: '0' }, textContent: '' }, setProperty = vi.fn();
  vi.stubGlobal('document', { body: { dataset: {}, style: { setProperty } }, querySelectorAll: () => [node] });
  showPad(pad({ id: 'Xbox' })); expect(node.textContent).toBe('A');
  showPad(pad({ id: 'DualSense' })); expect(node.textContent).toBe('×');
  showPad(pad()); expect(node.textContent).toBe('Bottom');
  expect(signs('057e')[1]).toBe('A');
  expect(() => padPulse()).not.toThrow();
  const playEffect = vi.fn().mockRejectedValue(new Error('Unsupported'));
  showPad(pad({ vibrationActuator: { playEffect } as unknown as GamepadHapticActuator }));
  padPulse(); await Promise.resolve(); expect(playEffect).toHaveBeenCalledOnce();
});
