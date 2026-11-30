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

Ghost Route is an entry for Kiroween 2026 (category: Frankenstein), made with Kiro. What is in the repository:

- **Spec-driven development.** `.kiro/specs/ghost-route/` holds `requirements.md` (acceptance criteria in EARS form), `design.md` and `tasks.md` (55 tasks in three priority groups, each with its own check). Kiro's spec workflow in the Kiro CLI produced them from the product brief (`docs/BRIEF-v2.md`) and the design direction (`docs/DESIGN-DIRECTION.md`).
- **Steering.** `.kiro/steering/` has five files: `product.md`, `tech.md`, `structure.md`, `style.md` and `testing.md`. They fix the stack, the folder rules, the look and the testing rules (tests first, fast-check property tests named by requirement ID, no weakened tests). The first four were rewritten for the v2 scope during the spec run.
- **Hooks.** `.kiro/hooks/test-on-save.json` runs the unit tests when a file in `src/lib/` or `test/` is saved.
- **Custom agents.** `.kiro/agents/ghost-builder.json` builds one task at a time. It loads the steering files and the spec, and its hooks (in `tools/kiro-hook.mjs`) show the git status and the next open task at the start, run the unit tests after each write to `src/` or `test/`, and print the test totals when it stops (hook output is shown to the user; the agent runs `npm test` itself). It also starts the Chrome DevTools MCP server (`npx chrome-devtools-mcp`, headless) so it can open the page and read the console. `.kiro/agents/ghost-reviewer.json` is read-only: it may run only `git status --short`, `git diff` (without `--output`), `grep`, `npm test` and `node tools/smoke.mjs`, with no redirection, pipes or chaining, and it reads every new file that `git status` lists, and it reports `BLOCKING:` and `MINOR:` findings against the steering, the design rules and the task's requirement IDs. Run them with `kiro-cli chat --agent ghost-builder` (or `ghost-reviewer`); with `--no-interactive` add `--agent-engine v3`.
- **Run logs.** `docs/kiro-log/` keeps the raw output of the Kiro CLI runs.
- **Tools used.** Kiro CLI. The Kiro IDE, Kiro Web and Kiro Crew were not used; the project has no powers.

## Third-party parts

- **MediaPipe Tasks Vision** 0.10.21 (Apache-2.0) and its pose model are fetched from a CDN when a body is read; nothing is stored in this repository.
- **Fonts:** Barlow, Barlow Condensed and Spectral from Google Fonts (SIL Open Font License).
- **fast-check** (MIT), a dev dependency for the property tests only; the page never loads it.
- **Demo footage:** two clips filmed by the author, in `samples/`; no face is in the picture.

## Licence

[MIT](LICENSE)
