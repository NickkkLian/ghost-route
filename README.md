# Ghost Route

Tap the holds once, and watch your old self climb beside you as a ghost.

![Ghost Route racing a climb against its ghost: your solid skeleton, the dashed ghost skeleton, the moves list and the height trace](docs/screenshot.jpg)

Ghost Route turns a phone video of a bouldering problem into a haunted training replay: the route's holds glow, your earlier attempt races you as a dashed ghost skeleton (yours is solid), a race clock shows who is ahead, and you can save the result as a video. It runs entirely in the browser; no video leaves your device.

**Try it:** https://nickkklian.github.io/ghost-route/ (press **Watch the demo climb**)

## Run it

There is no build step. Serve the folder with any static file server:

```sh
npx serve .
```

or any other static server (for example `python3 -m http.server`), then open the address it prints. Opening `index.html` straight from the disk does not work, because browsers block video and module loading from `file:` addresses.

All paths in the page are relative, so the folder also works from a sub-folder.

## Try it

1. Press **Watch the demo climb**. The lights go out, the holds draw on, and the race starts by itself.
2. Or press **Load your own video** and pick an .mp4 saved from your phone. Tap a hold on the picture and every hold of the same colour lights up. Then **Load an earlier attempt** to bring in the ghost.
3. **Save video** records the race once, at normal speed, and downloads a `.webm` file.
4. **Body trace** reads the body of each climber on your device (the pose model is fetched once from a pinned CDN address; no model file is kept in this repository) and draws the two skeletons (yours solid orange, the ghost's dashed mint) and hip trails; with it off the two climbers show only as the path of their middle. The **Moves** list, the hold glow, the height trace beside the picture and the route card come from it. **Side by side** shows both clips at once. **Export ghost file** saves your body path as a small `.json` file (no video) that a friend can race with **Load ghost file**. Once your climb has played to its end, **Save to graveyard** keeps it in this browser (body path, date, result and high point, no video); **Past attempts** lists what is kept and races the one you pick as the ghost.
5. **Sound** (off until you switch it on) is made in the browser, with no sound files: height is pitch, so each hand on a hold rings a note, the ghost answers an octave lower, and the lead changing, the ghost's fall, Lights out and the top each have their own sound. The saved video stays silent.

Keys: `,` and `.` step one frame back and forward. On the height trace the arrow keys move 0.1 s and Shift + arrow 1 s. `Esc` closes the Line up panel and the route card.

## Tests

```sh
npm ci          # once: installs fast-check, the only dev dependency (the site itself needs no install)
npm test        # unit and property tests for the image, race and move maths (Node's built-in test runner)
npm run smoke   # opens the page in the installed Chrome, plays the demo, saves a video and checks the result
```

The property tests use [fast-check](https://fast-check.dev/) with a fixed seed per file, so every run checks the same generated cases. Each is named after the requirement it checks, for example `R-P1-7.1 property: round trip keeps every pose sample, ...` or `R-P1-2.1 property: no move before the start marker and none after the climb ends`. When one fails, fast-check prints the seed and the smallest failing input; that input is kept as a `regression` test beside the property.

`npm run smoke` needs Google Chrome installed at its usual place and a network connection (it loads the pose model once from its CDN to check that path), and takes about five minutes, because it records a whole race in real time and reads both clips with the pose model.

`node tools/make-pose.mjs` rebuilds `samples/demo-pose.json` (the demo's saved body reading) and `node tools/make-wall.mjs` rebuilds `samples/demo-wall.json` (its saved wall reading, so the demo starts at once); `node tools/measure-moves.mjs` prints the moves found on each demo clip with the frame times to check by eye. `node tools/measure-angles.mjs` prints how steady the elbow and knee angles are on the demo clips (too noisy for the joint-angle strip, so it is not built). `node tools/measure-follow.mjs` (needs `ffmpeg`) prints how well hold patches can be followed on the demo clips and on a shifted copy of them (too often covered by the climber for "Follow the camera", so the switch is not built yet).

## Manual check list

Before each release:

- [ ] Load the demo; the lights go out, the holds glow and the ghost races you.
- [ ] Tap five holds on your own clip; each tap lights the matching holds; tapping a lit hold removes it.
- [ ] Play with the ghost, scrub, change speed, step frames with `,` and `.`.
- [ ] Turn Lights out and on; zoom to the route and back to the whole picture.
- [ ] Let the ghost fall; the chip and the status line say where.
- [ ] Save video; the file plays, shows the wordmark in the bottom-left and keeps the fonts.
- [ ] Load a file that is not a video; a plain message appears and nothing else changes.
- [ ] Body trace on: skeletons and trails draw, the Moves list fills, a click on a move seeks to it, the trace scrubs, Save route card gives a PNG, Side by side plays both clips, an exported ghost file loads in a fresh page.
- [ ] Layout at 390, 1230 and 1440 px wide: no horizontal scroll.
- [ ] Browser zoom at 80% and 125% at 1230 px.
- [ ] Tab through every control: a ring shows on each one.
- [ ] With the system's "reduce motion" switched on, reload: the holds do not draw on or breathe, the Lights switch at once.
- [ ] The browser console shows no errors.

## Deploy to GitHub Pages

The site is plain files served straight from the repository; there is no build step. The workflow `.github/workflows/tests.yml` runs `npm ci` and `npm test` on every push.

1. Make sure everything is committed and the tests pass (`npm test`, `npm run smoke`).
2. Push the repository to GitHub.
3. On GitHub, open **Settings**, then **Pages**. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`. (One time only; the `.nojekyll` file keeps every file as it is.)
4. After a minute the live address is `https://<user>.github.io/<repository>/`. Open it in a fresh browser window and run the manual check list above on it, especially the demo (the clips are fetched over the network) and **Save video**.

Notes:

- The videos in `samples/` are served by Pages as they are; each is under 8 MB.
- Fonts are loaded from Google Fonts and the pose model from a pinned CDN address; everything else comes from the same address.
- If you use a custom domain, set it under **Settings, Pages, Custom domain**; nothing in the code depends on the address.

## Built with Kiro

Ghost Route is an entry for Kiroween 2026 (category: Frankenstein), built with the Kiro CLI. Everything below can be checked in the repository.

- **Spec workflow.** `.kiro/specs/ghost-route/` holds `requirements.md` (21 requirements in EARS form, with IDs such as `R-P0-4.5`), `design.md` and `tasks.md` (56 tasks in priority order P0, P1, P2, each listing the requirement IDs it covers). A task is ticked only with a line under it saying how it was checked, and an open task says why it is open. Kiro's spec workflow produced the three files from `docs/BRIEF-v2.md` and `docs/DESIGN-DIRECTION.md` (log: `docs/kiro-log/spec-v2.md`).
- **Steering.** `.kiro/steering/` has `product.md`, `tech.md`, `structure.md`, `style.md` and `testing.md`: the stack, the folder rules, the Afterglow look and the testing rules (tests first, property tests named by requirement ID, never weaken a test). `style.md` loads only for CSS, HTML and `src/ui/` files; the others always load.
- **IDE hook.** `.kiro/hooks/test-on-save.json` runs `node --test` when a file in `src/lib/` or `test/` is saved. It is written for the Kiro IDE, which this project did not use, so it did not take part in the build.
- **CLI agent hooks.** The builder agent runs `tools/kiro-hook.mjs` at three points: at session start it prints the git status and the first open task, after each write to `src/` or `test/` it runs the unit tests, and when the agent stops it prints the test totals.
- **Two custom agents.** `.kiro/agents/ghost-builder.json` works one task at a time with the steering files and the spec loaded. `.kiro/agents/ghost-reviewer.json` is read-only: it may run only `git status --short`, `git diff`, `grep`, `npm test` and `node tools/smoke.mjs`, and it reports `BLOCKING:` and `MINOR:` findings against the steering, the design rules and the task's requirement IDs. In round 2 (tasks K1 to K6) every task went builder, then reviewer, then a builder fix run for each blocking finding, and was committed only after that. The reviewer's blocking findings included: it could not see new files (K1), four sound functions had no property test and touches always rang the lowest note with one clip (K3), the spec still described the old hint layout (K4), and the phone "Past attempts" button worked before a clip was open (K5). Run the agents with `kiro-cli chat --agent ghost-builder` or `--agent ghost-reviewer`.
- **MCP.** The builder starts the Chrome DevTools MCP server (`chrome-devtools-mcp@1.14.0`, headless) to open the page, resize it to 390, 1230 and 1440 px, read the console and take screenshots. The K3, K4 and K5 logs show these calls.
- **Property-based tests.** 105 fast-check properties in 22 of the 23 test files, a fixed seed per file, each named by requirement ID. Two found real bugs; their counterexamples stay as `regression` tests beside the properties (`test/colour-cluster.test.js`, `test/cardframe.test.js`).
- **Run logs.** `docs/kiro-log/` keeps the raw output of the logged Kiro runs: the spec run, the first task, the builds of P0-2 to P0-15, and every round-2 run (builder, test output, reviewer and fix for K1 to K6). The runs that built P0-16 to P1-18 have no log there. `docs/kiro-log/checkpoint-round2.md` has the measured results of the last checkpoint (tests, smoke, layout at five widths, zoom, contrast, saved video).
- **Not used:** Kiro IDE, Kiro Web, Kiro Crew and powers.

## Third-party parts

- **MediaPipe Tasks Vision** 0.10.21 (Apache-2.0) and its pose model are fetched from a CDN when a body is read; nothing is stored in this repository.
- **Fonts:** Barlow, Barlow Condensed and Spectral from Google Fonts (SIL Open Font License).
- **fast-check** (MIT), a dev dependency for the property tests only; the page never loads it.
- **Demo footage:** two clips filmed by the author, in `samples/`; no face is in the picture.

## Licence

[MIT](LICENSE)
