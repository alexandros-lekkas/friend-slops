/** Bluff & Brush: one gesture each, then point at the friend who never saw the card. */
import { game } from '../game';
import { box, shape, solid, surface, tube, ball } from '../../render/kit';
import { WOOD_X, WOOD_Z } from '../../render/patterns';
import { padMenu } from '../../padmenu';
import { Brush } from './brush';
import { caught, inks, studio, tally, type Studio } from './rules';
import './paint.css';

const { rules } = studio();
const mood = {
  sun: ['#ffcd87', 3.7] as [string, number], sky: ['#d7e1dc', '#8c654a', 1.1] as [string, string, number],
  fog: ['#9f775c', .013] as [string, number], direction: [-15, 28, 30] as [number, number, number],
  exposure: 1.18, zenith: false as const, lamps: [16, 1.8, 2] as [number, number, number],
  saturation: 1.06, contrast: 1.04,
};
const timber = (x: number, y: number, z: number, at: [number,number,number], color = '#75442e', grain = WOOD_X) =>
  shape(box(x,y,z), color, grain, { at });

export default game<Studio, { turn: number; points: number[]; lift: boolean } | { vote: number }, string>({
  title: 'Bluff & Brush', players: [1,8], rules,
  color: '#d9673d', style: { letters: '#39271f', plate: '#fff0d2' }, mood,
  winner: ({ state: s }) => s.phase === 'lost' ? 'The card was lost' : caught(s) ? 'The painters caught the faker!' : 'The faker fooled the room!',
  scores: ({ players, state: s }) => players.map((_, id) => tally(s,id)),
  scene(scene) {
    // The room is a long shallow attic, with clutter at its edges and daylight crossing the floor.
    const boards = Array.from({length: 24}, (_, i) => timber(18,.14,.48, [0,-.10,i*.5-6], i%3===0?'#af7549':'#98603e'));
    const walls = [
      timber(18,6,.28,[0,2.9,-6.3],'#b78559'),
      timber(.35,6,13,[-9,2.9,0],'#7a4b32',WOOD_Z),
      timber(.35,6,13,[9,2.9,0],'#7a4b32',WOOD_Z),
      ...[-7,-4,-1,2,5,8].map(x => timber(.24,6,.3,[x,2.9,-6.08],'#69432f')),
      ...[-5.5,-2.5,.5,3.5].map(z => timber(18,.3,.4,[0,5.45,z],'#71442e')),
      // The slanted rafters frame the upper light without closing off the camera.
      ...[-5.5,-2,.5,3.5].flatMap(z => [-1,1].map(side =>
        shape(box(10,.34,.4),'#6a3c29',WOOD_X,{at:[side*4.4,6.75,z],turn:[0,0,side*.33]}))),
      // A tall sash, mullions, and a warm patch of reflected light.
      shape(box(3.25,3.9,.04),'#bed9d4',0,{at:[5.45,3.3,-6.09]}),
      timber(3.55,.2,.22,[5.45,1.45,-5.96],'#5b3729'),
      timber(3.55,.2,.22,[5.45,5.25,-5.96],'#5b3729'),
      timber(.18,3.9,.22,[5.45,3.3,-5.96],'#5b3729'),
      timber(3.55,.16,.22,[5.45,3.3,-5.96],'#5b3729'),
      shape(box(3.1,.012,5),'#dfaf6b',0,{at:[4,.012,-2],turn:[0,-.25,0]}),
      // Shelves full of frames and jars on the other side.
      ...[1.15,2.45,3.75].map(y => timber(4.8,.2,.65,[-6.2,y,-5.7],'#70452e')),
      ...Array.from({length: 13}, (_,i) => shape(tube(.13+(i%3)*.04,.14,.45+(i%4)*.12),
        inks[i%inks.length],0,{at:[-8.1+(i%5)*.85,1.5+Math.floor(i/5)*1.25,-5.5]})),
      // The easel and the canvas waiting for a collective mess.
      timber(.2,4,.25,[-1.4,2.1,-5.0],'#583827'),
      timber(.2,4,.25,[1.4,2.1,-5.0],'#583827'),
      timber(3.4,.22,.4,[0,1.0,-4.65],'#65402e'),
      shape(box(3.25,2.65,.12),'#dbc9a6',0,{at:[0,2.55,-4.7]}),
      shape(box(2.95,2.35,.025),'#f1e5c8',0,{at:[0,2.55,-4.59]}),
      // Ragged worktable, stools, paint cans and fallen paper.
      timber(13,.28,1.55,[0,.87,2.8],'#9f6039',WOOD_Z),
      ...[-5.9,5.9].map(x => timber(.3,.88,1.45,[x,.38,2.8],'#68402c')),
      ...[-6,-3.5,3.8,6.5].flatMap(x => [
        shape(tube(.5,.42,.18), '#9b5f3d',WOOD_X,{at:[x,.55,1.45]}),
        timber(.18,.55,.18,[x,.27,1.45],'#70452d'),
      ]),
      ...Array.from({length: 10},(_,i) => shape(tube(.22,.19,.29),inks[i%inks.length],0,
        {at:[i*1.07-4.75,1.17,2.77]})),
      ...Array.from({length: 11},(_,i) => shape(ball(.13), inks[(i+2)%inks.length],0,
        {at:[Math.sin(i*2.3)*6,.035,Math.cos(i*3.4)*3.4]})),
      ...[[-6.9,3.8,-5.92],[-3.2,3.5,-5.92],[7.6,2.1,-3.5]].flatMap(([x,y,z],i) => [
        timber(1.2,.1,.12,[x,y+1,z],'#68452f'), timber(1.2,.1,.12,[x,y-1,z],'#68452f'),
        shape(box(1.05,1.8,.03),i%2?'#c77f62':'#6e8b82',0,{at:[x,y,z+.09]}),
      ]),
    ];
    scene.add(solid([...boards,...walls], surface));
    scene.lights[0]?.position.set(5,4,-4);
    if (scene.lights[0]) scene.lights[0].intensity = 27;
    scene.lights[1]?.position.set(-5,3,2);
    if (scene.lights[1]) scene.lights[1].intensity = 9;
  },
  panel(root, act) {
    const board = document.createElement('div');
    board.className = 'paint-panel';
    board.innerHTML = '<div class="paint-head"><div><h2>Bluff & Brush</h2><p id="paint-card"></p></div><div id="paint-clock"></div></div><div class="paint-body"><div class="paint-paper"><div class="paint-canvas"></div><i class="paint-tip"></i></div><div class="paint-side"><div id="paint-turn"></div><div id="paint-players"></div><div id="paint-votes"></div><small>One stroke each. Guess who missed the word.</small></div></div>';
    root.append(board);
    const brush = new Brush(act);
    board.querySelector('.paint-canvas')!.append(brush.canvas);
    board.querySelector('.paint-paper')!.append(brush.tip);
    const card = board.querySelector<HTMLElement>('#paint-card')!;
    const clock = board.querySelector<HTMLElement>('#paint-clock')!;
    const turn = board.querySelector<HTMLElement>('#paint-turn')!;
    const players = board.querySelector<HTMLElement>('#paint-players')!;
    const votes = board.querySelector<HTMLElement>('#paint-votes')!;
    let voteKey = '', votePad = 0, voteDown = false, voteWay = 0;
    let active: Studio | undefined, mySeat = -1, playing = false;
    return {
      frame(world, me, on) {
        board.hidden = !on || !world;
        active = world; mySeat = me; playing = on;
        if (!on || !world) return;
        const s = world.state;
        brush.draw(world, me);
        const blind = s.fake === me;
        card.textContent = blind ? 'You missed the word. Blend in.' : s.word ? `Paint ${s.word}` : 'Find the faker';
        clock.textContent = `${Math.max(0,Math.ceil(s.until-world.clock))}s`;
        turn.textContent = s.phase === 'paint' ? s.turn === me ? 'Your stroke' : `${world.players[s.turn]?.name ?? 'Friend'} paints` :
          s.phase === 'vote' ? 'Who was bluffing?' : s.phase === 'show' ? (caught(s) ? 'Caught!' : 'Fooled!') : 'Card lost';
        players.replaceChildren(...world.players.map((p,i) => {
          const row = document.createElement('span');
          row.textContent = p.name + (s.phase === 'show' && i === s.fake ? ' · faker' : '') + (s.phase === 'vote' && s.votes[i] >= 0 ? ' ✓' : '');
          row.style.setProperty('--ink', inks[i]);
          row.className = i === s.turn && s.phase === 'paint' ? 'active' : '';
          return row;
        }));
        const key = s.phase + ':' + s.votes[me] + ':' + world.players.map(p => p.name).join('|');
        if (key !== voteKey) {
          voteKey = key; votes.replaceChildren();
          if (s.phase === 'vote' && s.votes[me] < 0) world.players.forEach((p,i) => {
            if (i === me || !p.here) return;
            const b = document.createElement('button'); b.type = 'button'; b.textContent = p.name;
            b.style.setProperty('--ink', inks[i]); b.onclick = () => act({vote:i});
            votes.append(b);
          });
          else if (s.phase === 'vote') votes.textContent = 'Vote cast';
        }
        board.dataset.phase = s.phase;
        board.dataset.painting = String(s.phase === 'paint' && s.turn === me && !s.lifted);
      },
      gamepad(pad, now, dt) {
        if (!playing || !active) return padMenu(pad, now);
        if (active.state.phase === 'paint' && active.state.turn === mySeat && !active.state.lifted) {
          brush.pad(pad, dt); return;
        }
        const buttons = [...votes.querySelectorAll('button')];
        if (!buttons.length) return;
        const way = pad && (pad.buttons[13]?.pressed || pad.axes[1] > .6 ? 1 : pad.buttons[12]?.pressed || pad.axes[1] < -.6 ? -1 : 0);
        if (way && way !== voteWay) votePad = (votePad + way + buttons.length) % buttons.length;
        voteWay = way || 0;
        buttons[votePad]?.focus({preventScroll:true});
        const down = !!pad?.buttons[0]?.pressed;
        if (down && !voteDown) buttons[votePad]?.click();
        voteDown = down;
      },
    };
  },
});
