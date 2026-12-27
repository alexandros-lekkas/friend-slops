import { Group, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { ball, block, box, shape, smooth, solid, tube } from '../../render/kit';
import { CANVAS, GLOW, METAL, SMOOTH } from '../../render/patterns';

const { sin, PI } = Math;
/** The kit's own look, but this one may turn red. */
function own(): MeshStandardMaterial {
  const m = smooth.clone();
  if (smooth.defines) m.defines = { ...smooth.defines };
  m.onBeforeCompile = smooth.onBeforeCompile;
  m.customProgramCacheKey = smooth.customProgramCacheKey;
  return m;
}
const part = (parts: BufferGeometry[], skin?: MeshStandardMaterial) => solid(parts, skin ?? smooth);

/** The parcel nobody ordered. It has an alarm clock, a face and a temper. The middle is at the origin, the face towards +z. */
export function post() {
  const root = new Group(), body = new Group(), skin = own();
  root.add(body);
  const S = .62, H = S / 2;
  body.add(part([
    block(S, S * .86, S, '#cf9c5c', CANVAS, .05),
    block(S * 1.02, .075, S * 1.02, '#f0e2bd', CANVAS, .02, { at: [0, .13, 0] }),
    block(.075, S * .885, S * 1.02, '#f0e2bd', CANVAS, .02, { at: [.2, 0, 0] }),
    // Stamps, and one that says it all.
    block(.13, .16, .02, '#3f7f86', CANVAS, .005, { at: [-.2, .17, H + .012], turn: [0, 0, .12] }),
    block(.09, .11, .022, '#f5ead0', CANVAS, .005, { at: [-.2, .17, H + .016], turn: [0, 0, .12] }),
    block(S * .5, .02, S * .5, '#b8322a', CANVAS, .005, { at: [-.05, -S * .43, 0] }),
    ...[-1, 1].map((s) => block(.02, .24, .3, '#b8322a', CANVAS, .005, { at: [s * (H + .004), -.05, 0] })),
  ], skin));
  // Two flaps that lift off as it gets angrier, with a glow under them.
  const flaps = [-1, 1].map((s) => {
    const g = new Group(); g.position.set(s * H * .96, S * .43, 0);
    g.add(part([block(H * .98, .025, S * .98, '#dcab6c', CANVAS, .008, { at: [-s * H * .49, .012, 0] })], skin));
    body.add(g); return g;
  });
  const fire = part([shape(box(S * .84, .02, S * .84), '#ff7a26', GLOW, { at: [0, S * .425, 0] })]); body.add(fire);

  const eyes = [-1, 1].map((s) => {
    const g = new Group(); g.position.set(s * .135, .035, H + .01);
    g.add(part([shape(ball(1, 18), '#fff6e2', SMOOTH, { size: [.108, .118, .05] })]));
    const pupil = part([shape(ball(1, 12), '#231512', SMOOTH, { size: [.043, .05, .03] })]); pupil.position.set(-s * .025, -.01, .04); g.add(pupil);
    const brow = part([block(.25, .07, .07, '#3a2018', CANVAS, .025)]); brow.position.set(0, .11, .045); g.add(brow);
    body.add(g); return { g, pupil, brow, s };
  });
  const mouth = new Group(); mouth.position.set(0, -.155, H + .008);
  mouth.add(part([
    shape(ball(1, 18), '#34110d', SMOOTH, { size: [.17, .07, .02] }), shape(ball(1, 14), '#ff6a22', GLOW, { at: [0, -.022, .009], size: [.1, .028, .014] }),
    ...[-.1, -.034, .034, .1].map((x) => shape(tube(.032, .004, .055, 4), '#fff1d2', SMOOTH, { at: [x, .04 - Math.abs(x) * .12, .02] })),
    ...[-.067, 0, .067].map((x) => shape(tube(.004, .03, .045, 4), '#fff1d2', SMOOTH, { at: [x, -.045 + Math.abs(x) * .1, .02] })),
  ])); body.add(mouth);

  // The alarm clock on its lid.
  const clock = new Group(); clock.position.set(0, S * .43 + .02, 0);
  clock.add(part([
    shape(tube(.17, .17, .13, 24), '#c8413a', METAL, { at: [0, .19, 0], turn: [PI / 2, 0, 0] }), shape(tube(.145, .145, .14, 24), '#fff3d6', SMOOTH, { at: [0, .19, 0], turn: [PI / 2, 0, 0] }),
    ...[0, 1, 2, 3].map((i) => shape(box(.018, .03, .145), '#3a2018', SMOOTH, { at: [sin(i * PI / 2) * .118, .19 + Math.cos(i * PI / 2) * .118, 0], turn: [0, 0, -i * PI / 2] })),
    shape(box(.05, .035, .146), '#e2352b', SMOOTH, { at: [0, .308, 0] }),
    ...[-1, 1].flatMap((s) => [shape(tube(.018, .025, .09, 6), '#7a5a34', METAL, { at: [s * .1, .035, 0], turn: [0, 0, s * .4] })]),
  ]));
  const hand = part([shape(box(.022, .115, .012), '#231512', SMOOTH, { at: [0, .05, .078] }), shape(box(.022, .115, .012), '#231512', SMOOTH, { at: [0, .05, -.078] })]); hand.position.y = .19; clock.add(hand);
  const bells = part([-1, 1].flatMap((s) => [shape(ball(1, 14), '#e2b550', METAL, { at: [s * .115, .37, 0], size: [.082, .06, .082], turn: [0, 0, -s * .45] }), shape(tube(.012, .012, .1, 6), '#7a5a34', METAL, { at: [s * .1, .33, 0], turn: [0, 0, -s * .5] })])); clock.add(bells);
  body.add(clock);

  return {
    root,
    /** `anger` from 0 to 1, `turn` how far its hand has come. `calm`: no shaking. */
    pose(anger: number, turn: number, seconds: number, calm: boolean) {
      const hot = anger * anger, late = anger > .72, shiver = calm ? 0 : .012 + hot * .05, beat = .5 + .5 * sin(seconds * (5 + anger * 10));
      body.position.set(sin(seconds * 47) * shiver, Math.abs(sin(seconds * (6 + anger * 12))) * .06 * anger, 0);
      body.rotation.set(sin(seconds * 31) * shiver, 0, sin(seconds * 39) * shiver * 2.2);
      // It swells before it goes.
      const big = 1 + hot * .28 + beat * .06 * anger;
      body.scale.set(big * (1 + beat * .05 * hot), big, big * (1 + beat * .05 * hot));
      skin.color.setRGB(1, 1 - .55 * hot, 1 - .72 * hot);
      skin.emissive.setRGB(1, .13, .03); skin.emissiveIntensity = hot * (.28 + beat * .3);
      flaps.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * hot * (.35 + (calm ? .2 : beat * .4)); });
      fire.visible = anger > .25;
      for (const { g, pupil, brow, s } of eyes) {
        const wide = late ? 1.2 : 1; g.scale.set(wide, wide, 1);
        brow.rotation.z = s * (.12 + anger * .5); brow.position.y = .125 - anger * .045;
        const size = 1 - hot * .45; pupil.scale.set(size, size, 1);
        pupil.position.x = -s * .025 + sin(seconds * 1.7) * .022 * (1 - anger);
      }
      mouth.scale.set(1 + hot * .25, .55 + anger * .7 + beat * .55 * hot, 1);
      hand.rotation.z = -turn * PI * 2;
      bells.rotation.z = calm ? 0 : sin(seconds * 60) * .12 * hot; bells.position.y = late && !calm ? Math.abs(sin(seconds * 34)) * .02 : 0;
    },
    dispose: () => skin.dispose(),
  };
}
export type Post = ReturnType<typeof post>;
