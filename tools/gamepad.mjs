// An evening with nothing but a gamepad, through the browser's own Gamepad API. Run against Vite, on a machine with a graphics card:
// GAME_URL=http://127.0.0.1:5310 node tools/gamepad.mjs [folder for pictures] [home|friends|together|totem|match|casino|tables-1|tables-2]
// The parts need nothing of each other: run them side by side. Without a name one follows the other.
// Every press on a button goes through navigator.getGamepads. The script itself only shortens waiting: it ends a match, and stands
// you before a table. Two browsers meet through a relay in here. Each step is taken at 1280 x 720 and 390 x 844.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const out = resolve(process.argv[2] || 'gamepad-evidence'), only = process.argv[3];
const url = process.env.GAME_URL || 'http://127.0.0.1:5310';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
const log = [], errors = [];

/** Just enough of a relay to introduce the two, as in browsers.mjs. */
const desks = new Map();
function relay(ws) {
  const desk = desks.get(ws.url()) ?? { asked: new Set() }, mine = new Map();
  desks.set(ws.url(), desk);
  const put = (to, message) => { try { to.send(JSON.stringify(message)); } catch { /* They left. */ } };
  ws.onMessage((raw) => {
    const [type, a, filter] = JSON.parse(raw);
    if (type === 'REQ' || type === 'CLOSE') { desk.asked.delete(mine.get(a)); mine.delete(a); }
    if (type === 'REQ') { const ask = { ws, id: a, filter }; mine.set(a, ask); desk.asked.add(ask); put(ws, ['EOSE', a]); }
    if (type !== 'EVENT') return;
    put(ws, ['OK', a.id, true, '']);
    const topic = a.tags.find((t) => t[0] === 'x')?.[1];
    for (const q of desk.asked) if (q.filter?.kinds?.includes(a.kind) && q.filter['#x']?.includes(topic)) put(q.ws, ['EVENT', q.id, a]);
  });
  ws.onClose(() => { for (const q of mine.values()) desk.asked.delete(q); });
}

