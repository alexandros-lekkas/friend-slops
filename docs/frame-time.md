# What a picture costs

On the shared RTX 3060 Ti the median picture got quicker in 13 of 20 comparisons, stayed level in one and took longer in six. The median change across those 20 was −2.8%. Most of the ranges overlap. The clearest result is how much work disappeared at the same image, especially inside the casino. The biggest remaining hitch was 71.2 ms on the phone-sized floor. The laptop plaza at normal speed and laptop table under load deserve another look on a quiet machine.

## Repeating the comparison

Run from the root with Chrome installed. The last argument selects A, and B is the current checkout. Leave out the revision to take a single measurement. Use a nearby revision with the same assets, dependencies and scene APIs. Both pages use the same fixture. A's changed source modules come from Git through a second loopback Vite server.

```sh
scenes=plaza,night,day,floor,table
for size in laptop phone; do
  BUDGET=1 node tools/frame-time.mjs "$OUT" "$scenes" "$size" 310d34ed
done
PROFILE=1 FRAMES=90 node tools/frame-time.mjs "$OUT" "$scenes" laptop 310d34ed
COUNT=1 node tools/frame-time.mjs "$OUT" "$scenes" laptop 310d34ed
```

Set `OUT` to an empty directory outside the checkout. Pass fewer comma-separated names to split up long runs. `SUMMARY=1` reads existing JSON, `SHOTS=1` just takes pictures, `CONTROL=1` compares A with itself and `QUALITY=ultra` selects Ultra. A is file 1 and side 0 in the timing data. B is file 2 and side 1. Each sample stores submission ms, completed ms, draws and triangles.

The browser budget checks peak draws, triangles and texture storage against per-view ceilings and rejects even one changed pixel in a paired run. Use High with the default frame count. The regular tests also count matrix writes on 100 stationary props, empty batch submissions, fullscreen passes and quality changes on simulated frame sequences. No test scores elapsed time.

## Measurements

A was `310d34ed`, B the renderer at `bdb3346c`. Headless Chrome used ANGLE Vulkan. Laptop was 1440 × 900. Phone was touch emulation at 390 × 844, DPR 2, with a 585 × 1266 drawing buffer on the same card. Both used fixed High. The two CPU settings were native and Chrome's 4× slowdown. Each scene had four friends and a gently turning camera. Totem normally runs at night. Day applies the plaza's daylight to the same island for this test. Floor looks into the casino, table is seated at blackjack.

The fixture advances animation in 1/60 s steps, waits for models and background mesh simplification, warms up for 14 pictures and takes a reference picture. All ten pairs matched in every pixel. Ultra also matched on the laptop plaza and night island. These are sampled frames. The comparison excludes loading, networking, input handling and DOM composition.

Four paired trials per CPU setting ran AB, BA, AB, BA with 20 pictures per side per trial. Submit ends when the draw returns. Completed time includes a one-pixel readback to wait for the card, so it includes synchronization overhead. Each completed column shows the median of 80 pictures and the range of four trial medians in brackets. Worst is the longest individual picture. Times are ms. One value means both sides were equal at the precision shown.

| View | CPU | Submit A → B | Completed A | Completed B | Worst A → B |
| --- | --- | --- | --- | --- | --- |
| laptop day | 1× | 3.6 → 3.4 | 9.4 [7.4–17] | 8.85 [7.4–13.05] | 21.7 → 28.8 |
| laptop day | 4× | 13 → 13.25 | 18.75 [17.9–19.85] | 18.4 [17.3–19.2] | 29.7 → 29.1 |
| laptop floor | 1× | 5.2 → 4.55 | 11.45 [10.2–18.1] | 10.65 [10.1–12.65] | 49 → 23.2 |
| laptop floor | 4× | 18.15 → 18.5 | 28.8 [27.05–31.1] | 28.15 [26.15–29.75] | 43.9 → 41.2 |
| laptop night | 1× | 3.6 → 3.2 | 8.8 [7.85–16.35] | 8.5 [7.5–12.95] | 41.1 → 18.6 |
| laptop night | 4× | 13.8 → 12.45 | 19.3 [18.75–20.8] | 18.3 [15.7–19.8] | 34.6 → 33.4 |
| laptop plaza | 1× | 3 | 7.5 [6.1–11.9] | 8.8 [6.6–10.7] | 14 → 12.8 |
| laptop plaza | 4× | 12.25 → 11.85 | 17.75 [12.75–24.45] | 18.05 [15.5–19.15] | 51.9 → 33.8 |
| laptop table | 1× | 4.65 → 4.7 | 7.6 [7.25–8.3] | 7.1 [6–7.25] | 43.7 → 34.2 |
| laptop table | 4× | 22.9 → 25.9 | 27.25 [23.4–29.4] | 29.15 [28.35–33.95] | 52.7 → 57.1 |
| phone day | 1× | 2.4 → 2.2 | 4.7 [3.9–5.45] | 4.45 [3.8–5.15] | 40.9 → 13.3 |
| phone day | 4× | 6.7 → 5.45 | 9.1 [8.4–10.05] | 7.4 [7.15–7.85] | 16.5 → 12 |
| phone floor | 1× | 3.95 → 4.1 | 7.5 [5.05–8.9] | 7.45 [6.4–8.7] | 29.3 → 71.2 |
| phone floor | 4× | 13.55 → 14.3 | 15.3 [12.85–18.6] | 15.8 [14.65–18.8] | 25.5 → 28.1 |
| phone night | 1× | 2.45 → 2.4 | 4.3 [3–6.3] | 4.3 [3.95–5.15] | 20.9 → 13.4 |
| phone night | 4× | 8.7 → 9.1 | 10.45 [9.75–11.4] | 11.2 [10.5–11.65] | 19.4 → 19 |
| phone plaza | 1× | 2.45 → 2.2 | 5.05 [4.6–5.55] | 4.85 [4.35–5.3] | 10.1 → 10.3 |
| phone plaza | 4× | 6.25 | 8.85 [7.7–9.95] | 8.9 [6.75–9.5] | 24.7 → 25.2 |
| phone table | 1× | 3.8 → 3.35 | 5.4 [4.8–7.05] | 5 [4.3–7.1] | 11.1 → 10.2 |
| phone table | 4× | 12.2 → 10.4 | 13.9 [11.8–15.5] | 12.75 [11.05–13.7] | 25.7 → 21.4 |

