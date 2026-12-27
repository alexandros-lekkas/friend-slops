/** What lies over the picture: the count, the key to press, and the way home. No words. */
import { Vector3, type Camera } from 'three';
import { el } from '../../dom';
import { COLORS } from './models';
import { LAST, ROUND, scores, type World } from './rules';
import './sheep.css';

const SHEEP = '<svg viewBox="0 0 32 24" aria-hidden="true"><path fill="currentColor" d="M7 5Q7 0 12 3Q16-1 20 3Q25 1 26 6L31 8L30 14L26 14L25 22H22L21 17H11L10 22H7L6 16Q0 15 2 10Q0 5 7 5"/></svg>';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h9V3l10 9-10 9v-6H3z"/></svg>';

export class Hud {
  private bar = el('div', 'sheep-score');
  private time = el('b');
  private home = el('div', 'sheep-home');
  private key = el('div', 'sheep-key');
  private counts = COLORS.map(color => { const item = el('span'); item.style.setProperty('--own', color); item.innerHTML = SHEEP; item.append(el('b')); return item; });
  private was: number[] = [];
  private at = new Vector3();
  whistled = false;
  /** Until when somebody is robbing me. */
  alarm = 0;

  constructor(signal: AbortSignal) {
    this.bar.append(this.time, ...this.counts);
    this.home.innerHTML = ARROW + SHEEP;
    // The scene is made while everybody is still on the plaza.
    this.bar.hidden = this.home.hidden = this.key.hidden = true;
    document.body.append(this.bar, this.home, this.key);
    signal.addEventListener('abort', () => { for (const e of [this.bar, this.home, this.key]) e.remove(); delete document.body.dataset.sheep; }, { once: true });
  }

  update(w: World, me: number, playing: boolean, camera: Camera | undefined, body: Vector3, pen: Vector3) {
    this.bar.hidden = !playing;
    const learning = playing && !this.whistled;
    if (learning) document.body.dataset.sheep = 'whistle'; else delete document.body.dataset.sheep;
    this.home.hidden = this.key.hidden = true;
    if (!playing) return;
    const left = Math.max(0, Math.ceil(ROUND - w.clock)), points = scores(w), best = Math.max(...points);
    if (this.time.textContent !== String(left)) this.time.textContent = String(left);
    this.time.classList.toggle('last', left <= LAST);
    this.counts.forEach((item, i) => {
      item.hidden = i >= w.players.length;
      if (item.hidden) return;
      const n = points[i], b = item.lastElementChild!;
      item.classList.toggle('me', i === me); item.classList.toggle('first', best > 0 && n === best);
      if (this.was[i] === n) return;
      if (this.was[i] !== undefined) item.animate(n > this.was[i] ? [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }] : [{ rotate: '0deg' }, { rotate: '-11deg' }, { rotate: '11deg' }, { rotate: '0deg' }], 320);
      this.was[i] = n; b.textContent = String(n);
      item.title = `${w.players[i].name}: ${n}`;
    });
    if (!camera) return;
    if (learning) {
      this.at.copy(body); this.at.y += 2.25; this.at.project(camera);
      this.key.hidden = false;
      this.key.style.transform = `translate(${(this.at.x + 1) / 2 * innerWidth}px,${(1 - this.at.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
    }
    // My pen, when it is out of sight.
    this.at.copy(pen).project(camera);
    if (Math.abs(this.at.x) < .92 && Math.abs(this.at.y) < .86) return;
    const x = this.at.x * innerWidth, y = -this.at.y * innerHeight, k = Math.min((innerWidth / 2 - 52) / Math.abs(x), (innerHeight / 2 - 100) / Math.abs(y)) ;
    this.home.hidden = false;
    this.home.style.setProperty('--own', COLORS[me]);
    this.home.classList.toggle('alarm', w.clock < this.alarm);
    this.home.style.transform = `translate(${innerWidth / 2 + x * k}px,${innerHeight / 2 + y * k}px) translate(-50%,-50%)`;
    (this.home.firstElementChild as SVGElement).style.rotate = Math.atan2(y, x) + 'rad';
  }
}
