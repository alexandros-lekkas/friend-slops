// Real casino panels with a deterministic world, without a 3D renderer.
import style from '../src/games/broke-by-midnight/entrance.css?inline';
import play from '../src/games/broke-by-midnight/ui/play.html?raw';
import { hall, openHall, screen } from '../src/games/broke-by-midnight/screen';
import { Panels } from '../src/games/broke-by-midnight/ui/panels';
import { Results } from '../src/games/broke-by-midnight/ui/results';
import { Game } from '../src/games/broke-by-midnight/sim/game';
import { PLACES } from '../src/games/broke-by-midnight/sim/room';
import { standings } from '../src/games/broke-by-midnight/sim/world';

screen.innerHTML = `<style>${style}</style><div id="view"></div>${play}`;
openHall(); hall.hidden = false; hall.classList.add('seated');
const game = new Game();
for (let i = 0; i < 8; i++) game.join(i ? `Long Friend ${i}` : 'Long playername', i);
const w = game.world;
const panels = new Panels(() => {}, () => undefined);
const results = new Results(() => {});
const kinds = [...new Set(PLACES.map(p => p.kind))];
window.panelLab = {
  kinds,
  show(kind, touch, state = 'open') {
    hall.classList.toggle('touch', touch);
    screen.getElementById('hud').hidden = false;
    screen.getElementById('receipt').hidden = true;
    w.phase = 'day';
    const at = PLACES.findIndex(p => p.kind === kind);
    w.players[0].at = at;
    const t = w.tables[at];
    t.phase = state === 'poker' ? 'run' : 'open';
    if (state === 'poker') t.poker = { in: [0, 1], hands: [{ p: 0, seat: 0, cards: [0, 1], bet: 0, was: 0, all: 0, at: 0 }, { p: 1, seat: 1, cards: [2, 3], bet: 25, was: 0, all: 25, at: 0 }], board: [], round: 1, deadline: 20, minimum: 25, since: 0, turn: 0, price: 25, raises: 0 };
    panels.frame(w, 0);
  },
  results(touch, phase) {
    hall.classList.toggle('touch', touch);
    screen.getElementById('hud').hidden = true;
    w.phase = phase;
    results.frame(w, 0, true, standings(w));
  },
};