Peak resources across both CPU settings follow. The meter tracks live WebGL textures including mip levels, cube faces and array layers. MiB estimates use storage formats and exclude renderbuffers, driver padding and the browser surface. Three.js already counts empty instance batches as zero calls. Skipping their setup saves CPU while the actual draws and triangles stay the same.

| View | Draws | Triangles | Texture MiB A → B |
| --- | --- | --- | --- |
| laptop day | 78 | 305327 | 116.27 |
| laptop floor | 167 | 438732 | 239.59 → 239.57 |
| laptop night | 75 | 302343 | 116.27 |
| laptop plaza | 64 | 278151 | 95.92 |
| laptop table | 124 | 397510 | 173.52 → 173.5 |
| phone day | 47 | 89226 | 41.65 |
| phone floor | 97 | 362441 | 142.56 → 142.54 |
| phone night | 44 | 87090 | 41.65 |
| phone plaza | 45 | 208177 | 27.04 |
| phone table | 71 | 331903 | 81.36 → 81.34 |

## Where work went

A separate Chrome CPU profile sampled every 150 µs for 90 pictures per laptop scene per side. These are the ten highest self-sample counts on A in the shared Three.js draw, transform and uniform paths, grouped by function name. Sample counts are noisy, especially at this interval. Counters below measure the work directly in separate runs.

| Function | A | B | Change in its path |
| --- | --- | --- | --- |
| setProgram | 356 | 415 | Reject empty instance batches before the program lookup |
| update | 175 | 222 | Reuse the fullscreen triangle without repeating object and attribute preparation |
| multiplyMatrices | 154 | 100 | Recompute world matrices only after local or parent changes |
| projectObject | 151 | 145 | Project the fullscreen scene once for the whole chain |
| setValue | 146 | 128 | Omit empty batches' material and uniform setup |
| settle / place | 121 | 314 | Spend comparisons here to reuse stationary transforms in every lit scene |
| uniformMatrix4fv | 119 | 103 | Skip empty batches' matrix uploads |
| bindVertexArray | 116 | 94 | Avoid binding geometry for empty batches |
| updateMatrixWorld | 110 | 25 | Skip hidden branches and leave special camera and skin updates to Three.js |
| renderObject | 104 | 100 | Render the remaining fullscreen passes directly inside the first pass |

The profile also caught shader log reads (188 → 20), character motion (182 → 186) and per-person updates (125 → 107). Compilation can spill into a trace. The benchmark leaves shader checks and character animation intact. Readback and idle samples are excluded. The work shifted into checking transforms, and program setup and generic update samples rose. The profile does not establish a speedup for each function.

For 20 pictures of each of the five laptop scenes, these are totals over 100 pictures per side. Counting uses wrappers only in this mode. Never wrap Object3D.updateMatrixWorld for this measurement. Its identity tells the transform cache which objects require custom updates.

| Operation | A | B |
| --- | --- | --- |
| Local matrix updates | 63542 | 29616 |
| Matrix compositions | 97454 | 63528 |
| Matrix multiplies | 82833 | 50839 |
| Scene renders | 1200 | 200 |
| Clears | 850 | 250 |
| Matrix uniform uploads | 17501 | 16361 |
| Three-component uniform uploads | 9321 | 8681 |
| Scalar uniform uploads | 2245 | 2005 |
| Vertex array binds | 9235 | 8435 |
| Program binds | 4895 | 4455 |
| Buffer updates | 1795 | 1795 |

## Automatic quality

Fixed quality keeps the benchmark comparable. The separate simulated tests exercise Auto. Eight consecutive busy pictures at 75 ms cause a single change at 600 ms over a nine-second trace. Scattered stalls and a slow display with low CPU use keep the picture intact. A new refresh rate must repeat across two 40-frame windows in menus or three during play. A cadence change that leaves the effective picture unchanged keeps the canvas and scene resources. A manual choice still takes effect immediately. Timing results from an earlier scene or quality version are ignored.
