# Hungry Totem by day

Frame sunlit friends with a dark frond. Behind them, a path forks towards two doors. Beyond the canopy, each ridge is paler than the last. Keep that depth when the camera drops behind a player.

## Light

Directions point towards the light. Normalize them. Values from `src/render/view.ts` and `stage.ts`. The last row is a proposed daylight setup tested on both scenes.

| Scene | Key | Hemisphere sky / ground | Exposure | Mist |
|---|---|---|---|---|
| Island | (−.50, .42, −.76) #a4bbea × .55 | #566fa0 / #262430 × .55 | 1.6 | .016 |
| Wide camp menu | Moon .88, fire #ffb670 at 21 before flicker | Same colours at .275 | 1.6 | .022 |
| Day study | (−40, 45, 8) #ffe5bb × 2.6 | #d8efff / #b69974 × 1.1 | 1.12 | #bbd6dd at .016 |

Compare whole frames without menus (1280 × 720 game captures, full daylight painting). The 10th, 50th and 90th percentiles in sRGB HSV show how little shadow the original plaza has.

| Frame | Brightness V % | Saturation S % |
|---|---|---|
| Island at night, map 7, seed 1, facing lighthouse | 8 / 16 / 33 | 23 / 41 / 47 |
| Camp at night | 13 / 25 / 47 | 14 / 28 / 41 |
| Original plaza | 74 / 85 / 90 | 20 / 45 / 62 |
| Approved daylight painting | 25 / 45 / 78 | 17 / 39 / 58 |

## Scale and cost

- **Camp.** The 16 × 12 m centred on the menu fire contains 343 grass tufts at full detail, 14 bushes/ferns/flowers and four props in `stage.TREES` (1.79, .073 and .021 per m²). Cluster them at the margins. Island grass samples .72 m squares, thins at 7.5 m and ends at 21 m. On low use 1.1, 5 and 11 m.
- **Triangles per instance.** Use near/far counts from `plants.ts` as budgets. Grass tuft .5 m tall 280/40, fern 1.3 m 1,320/96, palm 7.5 m 3,426/733, jungle tree 14 m 8,892/2,649. Rock 2,132, boulder 6,016. Instance repeats and simplify shadows.
- **People.** One rig, bald height 1.58 m, skull radius .222 before 1.22× head scaling, body height scaled by 1.02 and width by 1.08. In `cast.ts`, allow 23,500 triangles for head and gear, 34,000 for clothes and body.

## Ten fixes at walking height

1. **Flat lawn.** Blend #36462a grass with up to 70% #4d5030. Wear earth paths through it. Sink stones into the verge.
2. **Loud greens.** Use `tone` in `sculpt.ts`. For sRGB HSL lightness ≤ .45 and saturation .06–.50, hues 72–150° narrow to 68–91.4° (saturation × .92), browns 20–42° shift −10°.
3. **Mint leaves.** Skip the night mist overlay. In `surface.ts`, fog colour adds light at 7× on leaves. Scaling the `pow(fogColor, …)` fill to 2.5% for day lowered camp median V from 60% to 44%.
4. **Empty skyline.** Overlap folded leaves, palms and hills. In `mist.ts`, keep low haze and distance d³/(d² + 324).
5. **Plastic props.** Use `kit.ts` roughness/rim .92/.12 for scenery, .60/.25 for smooth objects. Ground uses 1/.03. Leaves override roughness to .62.
6. **Blank logs.** Store `WOOD_X` or `WOOD_Z` from `patterns.ts` in vertex colour’s fourth channel. Scale grain noise 24× across, 2× along. Cracks darken up to 40%. Fade relief over 12–32 m.
7. **Round rocks.** Cut 17 planes per lump. Soften ridges, lighten exposed edges, keep crevices dark and grow moss on top.
8. **Cluttered centre.** Sit on roots, climb along the bank. Paths end inside the stone mouth and at velvet curtains under a brass clock.
9. **Interchangeable faces.** Comb 4–7.5 mm grooves into rigid locks. Keep signature gear and dark #1d1412 day eyes. Hair roughness .49, clean skin .50.
10. **Rubber clothes.** Sculpt elbow folds and rolled hems. Paint 8 mm stitches with 5 mm gaps (`dress.ts`). Fade the weave as threads shrink below a pixel (`skin.ts`, cloth roughness .95). Give Slop a sewn edge too.
