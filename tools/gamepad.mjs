// Pad-only navigation through the actual Gamepad API. Run against Vite:
// GAME_URL=http://127.0.0.1:5397 node tools/gamepad.mjs [evidence directory]
// World fixtures skip waiting for a match or walking between every casino table;
// every UI action, including text entry, is sent through navigator.getGamepads.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const out = resolve(process.argv[2] || 'gamepad-evidence');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const log = [], errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  window.padTest = { connected: true, id: 'Xbox standard', axes: [0, 0, 0, 0], mapping: 'standard', buttons: [], pulses: 0 };
  Object.defineProperty(navigator, 'getGamepads', { value: () => {
    const t = window.padTest;
    return t.connected ? [{ id: t.id, connected: true, index: 0, timestamp: performance.now(), mapping: t.mapping, axes: t.axes,
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: t.buttons.includes(i), touched: t.buttons.includes(i), value: +t.buttons.includes(i) })),
      vibrationActuator: { playEffect: async () => { t.pulses++; } }, hapticActuators: [] }] : [];
  } });
});
const wait = ms => page.waitForTimeout(ms);
async function press(n, hold = 90) {
  await page.evaluate(n => { window.padTest.buttons = [n]; }, n); await wait(hold);
  await page.evaluate(() => { window.padTest.buttons = []; }); await wait(90);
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
async function go(selector) {
  let s = await state();
  const target = await page.evaluate(selector => {
    const e = document.querySelector(selector); return e?.checkVisibility({ visibilityProperty: true }) ? Number(e.dataset.padTest ?? -1) : -1;
  }, selector);
  assert(target >= 0, `Missing visible ${selector}: ${JSON.stringify(s)}`);
  if (s.at < 0) { await press(13); s = await state(); }
  const queue = [[s.at, []]], seen = new Set(); let path;
  while (queue.length) {
    const [at, route] = queue.shift();
    if (at === target) { path = route; break; }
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
      queue.push([to, [...route, n]]);
    }
  }
  assert(path, `Unreachable ${selector}: ${JSON.stringify(s)}`);
  for (const n of path) await press(n);
  assert.equal((await state()).at, target, `Focus did not reach ${selector}`);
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
  log.push({name,...await shadowState(layer)}); console.log(name, JSON.stringify(log.at(-1)));
}
async function record(name) { log.push({ name, ...(await state()) }); console.log(name, JSON.stringify({root: log.at(-1).root, where: log.at(-1).where, controls: log.at(-1).all.map(x => x.id || x.text)})); }
try {
  await page.goto((process.env.GAME_URL || 'http://127.0.0.1:5397') + '/?test');
  await page.waitForFunction(() => window.game && document.body.dataset.up === 'yes', null, { timeout: 90000 });
  await page.evaluate(() => { window.game().controls.forced = false; });
  await press(13); await record('title');
  await choose('#name');
  assert(await page.locator('#pad-keys').isVisible());
  for (const letter of ['P', 'A', 'D']) { await choose(`#pad-keys .pad-letters button:nth-child(${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(letter) + 1})`); }
  await page.screenshot({ path: `${out}/desktop.png` });
  for (const [name, width, height] of [['phone', 390, 844], ['landscape', 844, 390]]) {
    await page.setViewportSize({ width, height }); await wait(200);
    await page.screenshot({ path: `${out}/${name}.png` });
    const box = await page.locator('#pad-keys').boundingBox();
    assert(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height, `Keyboard outside ${name}`);
  }
  await page.setViewportSize({width:1280,height:720});
  await choose('#pad-keys .pad-key-actions .main');
  assert.equal(await page.locator('#name').inputValue(), 'PAD');
  await choose('[data-look="1"]'); await record('look');
  await choose('#gear'); await record('settings');
  await choose('[aria-controls=options-Audio]'); await go('#set-sounds'); await press(14); await press(15); await press(1);
  await choose('#star'); await record('star-title');
  await choose('[data-choice="code"]'); await choose('#joincode');
  for (const letter of 'ABCDE') await choose(`#pad-keys .pad-letters button:nth-child(${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(letter) + 1})`);
  await choose('#pad-keys .main'); assert.equal(await page.locator('#joincode').inputValue(), 'ABCDE');
  await press(1); await record('after-code');
  if (await page.locator('#host').isVisible()) await choose('#host');
  // The remainder records the actual screen tree on failure for easy extension.
  await choose('#make'); await wait(2500); await record('plaza');
  await choose('#star'); await choose('[data-choice="gate-hungry-totem"]');
  await page.waitForFunction(() => document.querySelector('#learn')?.checkVisibility(), null, {timeout:60000});
  await record('totem-camp');
  await choose('#learn'); await record('totem-school');
  await choose('#controls'); await record('manual'); await press(1);
  await choose('#practice'); await record('totem-roles');
  await choose('[data-role="survivor"]');
  await page.waitForFunction(() => window.game().session && window.game().doing === 'match', null, {timeout:90000});
  await page.evaluate(() => { window.game().controls.forced = false; });
  await record('totem-match');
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
  await page.waitForFunction(() => window.game().doing === 'results', null, {timeout:15000});
  await record('totem-results'); await press(1); await wait(1500);
  await record('totem-return');
  await choose('#outside'); await wait(500);
  await choose('#star'); await choose('[data-choice="gate-broke-by-midnight"]');
  await page.waitForFunction(() => document.querySelector('#casino')?.checkVisibility(), null, {timeout:60000});
  await casinoRecord('casino-lobby','#door');
  await shadowChoose('Start');
  await page.waitForFunction(() => window.game().gate.current, null, {timeout:60000});
  await page.evaluate(() => { window.game().gate.controls.forced=false; });
  await wait(500); await press(9); await casinoRecord('casino-pause','#pause');
  await shadowChoose('Settings','#pause'); await record('casino-settings'); await press(1);
  await press(9); await wait(250);
  const places = await page.evaluate(async () => (await import('/src/games/broke-by-midnight/sim/room.ts')).PLACES.map((p,i)=>({kind:p.kind,i})).filter((p,i,a)=>a.findIndex(q=>q.kind===p.kind)===i));
  for (const {kind,i} of places) {
    await page.evaluate(async i => {
      const c=window.game().gate, s=c.current, w=s.game.world, p=w.players[s.me];
      const {PLACES}=await import('/src/games/broke-by-midnight/sim/room.ts');
      w.phase='day'; w.day=4; w.until=w.clock+10000; w.regulars=[];
      p.at=-1; p.cash=10000; delete p.out; delete p.returned;
      if (['sink','cups'].includes(PLACES[i].kind)) p.out='alley';
      const seat=PLACES[i].seats[0]; p.x=seat.x; p.z=seat.z; c.controls.yaw=seat.yaw;
    },i);
    await wait(500); console.log('seat-fixture',kind,await page.evaluate(()=>{const c=window.game().gate,s=c.current;return {paused:c.paused,active:c.controls.active,p:s.world.players[s.me],pose:s.poses[s.me],reach:c.reach()};})); await press(2); await wait(200);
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
  assert(await page.evaluate(()=>window.padTest.pulses>0),'No optional haptics');
  assert.deepEqual(errors, []);

} finally {
  writeFileSync(`${out}/walk.json`, JSON.stringify({ log, errors }, null, 2));
  await page.screenshot({ path: `${out}/last.png` }).catch(() => {});
  await browser.close();
}
