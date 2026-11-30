---
inclusion: always
---

# Tech constraints

## Stack
- Plain HTML, CSS and JavaScript (ES modules). No framework, no bundler, no build step. The folder as it is can be dragged onto a static host.
- Browser APIs: `<video>`, `<canvas>` 2D, `requestVideoFrameCallback` (fall back to `requestAnimationFrame`), `URL.createObjectURL`, `canvas.captureStream()` with `MediaRecorder`, `localStorage`, Web Audio API.
- **MediaPipe Tasks Vision** from its official CDN (https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.x/wasm) for pose estimation. Apache-2.0 licensed, runs on-device. Licence noted in README.
- **Google Fonts** via link tag: Barlow, Barlow Condensed, Spectral (SIL OFL 1.1). Self-host option considered for offline use.
- Target browser: current desktop Chrome at 1280 to 1920 wide (demo recorded there). Stays usable on phone portrait. Safari and Firefox: works if cheap, not required.
- Tests: Node's built-in test runner (`node --test`). The only npm package is `fast-check` as a dev dependency for property tests; `package.json` has `"type": "module"`, the scripts and that one dev dependency, and `package-lock.json` pins it. The site needs no install.

## Hard rules
- All image maths lives in `src/lib/` as pure functions with no DOM access (take plain arrays like `Uint8ClampedArray`, width, height; return plain data). Testable in Node.
- DOM and canvas code lives in `src/ui/` and only calls the pure functions.
- Videos never leave the device. No `fetch` to any outside URL except the MediaPipe CDN and Google Fonts. No third-party scripts beyond those.
- Work on a downscaled copy for detection (longest side 640 px for region growing, 180 × 320 for figure masks) and scale results back up for drawing.
- Never block the page for more than about 100 ms on the main thread. Pose runs per-frame but is fast enough (<15 ms per frame at 180 × 320).
- Every function in `src/lib/` gets a unit test in `test/` for its main behaviour and one failure case.
- Errors shown to the user are plain sentences. Never show a stack trace, an error code or a raw exception message on screen.
- **The canvas waits for fonts** before drawing text or recording. `await document.fonts.load()` for each font used on the stage.

## Algorithms
- **Hold outline from a tap:** colour region growing (BFS flood fill, perceptual distance in Lab or weighted RGB, max radius limit), trace border, simplify with Ramer-Douglas-Peucker. A tolerance slider lets the user fix a bad outline. **Colour clustering:** when a colour is tapped, find all similar holds on the wall at once.
- **Camera is assumed fixed** (tripod or leaned phone). Holds stay where tapped. Optional block matching (SAD in search window) tracks holds through slight camera movement (P2 scope).
- **Ghost figure:** cut out from the second clip using a wall plate (per-pixel median of 9 frames) and per-frame figure mask (colour distance from plate, morphology). Draw as a hollow figure of pale green light (ecto) in Lights out mode. Fallback: whole-frame 35% blend when camera moves.
- **Lights out:** dim and cool the gym (`saturation`, `multiply` blends), redraw holds at filmed colour inside their outlines.
- **Zoom to the route:** stage shows only the rectangle around all holds and both figures' paths, padded 12% (approved scope addition).
- **Body trace:** MediaPipe Pose Landmarker detects 33 landmarks per frame. Draw skeleton (body landmarks only, no face), trail from hips. Fallback: background-subtraction silhouette centroid when pose fails.
- **Beta breakdown:** detect contact when a wrist or ankle landmark is within tolerance of a hold outline. Build move list with timings. Compare both attempts to find hesitation and time loss.
- **Race maths:** compare heights (highest point of each body) at the same elapsed time. Gap in seconds when possible, otherwise height share.
- **Export video:** record `canvas.captureStream(30)` with `MediaRecorder` (`video/webm`), silent. Export route card as PNG with `toBlob`. Export ghost file as JSON (pose track, hold outlines, timings, no video pixels).

## Quality gates
- `npm test` must pass before any task is marked done.
- No console errors when loading the page, playing two clips, or running pose.
- Text contrast meets WCAG AA (all pairs in DESIGN-DIRECTION §2.1).
- Layout works at 390 px (phone portrait), 1230 px and 1440 px (desktop) without horizontal scroll, with demo clips loaded and all holds tapped.
- Browser zoom 80% and 125% works at 1230 px wide.
- Exported video: correct fonts, 30 fps, nothing outside safe area.
- `prefers-reduced-motion: reduce` respected (no draw-on, no breathing, no drifting trail, no chip pulse, no ring ping).

## Deployment
Static files only. Works on Netlify Drop, Cloudflare Pages, GitHub Pages, or Vercel without configuration. Paths in `index.html` are relative so the site works from a sub-folder (GitHub Pages).
