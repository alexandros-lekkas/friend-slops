/** Slop is the menu: a press on it lays a few felt patches round it, tied on with rope. Nothing is only here, everything has its own button too. */
import type { Gate } from '../games/load';
import { around, type Box, type Spot } from './around';

export interface Choice { id: string; name: string; /** Said to whoever cannot see it. */ says: string; /** A round picture, or a sign cut from one colour. */ picture?: string; skin: string; gate?: Gate; /** It can be pressed again and again. */ stays?: boolean }
const pictures = import.meta.glob<string>(['../games/*/patch.webp', '../games/gates/*.webp'], { eager: true, query: '?url&no-inline', import: 'default' });
/** Short, for under a small picture. A game that gives none is called as its folder. */
export const nameOf = (g: Gate): string => g.name ?? g.game.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

export function choices(title: boolean, gates: readonly Gate[], play = 'Play'): Choice[] {
  if (title) return [
    { id: 'play', name: play, says: play, skin: 'yellow' },
    { id: 'code', name: 'Code', says: 'Join by code', skin: 'cream' },
    { id: 'person', name: 'Person', says: 'Next character', skin: 'blue', stays: true },
  ];
  return [
    ...gates.map((gate) => ({ id: `gate-${gate.game}`, name: nameOf(gate), says: nameOf(gate), picture: pictures[`../games/${gate.game}/patch.webp`] ?? pictures[`../games/gates/${gate.game}.webp`], skin: 'cream', gate })),
    { id: 'invite', name: 'Invite', says: 'Invite', skin: 'yellow' },
    { id: 'dance', name: 'Dance', says: 'Dance', skin: 'red' },
  ];
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, more: Partial<HTMLElementTagNameMap[K]>) => Object.assign(document.createElement(tag), more);

export class Patches {
  /** Over Slop, so that the cursor, Tab and a gamepad find it. */
  readonly star = el('button', { type: 'button', id: 'star', ariaLabel: 'Slop', ariaExpanded: 'false', hidden: true });
  readonly box = el('div', { id: 'patches', hidden: true });
  private spots: Spot[] = [];
  private ropes: HTMLElement[] = [];
  private at: Spot = { x: 0, y: 0 };
  private body = 40;
  /** The press that shut it has done its work. */
  private shutBy = -1;
  list: () => Choice[] = () => [];
  choose: (c: Choice) => void = () => undefined;
  onOpen?: () => void;

