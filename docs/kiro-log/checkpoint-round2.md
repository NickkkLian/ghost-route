# Checkpoint, round 2 (task K7: P0-26, P1-19, P2-10)

Run in headless Chrome 159 on a desktop, against the working copy served by `tools/browser.mjs`, with the demo loaded (both clips, 6 holds, Body trace on, 3 moves). The one-off check scripts lived in a temporary folder and are not kept.

## Tests

| Command | Result |
|---|---|
| `npm test` | 319 tests, 319 pass, 0 fail, 0 skipped, 0 todo, about 0.36 s. 105 property tests named by requirement ID, 2 regression tests. |
| `node tools/smoke.mjs` | SMOKE PASSED, 114 checks. Run three times: before any change, after the 700 px fix and after the focus-ring fix. 0 console errors, 0 requests outside the server, Google Fonts and the pinned pose CDN. |

## Layout

Measured: page scroll to the side (`scrollWidth - innerWidth`), visible elements outside the window, buttons whose label is cut, and controls that overlap each other.

| Width × height | First run | Demo racing | Body trace and moves |
|---|---|---|---|
| 390 × 844 (phone) | 0 px sideways, nothing outside | 0 px sideways, nothing outside, page scrolls 551 px down | same |
| 700 × 900 | 0 px | **43 px sideways before the fix**, 0 px after | 40 px before, 0 px after |
| 1230 × 700 | 0 px | 0 px, page does not scroll | 0 px |
| 1440 × 900 | 0 px | 0 px, page does not scroll | 0 px |
| 1920 × 1080 | 0 px | 0 px, page does not scroll | 0 px |

- No button label is cut at any width. No two visible controls overlap at 700 px and wider. The only overlaps reported were the nudge sliders inside the closed "Ghost settings" panel (not drawn).
- At 390 px the moves rows pass under the pinned mini trace and transport while the page scrolls, as designed. At the bottom of the page the last row ends at 614 px and the pinned bar starts at 650 px, so nothing is hidden.
- With the Line up popover open at 390 px: 0 px sideways.

## Browser zoom at 1230 px

Emulated in two ways, because headless Chrome has no zoom menu:

1. Device pixel ratio, which is what page zoom does: the window stays 1230 × 800 device pixels and the CSS viewport becomes 1230 / z wide at pixel ratio z.
2. CSS `zoom` on the root element at 1230 × 800.

| Zoom | CSS viewport | Layout | Sideways scroll | Page scroll | Cut labels, overlaps |
|---|---|---|---|---|---|
| 80% | 1538 × 1000 | three columns | 0 px | 0 px | 0, 0 |
| 100% | 1230 × 800 | three columns | 0 px | 0 px | 0, 0 |
| 125% | 984 × 640 | two columns | 0 px | 0 px | 0, 0 |
| CSS zoom 0.8 and 1.25 | 1230 | | 0 px and 0 px | | |

## Text contrast (WCAG 2 formula)

Every token pair from DESIGN-DIRECTION §2.1, computed from the values in `styles.css` (`night-0 / night-1 / night-2`):

| Text | Ratio | Needs |
|---|---|---|
| `--chalk` | 17.43 / 16.10 / 14.23 | 4.5 |
| `--chalk-2` | 9.44 / 8.72 / 7.70 | 4.5 |
| `--chalk-3` | 6.60 / 6.10 / 5.39 | 4.5 |
| `--ecto` | 16.89 / 15.60 / 13.79 | 4.5 |
| `--ember` | 12.45 / 11.50 / 10.16 | 4.5 |
| `--alert` | 9.69 / 8.95 / 7.91 | 4.5 (used only as an icon fill) |
| `--line-strong` (border) | 4.13 / 3.81 / 3.37 | 3 |
| `--ink` on `--chalk` / `--ember` / `--ecto` / `--alert` | 17.10 / 12.22 / 16.57 / 9.50 | 4.5 |
| `--line` (divider only) | 1.60 / 1.48 / 1.30 | none, decorative |

All rendered text in the page, read from the DOM with each element's real colour, opacity and the background behind it, in five states (first run, demo racing, Body trace with moves, Line up open, route card view): 12 distinct pairs, lowest 6.10 (`--chalk-3` 14 px on `--night-1`), all at or above AA. No pair uses `--ember-deep` or `--ecto-deep` behind text. Text drawn on the canvas is not covered by this measurement.

## Quality gates (tech.md)

| Gate | Result |
|---|---|
| `npm test` passes | yes, 319 of 319 |
| No console errors loading, playing two clips, running pose | 0 errors in smoke (includes the live pose run) and 0 errors or warnings in the layout run |
| Text contrast AA | yes, lowest 6.10 |
| 390, 1230, 1440 px with demo and all holds, no sideways scroll | yes, 0 px (also 700 and 1920 after the fix) |
| Zoom 80% and 125% at 1230 px | yes, 0 px sideways, emulated as above |
| Saved video: fonts, 30 fps, safe area | VP9 WebM, 810 frames in 26.97 s = 30.0 fps (`ffprobe`), no sound track; a frame at 8 s shows the clock in Barlow Condensed in the top-left plate, the gauge at the right and the wordmark in the bottom-left, all inside the safe area |
| Reduced motion | smoke: paused picture changes 0 pixels in 1.5 s, Lights switch at once; `stage.js` skips draw-on, breathing, chip fade and pulse, fall slide and ping, and trail drift when `LOOK.reducedMotion` is set |

## Other checks

- Keyboard, 1440 px: 22 Tab stops in the order header, height trace, transport, right column. No positive tab index (smoke). Every stop now shows the 2 px ember ring; arrow keys on the trace and `,` `.` frame steps pass in smoke.
- Sub-folder: serving the parent folder and opening `ghost-route/index.html`, the demo race starts 215 ms after the press, 6 holds, 3 moves, 0 console errors, 0 failed requests.
- Live link (the address in README): the page answers 200, the demo race starts 922 ms after the press, 6 holds, 3 moves, 0 console errors, 0 failed requests. The live files match commit `8df6b19` (round 2, K2), so the K3 to K7 changes are not live yet.
- Stage speed during the race: the main clip is drawn 120 times a second (two draws per frame), and the clips play 8.00 s in 8.00 s. The demo clips are 720 × 1280, not 1080p.
- Paths in `index.html` are all relative; the only outside addresses in the code are Google Fonts, the jsDelivr MediaPipe package and the MediaPipe model file on `storage.googleapis.com`.

## Fixed in this run

- `styles.css`: from 700 to 899 px the transport row was one line wider than the window, so the page scrolled 43 px sideways and "Body trace" was off-screen. The row now wraps; the switches take a second line.
- `styles.css`: the height trace's focus ring rule used `.trace`, but the canvas has `id="trace"`, so the trace showed the browser's thin blue ring. The rule now uses `#trace`, and the ring is drawn inside (offset −2 px) because the frame around it clips anything outside.

## Not fixed, not checked

- P2-6 (joint-angle strip) and P2-9 ("Follow the camera") wait for the owner's decision (measured reasons in tasks.md), so P2-10 cannot be ticked.
- The live site serves `8df6b19`; it updates when the runner pushes.
- The saved video is the stage's on-screen size (423 × 752 at a 1440 × 900 window). No requirement sets a size; a fixed export size would be a new spec item.
- Near 0 s the playhead line crosses the "You" legend at the top of the height trace.
- Not checked here: sound by ear, playback of the saved file in VLC, the operating system's own reduce-motion switch (emulated with `prefers-reduced-motion` instead), real browser zoom (emulated), two 1080p clips on a laptop (R-P0-3.5), Safari and Firefox.