/** One person on the sofa: a browser of their own and a pad. */
async function sit(who, stored = {}) {
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
page.on('pageerror', e => errors.push(`${who}: ${e.message}`));
await page.routeWebSocket(/^wss:/, relay);
await page.addInitScript((stored) => {
  for (const [k, v] of Object.entries(stored)) localStorage.setItem(k, v);
  window.padTest = { connected: true, id: 'Xbox standard', axes: [0, 0, 0, 0], mapping: 'standard', buttons: [], pulses: 0 };
  Object.defineProperty(navigator, 'getGamepads', { value: () => {
    const t = window.padTest;
    return t.connected ? [{ id: t.id, connected: true, index: 0, timestamp: performance.now(), mapping: t.mapping, axes: t.axes,
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: t.buttons.includes(i), touched: t.buttons.includes(i), value: +t.buttons.includes(i) })),
      vibrationActuator: { playEffect: async () => { t.pulses++; } }, hapticActuators: [] }] : [];
  } });
}, stored);
const wait = ms => page.waitForTimeout(ms);
const until = (fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout });
/** Both sizes, and that whatever has the focus can be seen to have it. */
async function seen(name) {
  await wait(250);
  for (const [size, width, height] of [['wide', 1280, 720], ['tall', 390, 844]]) {
    await page.setViewportSize({ width, height }); await wait(350);
    const lost = await page.evaluate(() => {
      const root = document.querySelector('#casino')?.checkVisibility() ? document.querySelector('#casino').shadowRoot : document;
      const e = root.activeElement;
      if (!e || e === document.body || !e.offsetWidth) return;
      const mark = e.matches('input[type=radio]') ? e.nextElementSibling : e, r = mark.getBoundingClientRect(), s = getComputedStyle(mark);
      if (r.right < 1 || r.bottom < 1 || r.left > innerWidth - 1 || r.top > innerHeight - 1) return `${e.id || e.textContent} is outside`;
      if ((s.outlineStyle === 'none' || parseFloat(s.outlineWidth) < 2 || s.outlineColor === 'rgba(0, 0, 0, 0)') && !s.filter.includes('drop-shadow')) return `${e.id || e.textContent} has no ring`;
    });
    if (lost) errors.push(`${who} ${name} ${size}: ${lost}`);
    await page.screenshot({ path: `${out}/${name}-${size}.jpg`, type: 'jpeg', quality: 80 });
  }
  await page.setViewportSize({ width: 1280, height: 720 }); await wait(150);
}
async function boot(first = true) {
  await page.goto(url + '/?test');
  await until(() => window.game && document.body.dataset.up === 'yes', null, 90000);
  await page.evaluate(() => { window.game().controls.forced = false; });
  if (first) await press(13);
}
async function make() { await choose('#host'); await choose('#make'); await until(() => window.game().stage.plaza?.walking && window.game().lobby); await wait(400); }
/** The curtain is off the picture. */
async function told() { await until(() => document.querySelector('#home2')?.checkVisibility({ opacityProperty: true, visibilityProperty: true })); await wait(900); }
async function open() { await until(() => { const w = document.querySelector('#wipe'); return !w || w.hidden || !w.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }); await wait(500); }
/** Along the paths with the left stick, through the gate. */
async function walkTo(game) {
  await page.evaluate(async (game) => {
    const { way, throughGate } = await import('/src/plaza/layout.ts'), { GATES } = await import('/src/games/load.ts');
    const gate = GATES.find((g) => g.game === game), plaza = window.game().stage.plaza;
    let steps = way(plaza.walking, gate), i = 0;
    const [gx, gz] = [Math.sin(gate.turn), -Math.cos(gate.turn)];
    steps.push({ x: steps.at(-1).x + gx * 4, z: steps.at(-1).z + gz * 4 });
    await new Promise((done, fail) => {
      const from = performance.now(), go = () => {
        const me = plaza.walking;
        if (performance.now() - from > 25000) { window.padTest.axes = [0, 0, 0, 0]; return fail(new Error('Did not reach the gate ' + JSON.stringify([me, steps, i]))); }
        if (!me || throughGate(me.x, me.z) || window.game().gate?.visible || !window.game().stage.onPlaza) { window.padTest.axes = [0, 0, 0, 0]; return done(); }
        while (i < steps.length - 1 && Math.hypot(steps[i].x - me.x, steps[i].z - me.z) < 1.2) i++;
        const dx = steps[i].x - me.x, dz = steps[i].z - me.z, d = Math.hypot(dx, dz) || 1, s = Math.sin(plaza.hands.yaw), c = Math.cos(plaza.hands.yaw);
        window.padTest.axes = [(-c * dx + s * dz) / d, -(s * dx + c * dz) / d, 0, 0];
        requestAnimationFrame(go);
      };
      go();
    });
  }, game);
}
/** Held and let go for a few drawn pictures each, so a slow machine misses no press. */
async function press(n) {
  await page.evaluate(async (n) => {
    const drawn = async (count) => { while (count--) await new Promise(requestAnimationFrame); };
    window.padTest.buttons = [n]; await drawn(3);
    window.padTest.buttons = []; await drawn(3);
  }, n);
}
async function state() {
  return page.evaluate(() => {
    const root = ['pad-keys', 'patches', 'emotes', 'guide', 'manual', 'settings', 'house', 'tidings', 'gate-menu', 'pause', 'end', 'menu'].map(id => document.getElementById(id)).find(e => e && !e.hidden);
    const all = [...(root?.querySelectorAll('button,input,a[href],summary') || [])].filter(e => !e.disabled && !e.readOnly && e.type !== 'hidden' && e.checkVisibility({ visibilityProperty: true }) && e.offsetWidth);
    all.forEach((e, i) => { e.dataset.padTest = String(i); });
    return { root: root?.id, at: all.indexOf(document.activeElement), all: all.map(e => {
      const r = e.getBoundingClientRect();
      return { text: e.textContent?.trim() || e.ariaLabel || e.id, id: e.id, x: r.x + r.width / 2, y: r.y + r.height / 2, range: e.type === 'range', category: e.closest('#settings .category')?.className || '', match: e.dataset.choice };
    }), where: window.game?.().where };
  });
}
/** Goes there as an eye would: looks where it is after each press, and then for the next step. */
async function go(selector) {
  for (let steps = 0; steps < 60; steps++) {
    const s = await state();
    const target = await page.evaluate((selector) => {
      const e = document.querySelector(selector); return e?.checkVisibility({ visibilityProperty: true }) ? Number(e.dataset.padTest ?? -1) : -1;
    }, selector);
    assert(target >= 0, `Missing visible ${selector}: ${JSON.stringify(s)}`);
    if (s.at === target) return;
    if (s.at < 0) { await press(13); continue; }
    await press(route(s, target, selector));
  }
  assert.fail(`Focus did not reach ${selector}`);
}
/** The first press on the shortest way, by the rule in padmenu.ts. */
function route(s, target, selector) {
  const queue = [[s.at, []]], seen = new Set();
  while (queue.length) {
    const [at, way] = queue.shift();
    if (at === target) return way[0];
    if (seen.has(at)) continue; seen.add(at);
    for (const [n, x, y] of [[12, 0, -1], [13, 0, 1], [14, -1, 0], [15, 1, 0]]) {
      const a = s.all[at]; if (!a || (x && a.range)) continue;
      let best = 1e9, to = -1;
      s.all.forEach((b, i) => {
        const ahead = (b.x - a.x) * x + (b.y - a.y) * y;
        const aside = Math.abs((b.x - a.x) * y) + Math.abs((b.y - a.y) * x);
        const score = ahead + aside * (y && a.category && b.category === a.category ? .05 : 2.5);
        if (i !== at && ahead >= 6 && score < best) { best = score; to = i; }
      });
      if (to < 0) to = (at + (x + y < 0 ? -1 : 1) + s.all.length) % s.all.length;
      queue.push([to, [...way, n]]);
    }
  }
  assert.fail(`Unreachable ${selector}: ${JSON.stringify(s)}`);
}
async function choose(selector) { await go(selector); await press(0); await wait(120); }
async function shadowState(layer = '#door') {
  return page.evaluate(layer => {
    const root = document.querySelector('#casino').shadowRoot;
    const all = [...root.querySelectorAll(layer + ' :is(button,summary,input)')].filter(e => !e.disabled && e.checkVisibility({visibilityProperty:true}) && e.offsetWidth);
    return { at:all.indexOf(root.activeElement), all:all.map(e => ({text:e.textContent.trim(),id:e.id})), kind:root.querySelector('#panel').dataset.kind };
  }, layer);
}
async function shadowChoose(text, layer = '#door', direction = 13) {
  let s = await shadowState(layer);
  for (let i=0; i <= s.all.length + 2; i++) {
    if (s.at >= 0 && (s.all[s.at].text === text || s.all[s.at].id === text)) { await press(0); return; }
    await press(direction); s = await shadowState(layer);
  }
  assert.fail(`Unreachable casino ${text}: ${JSON.stringify(s)}`);
}
async function casinoRecord(name, layer = '#panel') {
  log.push({ part: who, name, ...await shadowState(layer) }); await seen(name);
}
async function record(name) { log.push({ part: who, name, ...(await state()) }); await seen(name); }
return { page, context, press, go, choose, state, record, seen, wait, until, boot, make, open, told, walkTo, shadowState, shadowChoose, casinoRecord };
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const spell = async (p, word) => { for (const letter of word) await p.choose(`#pad-keys .pad-letters button:nth-child(${LETTERS.indexOf(letter) + 1})`); };