  constructor() {
    this.star.setAttribute('aria-controls', 'patches');
    (document.getElementById('menu') ?? document.body).append(this.star, this.box);
    this.star.onclick = (e) => { if (this.open) this.close(true); else this.show(e.detail === 0); };
    addEventListener('pointerdown', (e) => {
      this.shutBy = -1;
      if (!this.open || (e.target as Element | null)?.closest?.('#patches, #star')) return;
      this.close();
      this.shutBy = e.pointerId;
    }, { capture: true });
    addEventListener('keydown', (e) => {
      if (!this.open) return;
      if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); return this.close(true); }
      const way = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0;
      const all = [...this.box.querySelectorAll('button')], now = all.indexOf(document.activeElement as HTMLButtonElement);
      if (!way || (now < 0 && document.activeElement !== this.star)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      all[now < 0 ? 0 : (now + way + all.length) % all.length].focus();
    }, { capture: true });
  }
  /** The cursor or the keys are on Slop. */
  get hot(): boolean { return this.star.matches(':hover, :focus-visible'); }
  get open(): boolean { return !this.box.hidden; }
  shut(pointer: number): boolean { return this.shutBy === pointer; }

  private show(keys: boolean, page = 0): void {
    const all = this.list(), pages = Math.ceil(all.length / 3);
    const list = all.length <= 5 ? all : [
      ...all.slice(page * 3, page * 3 + 3),
      { id: 'prev', name: 'Back', says: 'Previous page', skin: 'blue' },
      { id: 'next', name: 'More', says: 'Next page', skin: 'blue' },
    ] as Choice[];
    this.ropes = [];
    this.box.replaceChildren(...list.map((c, i) => {
      const rope = el('i', { className: 'tie' }), b = el('button', { type: 'button', className: 'btn round', ariaLabel: c.says });
      b.dataset.skin = c.skin;
      b.dataset.choice = c.id;
      const art = el('span', { className: c.gate ? 'gate' : 'sign-art' });
      if (c.picture) art.style.backgroundImage = `url(${c.picture})`;
      else if (c.gate) { art.textContent = c.name[0]; art.style.background = c.gate.color; }
      if (c.id === 'prev' || c.id === 'next') art.textContent = c.id === 'prev' ? '‹' : '›';
      b.append(art, el('b', { textContent: c.name }));
      b.onclick = (e) => {
        if (c.id === 'prev' || c.id === 'next') return this.show(e.detail === 0, (page + pages + (c.id === 'prev' ? -1 : 1)) % pages);
        if (!c.stays) this.close(b === document.activeElement); this.choose(c);
      };
      const one = el('div', {});
      one.style.setProperty('--i', String(i));
      one.append(rope, b);
      this.ropes.push(rope);
      return one;
    }));
    this.box.hidden = false;
    this.star.ariaExpanded = 'true';
    this.lay();
    this.onOpen?.();
    if (keys) this.box.querySelector('button')?.focus({ preventScroll: true });
  }
  close(back = false): void {
    if (!this.open) return;
    if (back && this.box.contains(document.activeElement)) this.star.focus({ preventScroll: true });
    this.box.hidden = true;
    this.star.ariaExpanded = 'false';
  }

  private lay(): void {
    const all = [...this.box.children] as HTMLElement[];
    if (!all.length) return;
    const names = all.map((one) => one.querySelector('b')!), size = all[0].querySelector('button')!.offsetWidth, edge = 8;
    const low = names[0].offsetHeight - 7, w = Math.max(size, ...names.map((b) => b.offsetWidth)) + 8, h = size + low + 8;
    const taken = [...document.querySelectorAll<HTMLElement>('#logo, #menu button, #menu #self, #code, #hop, #note:not(:empty)')]
      .filter((e) => !this.box.contains(e) && e !== this.star && e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false)
      .map((e): Box => { const r = e.getBoundingClientRect(); return { left: r.left - 5, top: r.top - 5, right: r.right + 5, bottom: r.bottom + 5 }; });
    this.spots = around(all.length, this.at, this.body, { left: edge, top: edge, right: innerWidth - edge, bottom: innerHeight - edge }, taken, w, h, this.you);
    // The name hangs below the middle of the patch.
    // A transform here would trap each rope above the previous patch.
    all.forEach((one, i) => {
      one.style.left = `${this.spots[i].x.toFixed(1)}px`;
      one.style.top = `${(this.spots[i].y - low / 2).toFixed(1)}px`;
    });
    this.low = low / 2;
    this.tie();
  }
  private low = 0;
  private tie(): void {
    this.ropes.forEach((rope, i) => {
      const dx = this.at.x - this.spots[i].x, dy = this.at.y - this.spots[i].y + this.low, far = Math.hypot(dx, dy);
      rope.style.width = `${Math.max(0, far - this.body * 0.62).toFixed(1)}px`;
      rope.style.rotate = `${Math.atan2(dy, dx).toFixed(3)}rad`;
    });
  }

  /** With every picture. `there`: where Slop is now, in CSS pixels, or nothing while it cannot be seen or something covers it. */
  place(there?: Spot & { body: number }, you?: Box): void {
    const { star } = this;
    if (star.hidden !== !there) star.hidden = !there;
    if (!there) return this.close();
    this.you = you;
    const wide = innerWidth;
    if (this.open && wide !== this.wide) { Object.assign(this, { at: { x: there.x, y: there.y } }); this.lay(); }
    this.wide = wide;
    this.at = { x: there.x, y: there.y };
    this.body = there.body;
    const size = Math.max(52, there.body * 1.9);
    star.style.translate = `${(there.x - size / 2).toFixed(1)}px ${(there.y - size / 2).toFixed(1)}px`;
    star.style.width = star.style.height = `${size.toFixed(0)}px`;
    if (this.open) this.tie();
  }
  private wide = 0;
  /** You yourself in the picture: better not covered. */
  private you?: Box;
}
