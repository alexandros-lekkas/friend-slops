# Scenery

Open `/tools/scenery.html` on the dev server. Drag to orbit, scroll or pinch to zoom. The selectors show every part and seven lighting moods. The workshop is a small, complete example of batching these parts with the island's plants, cliffs and materials.

`src/render/kit.ts` supplies `wall`, `windowFrame`, `roof`, `stairs`, `table`, `bench`, `crate`, `barrel`, `rope`, `lamp`, `metal`, `glass`, `tiles`, `snow` and `water`. `block` is a rounded, painted alternative to `box`. `plants.ts` supplies seeded `cliff` and `meadow`, alongside the existing trees and plants.

```ts
import { wall, roof, windowFrame, solid, surface } from './render/kit';
import { LitScene, goldenHour } from './render/light';

const scene = new LitScene(goldenHour);
scene.add(solid([
  wall(5, 3, 'plaster'),
  roof(5.6, 4.6).translate(0, 3, -2),
  windowFrame().translate(0, 1, 0.15),
], surface));
```

Standing parts have their feet at y=0 and face +z. `block`, `metal` and `glass` are centred. `roof` starts at the eaves, with the gables facing ±z. `stairs` descend towards +z from their top at z=0. `tiles`, `snow` and `water` have their surface at y=0. Dimensions are metres. Wall finishes are `plaster`, `brick` and `planks`. Make a new geometry before transforming it, or clone a cached one for repeats.

Merge nearby static parts with `join` or `solid(parts, surface)`. They use one shared material, four-channel vertex colours and no UVs. Keep separate batches for distant areas so the renderer can cull them. Reuse geometry with instancing for large populations. Detail comes from rounded edges, the existing repeating grain maps, and procedural grout, brushed metal, glass highlights, snow grain and moving water. The five new pattern IDs occupy 20–24, below the room flag at 32.

Glass and water are opaque stylised surfaces so they can share a batch. Glass does not transmit objects behind it. Water does not reflect the scene or supply shore foam. Use a game's existing reflection pass when needed. Glowing windows and lanterns glow without adding lights; place a few of the `LitScene.lights` nearby to light the ground. Set their position and intensity yourself. `WIND.value` is the common animation clock for foliage and water, in seconds.

`light.ts` exports `day`, `night`, `dawnMist`, `goldenHour`, `blueHour`, `lamplitNight` and `storm`. Pass a preset or a spread with your own overrides to `LitScene`, then use the shared `Drawing`. Moods describe light, fog and colour, not rain or weather simulation. Static geometry does not need rebuilding when the mood changes.

The scenery page is a development tool, excluded from the production entry points. Its counter shows scene triangles, render calls including postprocessing and shadows, and CPU draw submission time. It is not a GPU frame-time measurement. The kit supplies appearance, not collision or gameplay.
