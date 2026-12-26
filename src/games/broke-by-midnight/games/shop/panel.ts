import type { Panel } from '../../ui/panels';
import { button, el } from '../../ui/dom';
import { iconSvg } from '../../ui/icons';
import { money } from '../../money';
import { ITEMS, price, type Ware } from '../../sim/world';

export const panel = (): Panel => ({
  service: true,
  key: (w, p) => [w.stock, p.coffee, p.cash],
  build({ ui, w, p, body }) {
    const list = el('div', 'goods');
    for (const [k, item] of Object.entries(ITEMS) as [Ware, (typeof ITEMS)[Ware]][]) {
      const cost = price(k, w.day);
      const b = button('', 'ware', () => ui.act({ k: 'buy', item: k }));
      b.dataset.item = k;
      const art = el('i');
      const owned = k === 'coffee' && p.coffee;
      art.innerHTML = iconSvg(k);
      b.append(art, el('b', '', item.name), el('span', '', item.does), el('em', '', owned ? 'Active' : w.stock[k] ? money(cost) : 'Sold out'));
      if (owned) b.classList.add('owned');
      b.disabled = w.phase !== 'day' || p.cash < cost || !w.stock[k] || owned;
      list.append(b);
    }
    body.push(list);
  },
});