/** Sits down at every other table, walks over its buttons, plays and gets up. */
async function tables(half) {
  const p = await sit(`tables-${half + 1}`, { name: 'Cas', taught: '1' }), { page, press, shadowState, shadowChoose, casinoRecord, wait, until } = p;
  await p.boot(); await p.make(); await p.choose('#star'); await p.choose('[data-choice="gate-broke-by-midnight"]');
  await until(() => document.querySelector('#casino')?.checkVisibility()); await wait(1200);
  await shadowChoose('Start'); await until(() => window.game().gate.current);
  await page.evaluate(() => { window.game().gate.controls.forced = false; }); await wait(300);
  const places = await page.evaluate(async () => (await import('/src/games/broke-by-midnight/sim/room.ts')).PLACES.map((p,i)=>({kind:p.kind,i})).filter((p,i,a)=>a.findIndex(q=>q.kind===p.kind)===i));
  for (const { kind, i } of places.filter((_, n) => n % 2 === half)) {
    await page.evaluate(async i => {
      const c=window.game().gate, s=c.current, w=s.game.world, p=w.players[s.me];
      const {PLACES}=await import('/src/games/broke-by-midnight/sim/room.ts');
      w.phase='day'; w.day=4; w.until=w.clock+10000; w.regulars=[];
      p.at=-1; p.cash=['sink','cups'].includes(PLACES[i].kind) ? 40 : 10000; delete p.out; delete p.returned;
      if (['sink','cups'].includes(PLACES[i].kind)) p.out='alley';
      const seat=PLACES[i].seats[PLACES[i].seats.length >> 1]; p.x=seat.x; p.z=seat.z; c.controls.yaw=seat.yaw;
    },i);
    await wait(500);; await press(2); await wait(200);
    assert.equal(await page.evaluate(()=> {const s=window.game().gate.current;return s.world.players[s.me].at;}),i, `Could not sit at ${kind}`);
    await casinoRecord('table-'+kind);
    // Walk every enabled control in both directions, then perform its main action.
    const count=(await shadowState('#panel')).all.length;
    await press(0); await wait(200);
    for(let n=0;n<count+1;n++) await press(kind==='roulette'?5:13);
    if(kind==='mines') { await press(13); await press(15); await press(0); await press(3); }
    if(kind==='roulette') { await press(13); await press(15); await press(0); await press(3); }
    await casinoRecord('played-'+kind); await press(1); await wait(150);
  }
}

