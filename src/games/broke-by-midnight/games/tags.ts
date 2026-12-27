/** Small signs that stay beside things on a table: whose hand, its total, what it won. Off the picture they wait at its edge. */
import { screen } from '../screen';
import { el } from '../ui/dom';
import { onPage } from './pins';

type Box = [x: number, y: number, w: number, h: number];
interface Tag { e: HTMLElement; said: string; w: number; h: number; at: [number, number, number]; used: boolean }

export class Tags {
  private list = new Map<string, Tag>();
  private width = 0;
  private height = 0;

  /** Call for every sign in every picture, the most important first. `said` tells when `make` has something new. */
  set(key: string, at: [x: number, y: number, z: number], cls: string, said: string, make: () => (Node | string)[]): void {
    let tag = this.list.get(key);
    if (!tag) {
      this.list.set(key, tag = { e: el('div'), said: '', w: 0, h: 0, at, used: true });
      screen.getElementById('hud')!.prepend(tag.e);
    }
    said = `${cls}|${said}`;
    if (tag.said !== said) {
      tag.said = said;
      tag.e.className = `sign ${cls}`;
      tag.e.replaceChildren(...make());
      [tag.w, tag.h] = [tag.e.offsetWidth, tag.e.offsetHeight];
    }
    tag.at = at;
    tag.used = true;
  }

  /** After the last `set` of a picture: puts them in place, none over another, the panel or the money. Reserve the cards and my own hand name first. */
  place(keep: Box[] = []): void {
    const panel = screen.getElementById('panel')!.getBoundingClientRect(), side = panel.left > innerWidth * 0.55;
    const right = (side ? panel.left : innerWidth) - 6, left = side && !keep.length ? 118 : 6, low = (side ? innerHeight : panel.top) - 6;
    const high = keep.length ? 7 : (screen.getElementById('bar')?.getBoundingClientRect().bottom ?? 60) + (innerWidth < 641 ? 34 : 8);
    const taken = [...screen.querySelectorAll('#bar, #corner button, #panel .close, #flash > *, #ranks li, #ask:not([hidden])')].map((e): Box => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    const resized = this.width !== innerWidth || this.height !== innerHeight;
    this.width = innerWidth;
    this.height = innerHeight;
    const priority = (t: Tag) => t.said.startsWith('me') ? 0 : t.e.classList.contains('winner') ? 1 : 2;
    for (const [key, tag] of [...this.list].sort((a, b) => priority(a[1]) - priority(b[1]))) {
      if (!tag.used) { tag.e.remove(); this.list.delete(key); continue; }
      tag.used = false;
      if (resized) [tag.w, tag.h] = [tag.e.offsetWidth, tag.e.offsetHeight];
      const at = onPage(...tag.at), { w, h } = tag;
      if (!at) continue;
      const clamp = (x: number) => Math.max(left, Math.min(right - w, x));
      const x = clamp(at[0] - w / 2);
      const wish = Math.max(high, Math.min(low - h, at[1] - h / 2));
      // Try the neighbouring rail on either side of the cards before drifting to another seat.
      const blocked = [...keep, ...taken];
      const spots = [x];
      if (keep.length && priority(tag) > 0) spots.push(clamp(x - w * 0.6), clamp(x + w * 0.6));
      let best = Infinity, px = x, py = wish;
      for (const u of spots) {
        const near = blocked.filter(([a, , c]) => u < a + c + 3 && a < u + w + 3);
        for (const v of [wish, ...near.flatMap(([, b, , d]) => [b - h - 4, b + d + 4])]) {
          const cost = (v - wish) ** 2 + (u - x) ** 2;
          if (cost < best && v >= high && v <= low - h && near.every(([, b, , d]) => v >= b + d + 3 || b >= v + h + 3)) {
            best = cost; px = u; py = v;
          }
        }
        if (!best) break;
      }
      // On a very small screen the panel already names the active player and winner.
      const hide = best === Infinity && keep.length > 0 && priority(tag) > 0;
      tag.e.style.visibility = hide ? 'hidden' : '';
      if (hide) continue;
      taken.push([px, py, w, h]);
      tag.e.style.translate = `${px}px ${py}px`;
    }
  }

  clear(): void {
    for (const { e } of this.list.values()) e.remove();
    this.list.clear();
  }
}
