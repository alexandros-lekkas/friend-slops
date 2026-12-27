## Drawing

Pass the page’s existing `view` to the game as a `Drawing` from `src/render/drawing.ts`. Build a `LitScene` once in `src/games/<name>/entrance.ts`. The scene makes the sky, lights and fog. Use sRGB colours and point the direction towards the light.

```ts
import { LitScene } from '../../render/light';
import { pictureHeight } from '../../glass';

const scene = new LitScene({
  sun: ['#ffe5bb', 2.6], direction: [-40, 45, 8],
  sky: ['#d8efff', '#b69974', 1.1], zenith: '#488fc2',
  fog: ['#bbd6dd', 0.0045], air: 0.025, glow: 0.95, exposure: 1.12,
});

// Inside frame(dt, now), both in seconds
drawing.fit.update(scene, dt);
camera.aspect = innerWidth / pictureHeight();
camera.updateProjectionMatrix();
// Move the actors and camera here.
scene.aim(p.x, p.y, p.z);
drawing.draw(scene, camera, now);
```

For moonlight start with `new LitScene(night)`. Indoors set `zenith: false` and `air: 0`. Higher `glow` means only brighter things bloom. Set `bloom`, `saturation` and `contrast` relative to the night picture, where all three are 1. Set `lamps: [reach, decay, count]` and move `scene.lights` in place. Set unused intensities to zero. See the casino’s `render/light.ts` for floor and air maps and reflections.

Build scenery with `shape`, `solid` and `surface` from `src/render/kit.ts`. The fourth colour component holds a pattern from `patterns.ts`, such as `WORN`, `WOOD_X`, `IRON` or `STONE`. For polished surfaces and mapped grain use `FINISHES` from `finishes.ts`. People use `skinned` from `skin.ts`.

The next place’s first `fit.update` releases the previous shadows, baked lighting and reflections. For a room built on entry, call `drawing.release(scene)` when leaving. Pass detached props after the scene so they’re released too. For a temporary cast, create one `Wardrobe` per room, get each outfit with `wardrobe.body(key)` and call `wardrobe.dispose()` to stop downloads and free the models. The canvas, quality settings and passes belong to the page.
