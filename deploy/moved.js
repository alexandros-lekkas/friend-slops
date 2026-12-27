// What the addresses from before Friend Slops answer (moved.jsonc): everybody goes to the plaza, from athensracing.com straight into the race. A room's code stands after the #,
// which browsers carry over themselves. The redirect is a temporary one, so no browser remembers it if an address is needed again.
import { DurableObject } from 'cloudflare:workers';
const HOME = 'https://friend-slops.aflekkas.com/';
// The offline copy of the old game goes, so it cannot come back without a connection. What a player saved stays in the browser for /carry/.
const GONE = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) await caches.delete(name);
  await self.registration.unregister();
})()));
`;
export default {
  async fetch(req, env) {
    const { pathname, search } = new URL(req.url);
    if (pathname === '/sw.js') return new Response(GONE, { headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    // Hungry Totem only: the page that hands a player's name and album to Friend Slops, and the files of tabs that are still open.
    if (env.ASSETS && /^\/(assets|carry)\//.test(pathname)) return env.ASSETS.fetch(req);
    if (pathname !== '/' && !(req.headers.get('accept') ?? '').includes('text/html')) return new Response(null, { status: 404 });
    return new Response(null, { status: 302, headers: { location: HOME + (env.DOOR ?? '') + search, 'cache-control': 'no-store' } });
  },
  // The clocks that watched the relays have nothing left to watch.
  scheduled() {},
};
// Their stores stay as they are: a Worker that no longer names its class could not be published, and going back needs them.
export class Logs extends DurableObject {}
export class Budget extends DurableObject {}
export class RoomDirectory extends DurableObject {}
