/**
 * A page that leaves a room and comes back into it under its old name is not let in for a while: on a bad network its friends take
 * the old line for alive for ten seconds, and an offer they have answered or sent for more than twenty. All that time they turn
 * down whatever it says. So each joining but a page's first gets a name of its own, as after a reload. Nobody is known by it:
 * who somebody is shows in their key. The library asks at every joining (vite.config.ts).
 */
let joined = false;
(globalThis as { newName?: () => boolean }).newName = () => {
  const again = joined;
  joined = true;
  return again;
};
export {};
