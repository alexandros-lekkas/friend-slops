import { afterEach, expect, it, vi } from 'vitest';
import { PerspectiveCamera } from 'three';

vi.mock('../render/furniture', () => ({ TOP: 0.886 }));
vi.mock('../ui/dom', () => ({ el: () => ({ style: {}, setAttribute() {} }) }));
afterEach(() => vi.unstubAllGlobals());

it('bets on the current visit’s cloth even after leaving mid-bet and returning', async () => {
  const page = new EventTarget(), append = vi.fn();
  const panel = { dataset: { kind: 'craps' } };
  const shadow = {
    getElementById: (id: string) => id === 'panel' ? panel : id === 'hud' ? { append } : floor,
    replaceChildren() {}, querySelector: () => null,
  };
  let floor = new EventTarget();
  vi.stubGlobal('document', { createElement: () => ({ dataset: {}, toggleAttribute() {}, attachShadow: () => shadow, remove() {} }), body: { append() {} } });
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('HTMLInputElement', class {});
  const { openHall, closeHall, hall } = await import('../screen');
  const { leaveTables } = await import('../games/leave');
  const { boxes: craps } = await import('../games/craps/boxes');
  const { boxes: hilo } = await import('../games/hilo/boxes');
  const { board } = await import('../games/mines/touch');
  const { lever } = await import('../games/slots/lever');
  const bet = vi.fn();
  for (let i = 1; i <= 2; i++) {
    floor = Object.assign(new EventTarget(), { style: {} });
    openHall();
    hall.hidden = false;
    board.camera = new PerspectiveCamera();
    lever.go = board.go = bet;
    for (const [name, boxes] of [['craps', craps], ['hilo', hilo]] as const) {
      panel.dataset.kind = name;
      boxes.offer(['one', 'two'], bet);
      for (const code of ['ArrowRight', 'Enter']) page.dispatchEvent(Object.assign(new Event('keydown'), { code }));
    }
    expect(append).toHaveBeenCalledTimes(2 * i);
    expect(bet).toHaveBeenCalledTimes(2 * i);
    leaveTables();
    closeHall();
    expect(board.camera).toBeUndefined();
    expect(lever.go).toBeUndefined();
    expect(board.go).not.toBe(bet);
    expect(craps.open || hilo.open).toBe(false);
  }
});
