import { expect, it, vi } from 'vitest';
import { padMenu } from '../src/padmenu';

it('moves down settings one row at a time even when the switches sit far to the right', () => {
  const box = (left: number, top: number, main = false) => ({
    offsetWidth: 50,
    matches: (selector: string) => selector === '.main' && main,
    closest: (selector: string) => selector === '#settings .category' ? board : null,
    getBoundingClientRect: () => ({ left, top, width: 50, height: 40 }),
    focus() { page.activeElement = this; },
    scrollIntoView() {},
  });
  const first = box(0, 0), slider = box(300, 60, true), switcher = box(470, 120), last = box(300, 180);
  const board = { querySelectorAll: () => [first, slider, switcher, last] };
  const page = { body: { dataset: {} }, activeElement: null as unknown, getElementById: (id: string) => id === 'settings' ? board : null, querySelector: () => null };
  vi.stubGlobal('document', page);
  const down = { axes: [0, 0], buttons: { 13: { pressed: true } } } as unknown as Gamepad;
  for (const want of [slider, switcher, last]) {
    padMenu(undefined, 0);
    padMenu(down, 10);
    expect(page.activeElement).toBe(want);
  }
  vi.unstubAllGlobals();
});

it('uses the stick at home, carries focus through Play, and lets the stick walk in the plaza', () => {
  const page = {
    body: { dataset: { plaza: 'home' } }, activeElement: null as unknown,
    getElementById: (id: string) => id === 'menu' ? { querySelectorAll: () => [play, host] } : null,
    querySelector: () => null,
  };
  const button = (offsetWidth: number) => ({
    offsetWidth, matches: (selector: string) => selector === '.main',
    focus() { page.activeElement = this; },
  });
  const host = button(0);
  const play = { ...button(100), click() { this.offsetWidth = 0; host.offsetWidth = 100; } };
  vi.stubGlobal('document', page);
  const stick = { axes: [0, 1], buttons: [] } as unknown as Gamepad;
  try {
    padMenu(undefined, 0);
    padMenu(stick, 10);
    expect(page.activeElement).toBe(play);
    padMenu({ axes: [0, 0], buttons: [{ pressed: true }] } as unknown as Gamepad, 20);
    expect(page.activeElement).toBe(host);
    page.body.dataset.plaza = 'on';
    page.activeElement = null;
    padMenu(stick, 30, new Set());
    expect(page.activeElement).toBeNull();
  } finally {
    padMenu(undefined, 40);
    vi.unstubAllGlobals();
  }
});

it('A jumps on the plaza and still presses a focused button', () => {
  const button = { offsetWidth: 42, click: vi.fn(), matches: () => false, focus() {} }, body = { dataset: { plaza: 'on' } };
  const page = { body, activeElement: body as unknown, getElementById: (id: string) => id === 'menu' ? ({ querySelectorAll: () => [button] }) : null, querySelector: () => null };
  vi.stubGlobal('document', page);
  const keys = new Set<string>(), a = { axes: [0, 0], buttons: [{ pressed: true }] } as unknown as Gamepad;
  padMenu(a, 0, keys);
  expect(keys.has('PadA')).toBe(true);
  padMenu(undefined, 20, keys);
  page.activeElement = button;
  padMenu(a, 40, keys);
  expect(keys.size).toBe(0);
  expect(button.click).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});
