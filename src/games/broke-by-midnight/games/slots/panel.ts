import { screen } from '../../screen';
import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { symbolPicture } from './art';
import { lever, listen } from './lever';
import { TRIPLES, SYMBOLS, PAIR, slotsPay } from './rules';

export function panel(): Panel {
  let pictures: string[] = [];
  listen(screen.getElementById('view')!);
  return {
    build({ ui, p, t, body, open, place1, line: mine }) {
      pictures = pictures.length ? pictures : SYMBOLS.map((_, i) => symbolPicture(i));
      // The line that came up stays lit until the next spin.
      const r = t.phase === 'run' ? undefined : t.last;
      const triple = r && r.every((v) => v === r[0]) ? r[0] : -1;
      const table = el('div', 'pays');
      const line = (i: number, text: string, cls = '') => {
        const d = el('div', `${cls}${i === triple ? ' hit' : ''}`), img = el('img') as HTMLImageElement;
        img.src = pictures[i];
        img.alt = SYMBOLS[i];
        d.append(img, el('span', '', text));
        table.append(d);
      };
      [5, 4, 3, 2, 1].forEach((i) => line(i, `${TRIPLES[i]}×`));
      table.append(el('div', `two${r && triple < 0 && slotsPay(r) ? ' hit' : ''}`, `Pair ${PAIR}×`));
      line(0, '×3 = KO', 'skull');
      body.push(table);
      lever.s = p.at;
      const spin = place1('Spin');
      body.push(mine(), spin);
      if (!open) return;
      // The arm does what the button does, as long as this panel is up.
      lever.go = () => spin.click();
      ui.live.push(() => { lever.ready = performance.now(); });
    },
  };
}
