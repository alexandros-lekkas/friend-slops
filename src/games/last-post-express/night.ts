import { Group, Mesh, MeshBasicMaterial } from 'three';
import type { LitScene } from '../../render/light';
import { ball, block, box, rand, rope, shape, solid, surface, tube } from '../../render/kit';
import { BRICKS, GLOW, SNOW, STONE, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import { WHISTLE } from './rules';

/** Metres a second. */
const SPEED = 24, FIELD = 132, LONG = 150, LAMPS = 15, POSTS = 33;
const still = (parts: Parameters<typeof solid>[0]) => { const m = solid(parts, surface); m.castShadow = false; return m; };

/** What goes by outside: a snowy valley, its poles and lit windows, and every so often a tunnel. */
export function night(scene: LitScene) {
  const outside = new Group(); scene.add(outside);
  const field = () => still([
    ...Array.from({ length: 46 }, (_, i) => {
      const side = i % 2 ? -1 : 1, x = side * (8.5 + rand(i) * 26), z = (rand(i + 60) - .5) * FIELD, h = 4 + rand(i + 9) * 4;
      return [
        shape(tube(.1, .22, h * .5, 6), '#3a3338', WOOD_Z, { at: [x, h * .25 - 1, z] }),
        ...[0, 1, 2].flatMap((k) => [shape(tube(.05, h * (.25 - k * .06), h * .36, 8), '#29505a', 0, { at: [x, h * (.32 + k * .22) - 1, z] }), shape(tube(.03, h * (.2 - k * .05), h * .26, 8), '#b4cbe4', SNOW, { at: [x, h * (.38 + k * .22) - 1, z] })]),
      ];
    }).flat(),
    // Somebody is still up.
    ...[[-13, -40], [15, -22], [-20, 6], [13, 30], [-14, 52], [24, 8]].flatMap(([x, z], i) => [
      block(4.4, 2.8, 4.8, i % 2 ? '#5b4038' : '#4c4a58', WOOD_X, .05, { at: [x, .3, z] }),
      ...[-1, 1].map((s) => block(3, .3, 5.4, '#c6d8ec', SNOW, .1, { at: [x + s * 1.2, 2.35, z], turn: [0, 0, -s * .62] })),
      ...[-1.3, .1, 1.5].map((dz) => shape(box(4.5, .95, .75), '#ffb347', GLOW, { at: [x, .55, z + dz] })),
    ]),
    ...Array.from({ length: FIELD / POSTS }, (_, i) => [-1, 1].flatMap((s) => {
      const x = s * 6.4, z = i * POSTS - FIELD / 2 + 8;
      return [
        shape(tube(.09, .13, 6.4, 7), '#5a4236', WOOD_Z, { at: [x, 2, z] }), shape(box(1.5, .12, .12), '#5a4236', WOOD_X, { at: [x, 4.6, z] }),
        rope([x + .6, 4.7, z], [x + .6, 4.7, z + POSTS], .5, .025), rope([x - .6, 4.7, z], [x - .6, 4.7, z + POSTS], .5, .025),
        shape(ball(.2, 10), i % 2 ? '#ff5b3c' : '#ffcf7a', GLOW, { at: [x - s * .3, 2.5, z] }), shape(box(.34, .1, .3), '#2a2c33', WORN, { at: [x - s * .3, 2.74, z] }),
      ];
    })).flat(),
  ]);
  const fields = [field(), field()]; outside.add(...fields);
  outside.add(still([
    shape(box(220, .2, 260), '#a9c0dc', SNOW, { at: [0, -1.1, 0] }),
    ...Array.from({ length: 16 }, (_, i) => shape(tube(0, 17, 14 + i % 5 * 4, 6), i % 3 ? '#7d92b4' : '#98adcb', SNOW, { at: [(i % 2 ? -1 : 1) * (50 + i % 3 * 10), 3, i * 14 - 110], turn: [0, i, 0] })),
  ]));
  const moon = new Mesh(ball(3.2, 20), new MeshBasicMaterial({ color: '#f2efd8' })); moon.position.set(-46, 23, -34); outside.add(moon);

  // Snow, drawn out by the speed.
  const SQUALL = 36, flakes = still(Array.from({ length: 170 }, (_, i) => shape(box(.018, .018, .5 + rand(i) * 1.1), '#eaf3ff', GLOW, { at: [(i % 2 ? -1 : 1) * (4.7 + rand(i + 5) ** 2 * 5), .7 + rand(i + 11) * 2.6, (rand(i + 23) - .5) * SQUALL] }))), more = flakes.clone();
  outside.add(flakes, more);

  // The tunnel comes as one piece, a mouth at each end.
  const tunnel = still([
    ...[-1, 1].flatMap((s) => [
      shape(box(.6, 7, LONG), '#6b4b42', BRICKS, { at: [s * 5.9, 2, 0] }),
      ...Array.from({ length: 31 }, (_, i) => block(.5, 7, .7, '#8a6455', BRICKS, .04, { at: [s * 5.5, 2, i * 5 - LONG / 2] })),
      shape(box(.16, .16, LONG), '#2c2a30', WORN, { at: [s * 5.2, 1.45, 0] }),
      ...Array.from({ length: LONG / LAMPS }, (_, i) => [
        shape(box(.12, .34, .8), '#ffd189', GLOW, { at: [s * 5.2, 2.35, i * LAMPS - LONG / 2 + LAMPS / 2] }), shape(box(.2, .1, 1), '#34323a', WORN, { at: [s * 5.2, 2.58, i * LAMPS - LONG / 2 + LAMPS / 2] }),
      ]).flat(),
      ...[-1, 1].map((e) => block(9, 9, 1.2, '#8e8a92', STONE, .1, { at: [s * 9.8, 3, e * LONG / 2] })),
    ]),
    shape(box(13, .5, LONG), '#3d3133', BRICKS, { at: [0, 5.6, 0] }),
  ]);
  scene.add(tunnel);
  let gone = 0;
  return {
    outside,
    /** How deep in the dark, 0 to 1, and where the nearest lamp outside goes by. */
    frame(clock: number, dt: number, calm: boolean) {
      // With less motion the country goes by at a stroll.
      gone += dt * SPEED * (calm ? .2 : 1);
      fields.forEach((f, i) => { f.position.z = (gone + i * FIELD) % (FIELD * 2) - FIELD; });
      [flakes, more].forEach((f, i) => { f.position.z = (gone * 1.25 + i * SQUALL) % (SQUALL * 2) - SQUALL; });
      const t = ((clock - 3) % WHISTLE + WHISTLE) % WHISTLE, z = clock < 3 ? -400 : t * SPEED - LONG / 2 - 34;
      tunnel.visible = z > -LONG / 2 - 90 && z < LONG / 2 + 90;
      tunnel.position.z = z;
      const deep = tunnel.visible ? Math.max(0, Math.min(1, (LONG / 2 + 8 - Math.abs(z)) / 16)) : 0;
      for (const f of fields) f.visible = deep < 1;
      flakes.visible = more.visible = !deep;
      const every = deep > .5 ? LAMPS : POSTS, at = deep > .5 ? z - LONG / 2 + LAMPS / 2 : gone - FIELD / 2 + 8;
      return { deep, lamp: ((at % every) + every * 1.5) % every - every / 2, every };
    },
  };
}