/** The friend types the code of the room. */
async function meet(a, b, look = false) {
    const code = await a.page.evaluate(() => window.game().lobby.code);
    await b.choose('#star'); await b.choose('[data-choice="code"]'); await b.choose('#joincode'); await spell(b, code.toUpperCase());
    await b.choose('#pad-keys .main'); if (look) await b.seen('code');
    if (await b.page.locator('#join').isVisible()) await b.press(0);
    await Promise.all([a, b].map((p) => p.until(() => window.game().lobby?.who.length === 2)));
}

const parts = {
  /** Name, person and settings. */
  async home() {
    const a = await sit('home'), { page, press, choose, go, record, until } = a;
    await a.boot(); await record('home');
    await choose('#name'); await spell(a, 'PAD'); await a.seen('letters');
    await choose('#pad-keys .pad-key-actions .main');
    assert.equal(await page.locator('#name').inputValue(), 'PAD');
    const look = () => page.evaluate(() => localStorage.getItem('friend-slops person')), before = await look();
    await choose('[data-look="1"]'); await until((was) => localStorage.getItem('friend-slops person') !== was, before, 4000);
    await choose('#gear'); await choose('[aria-controls=options-Audio]'); await go('#set-sounds'); await press(14); await press(15);
    await choose('[aria-controls=options-Comfort]'); await record('comfort');
    await choose('#options-Comfort .set:nth-child(1) input[value=on]');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'reduced');
    await choose('#options-Comfort .set:nth-child(3) input[value=on]'); await record('comfort-large');
    for (const tab of ['Camera', 'Audio', 'Display']) { await choose(`[aria-controls=options-${tab}]`); await a.seen(`large-${tab.toLowerCase()}`); }
    await press(1); await record('home-large');
    await choose('#gear'); await choose('[aria-controls=options-Comfort]');
    await choose('#options-Comfort .set:nth-child(1) input[value=off]'); await choose('#options-Comfort .set:nth-child(3) input[value=off]'); await press(1);
  },
  /** A room, walking, a friend who types its code, waving, a round together, leaving. */
  async friends() {
    const [a, b] = await Promise.all([sit('host', { name: 'Ann', taught: '1' }), sit('guest', { name: 'Bea', taught: '1' })]);
    const { page, press, choose, record, wait, until } = a;
    await Promise.all([a.boot().then(a.make), b.boot()]); await record('plaza');
    // Walking, jumping and turning.
    const at = () => page.evaluate(() => { const { x, y, z } = window.game().stage.plaza.walking; return { x, y, z, yaw: window.game().stage.plaza.hands.yaw }; });
    const stood = await at();
    await page.evaluate(() => { document.activeElement.blur(); window.padTest.axes = [0, -1, 0.7, 0]; }); await wait(700);
    await page.evaluate(() => { window.padTest.axes = [0, 0, 0, 0]; window.padTest.buttons = [0]; }); await wait(140);
    const now = await at(); await page.evaluate(() => { window.padTest.buttons = []; });
    assert(Math.hypot(now.x - stood.x, now.z - stood.z) > 0.8, 'Walks'); assert(Math.abs(now.yaw - stood.yaw) > 0.2, 'Turns'); assert(now.y > 0.05, 'Jumps');
    await meet(a, b, true);
    await b.until(() => window.game().stage.plaza?.walking); await b.record('joined');
    // Hold the left button, point, let go.
    await page.evaluate(() => { document.activeElement.blur(); window.padTest.buttons = [2]; }); await until(() => !document.querySelector('#emotes').hidden);
    await page.evaluate(() => { window.padTest.axes = [0, 0, 0, -1]; }); await wait(200); await a.seen('wheel');
    await page.evaluate(() => { window.padTest.buttons = []; window.padTest.axes = [0, 0, 0, 0]; }); await until(() => document.querySelector('#emotes').hidden);
    // Together through the gate, a round, the results and out again.
    await Promise.all([a.walkTo('hungry-totem'), b.walkTo('hungry-totem')]);
    await until(() => document.querySelector('#start')?.checkVisibility()); await a.open(); await record('camp-together');
  },
  /** A round of two, the results, back to the camp and out. */
  async together() {
    const [a, b] = await Promise.all([sit('host', { name: 'Ann', taught: '1' }), sit('guest', { name: 'Bea', taught: '1' })]);
    const { page, press, choose, record, until } = a;
    await Promise.all([a.boot().then(a.make), b.boot()]); await meet(a, b); await b.until(() => window.game().stage.plaza?.walking);
    for (const p of [a, b]) { await p.choose('#star'); await p.choose('[data-choice="gate-hungry-totem"]'); }
    await until(() => document.querySelector('#start')?.checkVisibility()); await a.open(); await b.open();
    await choose('#start');
    await Promise.all([a, b].map((p) => p.until(() => window.game().session && window.game().doing === 'match', null, 90000)));
    await Promise.all([a.open(), b.open()]); await b.record('match-guest');
    // Whoever is not ready yet holds the opening, so it is asked until it is done.
    await until(() => { const g = window.game(), s = g.session; if (g.doing === 'match' && s?.game) { s.game.world.phase = 'play'; s.callOff(); } return g.doing === 'results'; });
    await b.until(() => window.game().doing === 'results');
    await Promise.all([a.told(), b.told()]); await b.record('results-guest'); await record('results-host');
    await b.press(1); assert(await b.page.evaluate(() => !!window.game().lobby && window.game().doing === 'results'), 'B keeps a guest in the room');
    await press(1); await Promise.all([a, b].map((p) => p.until(() => document.querySelector('#outside')?.checkVisibility() && window.game().doing === 'menu')));
    await b.record('camp-again');
    await b.choose('#outside'); await b.until(() => document.querySelector('#leave')?.checkVisibility()); await b.open(); await b.choose('#leave'); await b.until(() => !window.game().lobby); await b.record('left');
    // Button pictures only while the pad is used.
    assert(await page.evaluate(() => document.body.hasAttribute('data-pad')));
    await page.mouse.click(640, 5); assert(!await page.evaluate(() => document.body.hasAttribute('data-pad')), 'The mouse hides the signs');
  },
  async totem() {
    const p = await sit('totem', { name: 'Tom', taught: '1' }), { page, press, choose, record, open, until } = p;
    await p.boot(); await p.make(); await p.walkTo('hungry-totem');
    await until(() => document.querySelector('#learn')?.checkVisibility()); await open(); await record('totem-camp');
    await choose('#learn'); await record('totem-school');
    await choose('#controls'); await record('totem-manual'); await press(1);
    await choose('#practice'); await record('totem-roles');
  },
  async match() {
    const p = await sit('match', { name: 'Tom', taught: '1' }), { page, press, choose, record, wait, until } = p;
    await p.boot(); await p.make(); await choose('#star'); await choose('[data-choice="gate-hungry-totem"]');
    await until(() => document.querySelector('#learn')?.checkVisibility()); await choose('#learn'); await choose('#practice');
  await choose('[data-role="survivor"]');
  await until(() => window.game().session && window.game().doing === 'match', null, 90000);
  await page.evaluate(() => { window.game().controls.forced = false; });
  await p.open(); await record('totem-match');
  await press(9); await wait(500); await record('totem-pause');
  await choose('#tune'); await record('pause-settings'); await press(1);
  await choose('#resume'); await wait(300);
  const yaw = await page.evaluate(() => { window.padTest.axes=[.08,-.09,.1,-.07]; return window.game().controls.yaw; });
  await wait(600);
  assert.equal(await page.evaluate(() => window.game().controls.yaw), yaw, 'Drift moved the camera');
  await page.evaluate(() => { window.padTest.axes=[0,0,0,0]; window.padTest.connected=false; }); await wait(300);
  assert(await page.locator('#pause').isVisible(), 'Unplug must pause');
  await page.evaluate(() => { window.padTest.connected=true; window.padTest.id='054c DualSense'; });
  await choose('#resume'); await press(9); await record('reconnected');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--pad-0')), '"×"');
  await choose('#resume');
  await page.evaluate(() => { const s=window.game().session; s.game.world.phase='play'; s.callOff(); });
  await until(() => window.game().doing === 'results', null, 15000);
  await p.told(); await record('totem-results'); await press(1); await wait(1500);
  await record('totem-return');
  await choose('#outside'); await wait(900); await record('totem-out');
  },
  async 'tables-1'() { await tables(0); },
  async 'tables-2'() { await tables(1); },
  async casino() {
    const p = await sit('casino', { name: 'Cas', taught: '1' }), { page, press, shadowState, shadowChoose, casinoRecord, record, wait, until } = p;
    await p.boot(); await p.make(); await p.walkTo('broke-by-midnight');
    await until(() => document.querySelector('#casino')?.checkVisibility()); await wait(1500);
  await casinoRecord('casino-lobby','#door');
  await shadowChoose('Start');
  await until(() => window.game().gate.current, null, 60000);
  await page.evaluate(() => { window.game().gate.controls.forced=false; });
  await wait(500); await press(9); await casinoRecord('casino-pause','#pause');
  await shadowChoose('Settings','#pause'); await record('casino-settings'); await press(1);
  await press(9); await wait(250);
  await page.evaluate(async()=>{
    const c=window.game().gate,s=c.current,w=s.game.world,p=w.players[s.me];
    p.at=-1;delete p.out;w.phase='night';w.until=w.clock+10000;
    w.receipt=(await import('/src/games/broke-by-midnight/sim/world.ts')).standings(w);
  }); await wait(300); await casinoRecord('casino-night','#receipt');
  await press(13); await press(0);
  await page.evaluate(async()=>{
    const s=window.game().gate.current; (await import('/src/games/broke-by-midnight/sim/final.ts')).startSpin(s.game); s.game.world.until=s.game.world.clock+10000;
  }); await wait(300); await press(12); await press(15); await press(13); await press(15); await press(0);
  assert(await page.evaluate(()=>{const s=window.game().gate.current;return !!s.world.final.bets[s.me];}), 'Final stake not sent');
  await casinoRecord('casino-final','#stake');
  await page.evaluate(async()=>{
    const w=window.game().gate.current.game.world;w.phase='over';w.receipt=(await import('/src/games/broke-by-midnight/sim/world.ts')).standings(w);
  }); await wait(300); await casinoRecord('casino-results','#receipt');
  await shadowChoose('next','#receipt'); await wait(300); await press(1); await wait(300); await record('back-to-plaza');
    assert(await page.evaluate(() => window.padTest.pulses > 0), 'No optional haptics');
  },
};
let failed;
try {
  for (const [name, run] of Object.entries(parts)) if (!only || only === name) {
    const from = performance.now(); await run(); console.log(name, 'done in', Math.round((performance.now() - from) / 1000), 's');
  }
  assert.deepEqual(errors, []);
} catch (e) {
  failed = e;
  console.log(only ?? 'all', 'FAILED', e.message.slice(0, 1500));
  for (const [i, c] of browser.contexts().entries()) for (const page of c.pages()) await page.screenshot({ path: `${out}/failed-${only ?? 'all'}-${i}.jpg`, type: 'jpeg' }).catch(() => {});
} finally {
  writeFileSync(`${out}/walk-${only ?? 'all'}.json`, JSON.stringify({ log, errors }, null, 2));
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
