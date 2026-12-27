import { expect, it, vi } from 'vitest';
import { Hands } from '../src/plaza/hands';
import { settings } from '../src/settings';

it('uses saved look settings, distinguishes a drag from a tap and remembers a short jump', () => {
  const events = new Map<string, (e: object) => void>();
  const buttons: HTMLButtonElement[] = [];
  const before = { look: settings.look, flip: settings.flip };
  vi.stubGlobal('document', { createElement: () => ({ setPointerCapture() {} }), body: { append: (...els: HTMLButtonElement[]) => buttons.push(...els) } });
  vi.stubGlobal('innerWidth', 800);
  vi.stubGlobal('innerHeight', 600);
  vi.stubGlobal('addEventListener', (name: string, handler: (e: object) => void) => events.set(name, handler));
  try {
    Object.assign(settings, { look: 2, flip: true });
    const hands = new Hands(), point = vi.fn();
    hands.on = true;
    hands.point = point;
    const mouse = (name: string, x: number) => events.get(name)!({ isPrimary: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: x });
    mouse('pointerdown', 10);
    mouse('pointermove', 30);
    mouse('pointerup', 30);
    expect(hands.yaw).toBeCloseTo(Math.PI - 0.088);
    expect(hands.pitch).toBeCloseTo(0.05 - 0.088);
    expect(point).not.toHaveBeenCalled();
    mouse('pointerdown', 40);
    mouse('pointerup', 40);
    expect(point).toHaveBeenCalledOnce();
    const jump = buttons.find((b) => b.id === 'hop')!;
    jump.onpointerdown!({ pointerId: 2 } as PointerEvent);
    jump.onlostpointercapture!({ pointerId: 2 } as PointerEvent);
    expect(hands.read(1 / 60, 1).jump).toBe(true);
    expect(hands.read(1 / 60, 2).jump).toBe(false);
  } finally {
    Object.assign(settings, before);
    vi.unstubAllGlobals();
  }
});
