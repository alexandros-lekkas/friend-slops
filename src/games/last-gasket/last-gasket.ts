import { keyOf } from '../../settings';
import { game } from '../game';
import { cabin, mood } from './cabin';
import { BOW, COURSE, STERN, WIDTH, docked, nearby, report, rules, stationVerb, voyage, type World } from './rules';
import './last-gasket.css';

function prompt(w: World, me: number) {
  const p = w.players[me], { state: s } = w;
  const at = nearby(p);
  const pad = document.body.dataset.pad !== undefined;
  const touch = matchMedia('(pointer: coarse)').matches;
  const key = (deed: 'KeyE' | 'KeyF' | 'KeyG') => keyOf(deed).replace(/^Key/, '');
  const control = touch ? '' : pad ? ' · X' : ` · ${key('KeyE')}`;
  const turn = touch ? '' : pad ? 'Y Port · X Straight · B Starboard' :
    `${key('KeyF')} Port · ${key('KeyE')} Straight · ${key('KeyG')} Starboard`;
  const clue = report(w, me);
  const fallback = at === 0 && s.call !== undefined ? `Scope calls ${COURSE[s.call + 1].toUpperCase()}` : clue;
  const action = at === 0 ? turn : at < 0 ? '' : stationVerb(w, at) +
    ((at === 1 && s.squid || at === 2 && s.pumpUntil <= w.clock + 1.6 || at === 3 && !s.lamp ||
      at >= 4 && (s.leaks & (1 << (at - 4))) && !s.fixing[at - 4]) ? control : '');
  const station = at === 0 ? 'helm' : at < 0 ? 'away' : 'crew';
  if (document.body.dataset.gasket !== station) {
    document.body.dataset.gasket = station;
    const use = document.querySelector('[data-inside=last-gasket] .gate-play > .move');
    if (use) use.textContent = at === 0 ? 'Straight' : 'Use';
  }
  return [`Flood ${Math.round(s.water * 100)}% · Harbour ${voyage(w)}%`, fallback, action]
    .filter((line, i, lines) => line && lines.indexOf(line) === i).join('\n');
}

export default game({
  title: 'Last Gasket',
  players: [1, 8],
  rules,
  winner: (w) => docked(w) ? 'Made harbour!' : w.state.water >= 1 ? 'Submarine lost' : 'Missed the tide',
  mood,
  style: { letters: '#f5e1b5', plate: '#202f31' },
  color: '#dfa85e',
  scene: cabin,
  inside: (x, z, pad) => Math.abs(x) + pad > WIDTH - 0.13 || z - pad < BOW || z + pad > STERN - 0.13,
  buttons: [
    { label: 'Use', key: 'KeyE', action: { control: 'use' } },
    { label: 'Port', key: 'KeyF', action: { control: 'port' } },
    { label: 'Starboard', key: 'KeyG', action: { control: 'starboard' } },
  ],
  prompt,
  event(event, _me, sound) {
    sound.effect(event === 'pump' || event === 'burst' ? 'plop' : event === 'dark' ? 'slam' : 'knock');
  },
});
