import { LOOK_IDS } from '../src/people';
import { existsSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { cut, homeOf, partOf } from '../src/render/home';

/** What a browser shows of a picture with `object-fit: cover` and `object-position: x y`: left, top, width and height, in parts of it. */
function cover(home, w, h) {
  const scale = Math.max(w / home.wide, h / home.high);
  const [cw, ch] = [w / scale / home.wide, h / scale / home.high];
  return { left: (1 - cw) * home.x, top: (1 - ch) * home.y, width: cw, height: ch };
}

test('the live camera sees what the photograph shows, in every window', () => {
  for (const [w, h] of [[1512, 860], [1280, 720], [844, 390], [2560, 1080], [3840, 1080], [1024, 768], [390, 844], [320, 568], [768, 1024], [1000, 1000]]) {
    const home = homeOf(w, h);
    const see = cut(home, w, h);
    const want = cover(home, w, h);
    expect(Math.tan((see.fov * Math.PI) / 360) / Math.tan((home.fov * Math.PI) / 360)).toBeCloseTo(want.height, 6);
    // `aside` moves the picture right and `up` moves it up, both in parts of the window: the middle of what is seen.
    expect(0.5 - see.aside * want.width).toBeCloseTo(want.left + want.width / 2, 6);
    expect(0.5 + see.up * want.height).toBeCloseTo(want.top + want.height / 2, 6);
    // The dark edges are cut the same way, counted from below.
    [want.width, want.height, want.left, 1 - want.top - want.height].forEach((v, i) => expect(partOf(home, w, h)[i]).toBeCloseTo(v, 6));
  }
});

test('there is a photograph of everybody', () => {
  for (const shape of ['wide', 'half', 'plain', 'tall']) for (const look of LOOK_IDS) {
    const file = `public/art/home-${shape}-${look}.webp`;
    expect(existsSync(file), file).toBe(true);
    expect(statSync(file).size, file).toBeLessThan(230_000);
  }
});
