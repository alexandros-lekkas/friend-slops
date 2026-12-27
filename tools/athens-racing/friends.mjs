// Two browsers race in one room: who comes along, who waits for whom, where each sees the other, and what is left when the host goes.
// node tools/athens-racing/friends.mjs <folder> [chrome|firefox] [quality] [leave|next]
import { mkdirSync } from 'node:fs';
import { enter, last, open, race, ready, site, start, trouble } from './visit.mjs';

const [out = '/tmp/athens-racing', kind = 'chrome', quality = 'potato', leave] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const t0 = performance.now(), say = (...what) => console.log(((performance.now() - t0) / 1000).toFixed(1) + ' s', ...what);
const [a, b, url] = await Promise.all([start(), start(kind), site()]);
const size = { viewport: { width: 960, height: 540 }, quality };
const room = (page) => page.evaluate(() => {
  const r = window.game().gate?.friends?.room;
  return r && { id: r.id, leader: r.leader, round: !!r.round, startAt: r.startAt && Math.round(r.startAt - Date.now()), done: r.done, waits: r.awaited, players: r.players.map((p) => [p.id, p.name, p.paint, p.warm ? 'warm' : '', p.time ?? (p.retired ? 'retired' : p.away ? 'away' : '')].join(' ')) };
});
const state = (page) => race(page).evaluate(() => {
  const { rooms, drive } = window.game.trial.game, me = drive?.pose();
  const others = rooms?.room ? rooms.room.players.filter((p) => p.id !== rooms.room.id).map((p) => { const at = rooms.debug.tracks.at(p.id, rooms.room.now()); return at && [p.id, +at.x.toFixed(1), +at.y.toFixed(1), Math.round(at.s)]; }) : 0;
  return { trial: document.body.dataset.trial, view: document.body.dataset.view, me: me && [+me.x.toFixed(1), +me.y.toFixed(1), Math.round(me.s)], others };
});
try {
  const host = await open(a, url, { name: 'Ada', ...size });
  const code = await host.evaluate(() => window.game().lobby.code);
  const guest = await open(b, url, { name: 'Bob', room: code, ...size });
  await host.waitForFunction(() => window.game().lobby.who.length === 2);
  say('together', code);
  const mine = await enter(host);
  say('host in', await room(host), await state(host));
  await mine.waitForFunction(() => document.body.dataset.view === 'rooms');
  await host.waitForTimeout(400);
  await host.screenshot({ path: `${out}/friends-lobby.png` });
  await mine.evaluate(() => document.getElementById('peer-action').click());
  await ready(guest);
  say('guest in', await room(guest));
  await host.screenshot({ path: `${out}/friends-waits.png` });
  await Promise.all([host, guest].map((p) => race(p).waitForFunction(() => document.body.dataset.trial === 'running')));
  say('go', await room(host));
  await host.keyboard.down('ArrowUp');
  await guest.waitForTimeout(1200);
  await guest.keyboard.down('ArrowUp');
  await host.waitForTimeout(2500);
  const [one, two] = await Promise.all([state(host), state(guest)]);
  say('host', one, 'guest', two);
  await Promise.all([host.screenshot({ path: `${out}/friends-host.png` }), guest.screenshot({ path: `${out}/friends-guest.png` })]);
  await host.keyboard.up('ArrowUp'); await guest.keyboard.up('ArrowUp');
  if (leave === 'next') {
    // Both finish, vote inside the race and stand in the casino.
    await race(host).evaluate(() => { window.game.trial.game.rooms.room.finish(301.5); });
    await race(guest).evaluate(() => { window.game.trial.game.rooms.room.finish(305.25); });
    await Promise.all([host, guest].map((p) => p.waitForFunction(() => window.game().gate.friends.room.done)));
    await race(guest).evaluate(() => { window.game.trial.menu(); window.game.trial.game.rooms.open(); document.getElementById('peer-next').click(); });
    const pick = (p) => p.locator('#next-game').getByRole('button', { name: 'Casino', exact: true }).click();
    await pick(guest);
    await host.waitForFunction(() => document.getElementById('next-game').open);
    await host.screenshot({ path: `${out}/friends-vote.png` });
    await pick(host);
    await Promise.all([host, guest].map((p) => p.waitForFunction(() => window.game().stage.plaza.inside?.game === 'broke-by-midnight' && window.game().gate?.visible && !document.querySelector('iframe'), undefined, { timeout: 60_000 })));
    say('both in the casino');
  } else if (leave) {
    await host.close();
    await guest.waitForFunction(() => window.game().gate?.friends.room.leader, undefined, { timeout: 40_000 });
    say('the guest hosts', await room(guest), await state(guest));
    await guest.screenshot({ path: `${out}/friends-alone.png` });
  } else {
    await race(host).evaluate(() => { const r = window.game.trial.game.rooms.room; r.finish(301.5); });
    await race(guest).evaluate(() => { window.game.trial.game.rooms.room.finish(305.25); });
    await host.waitForFunction(() => window.game().gate.friends.room.done);
    await race(host).evaluate(() => { window.game.trial.menu(); window.game.trial.game.rooms.open(); });
    await host.waitForTimeout(700);
    say('done', await room(guest));
    await host.screenshot({ path: `${out}/friends-results.png` });
    await race(host).evaluate(() => document.getElementById('peer-action').click());
    await guest.waitForFunction(() => { const r = window.game().gate.friends.room; return r.round && !r.done; });
    say('again', await room(guest), await state(guest));
    await host.evaluate(() => window.game().gate.friends.leave());
    await Promise.all([host, guest].map((p) => p.waitForFunction(() => !document.querySelector('iframe') && 'plaza' in document.body.dataset)));
    say('both on the plaza');
  }
  say([...new Set([...host.said, ...guest.said])].filter((s) => !/GL Driver|parallel_shader|toNonIndexed/.test(s)).join('\n'));
} catch (error) { for (const page of [last()]) await trouble(page, `${out}/friends-trouble.png`, error); } finally { await Promise.all([a.close(), b.close()]); }
