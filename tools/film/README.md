# Wait for it

Four friends try to jump at the same time. Green is always late. On the jetty that puts Green on the wrong side of the chase. When the four finally get it right, Slop misses the beat.

Run from the repository root on Linux with Node 24, npm, Google Chrome, FFmpeg with libx264 and ffprobe. After the new looks and their bakes land, use a Vulkan GPU for the final shoot.

```sh
sh tools/film/shoot.sh
```

This installs the project and Playwright if missing, starts a local Vite server and closes it after both cuts. It writes 1920 × 1080 and 1080 × 1920 at 60 fps to `~/.cache/friend-slops-swarm/film/wide.mp4` and `upright.mp4`. Set `OUT` to choose another folder. Use `sh tools/film/shoot.sh --rough` for a 10 fps software proof at 512 × 288 and 288 × 512 without shadows. Add `--boards` to that for a two-frame-per-second timing check. Each successful take replaces the corresponding MP4 in the output folder.

## Edit

| Wide | Upright | Picture | Sound |
|---|---|---|---|
| 0–2.5 | 0–2 | Three land while Green is still rising. All turn to the gate. | Thump, pip, three mallet notes |
| 2.5–6.5 | 2–4.5 | Over their shoulders through the mouth. Green jumps last. | Plucked bass, three steps, pip |
| 6.5–10.5 | 4.5–6.5 | Reverse. Three pass us, leaving the killer alone in frame. | Low drum |
| 10.5–14 | 6.5–9.5 | Side track. Green bounds in behind the killer. Hold both. | Pip and wooden clack |
| 14–17 | 9.5–11 | Rise over the pier as the first friend jumps aboard. | Double time on the boards |
| 17–20.5 | 11–12.5 | Back at the gate. Three turn to Green. Green turns to them. | One bass note, then silence |
| 20.5–25 | 12.5–15 | Four jump together under the title. They look up. Slop bounces late. | Chord, thump, pip |

## Where the shots meet the game

- `studio.ts` calls the plaza’s `build()` and `heaven()`, uses the returned root, fires and totem, and frames the playable Hungry Totem gate with `GATES` and `padOf`. It hides the optional overhead logo like the plaza title screen.
- The host and three friends use saved look indices 0, 3, 1 and 4. Keep `wearing('plaza' | 'island', index)`, `Place`, `Actor`, its public player and `person.update`, plus the clown outfit. Slop uses `root`, `loose` and `update`. The camera marks keep Slop by the host.
- The night set stages the game’s `makePier`, `makeBoat`, `makeSky` and palm geometry with film lights, a water plane and a shore. These are directed takes. No room, network, bots or live match are involved.
- `shots.ts` runs poses at 60 Hz. The two layouts share marks and reframe separately. `cut.mjs` supplies the half-second beats to both camera and original synthesised score in `sound.mjs`. A reshoot repeats the edit. Blinks, small gestures and particles can vary.

The Hungry Totem trailer kit supplied the approach of timed shots, preroll, a cut list shared with sound, keyframes on cuts and checking the frame count. Here the latest checkout supplies every model. Frames go straight into FFmpeg. No archived builds, patches, downloaded music or recordings are needed.
