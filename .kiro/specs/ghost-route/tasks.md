# Implementation Plan: Ghost Route v2

**Priority order:** P0 must be working and deployed before any P1 task starts. P1 must be complete before any P2 task starts. Mark a task done only when `npm test` passes, the page loads with no console errors, and the manual checks for that task pass.

**Task size:** Each task is small enough to finish and check in one run. Pure functions are tested (tests written first). Tasks are grouped by feature but ordered to minimize blocking.

---

## P0: Core Experience (must ship for the demo)

### Foundation

- [x] **P0-1. Project skeleton** (DONE)
  - Already exists: `index.html`, `styles.css`, `package.json`, `src/main.js`, folder structure.
  - _Requirements: R-P0-8.1_

- [x] **P0-2. Design tokens and layout grid**
  - Replace CSS tokens in `styles.css` with those from DESIGN-DIRECTION §2.1 (colours, spacing, radii).
  - Add font links from §2.2 (Barlow, Barlow Condensed, Spectral).
  - Write three CSS grid layouts: desktop (§3.1), narrower (§3.2), phone (§3.2).
  - Create `src/ui/look.js` that reads tokens into `LOOK` object.
  - Manual check: at 1440 px, 1230 px, 390 px with placeholder divs, layout matches the mock (no horizontal scroll, columns fill the window).
  - _Requirements: R-P0-8.4, R-P0-8.5, R-P0-8.6, R-P0-8.7, R-P0-8.9_

- [x] **P0-3. Load and play main clip**
  - Write `src/ui/player.js`: load(file, which), play, pause, seek, setSpeed.
  - Write `src/ui/stage.js`: init, setClips, draw (draws video frame only, no glows yet).
  - Wire "Load your own video" button to player.load, show first frame on stage.
  - Add transport controls (Play, time display, speed buttons 0.25×, 0.5×, 1×, 2×).
  - Manual check: load a clip, play, pause, scrub, change speed. No console errors.
  - _Requirements: R-P0-1.2, R-P0-3.1, R-P0-3.3_

- [x] **P0-4. First-run screen with demo state**
  - Create `samples/demo-holds.json` and `samples/demo-pose.json` (owner provides demo clips).
  - Show first-run plate on page load: promise, "Watch the demo climb" (primary), "Load your own video" (secondary).
  - Wire "Watch the demo climb" to load both demo clips, holds, start markers.
  - Manual check: press button, demo loads ready to play.
  - _Requirements: R-P0-1.1, R-P0-1.6_

### Route Lens

- [x] **P0-5. Region growing and outline (tests first)**
  - Write `test/region.test.js` with cases: solid square found, stops at maxRadius, tolerance 0, seed outside, noisy square.
  - Write `src/lib/region.js` until tests pass.
  - Write `test/outline.test.js` with cases: square mask gives 4-corner polygon, empty mask, two blobs.
  - Write `src/lib/outline.js` until tests pass.
  - Run `npm test`, confirm all pass.
  - _Requirements: R-P0-2.1, R-P0-2.2_

- [x] **P0-6. Colour clustering (tests first)**
  - Write `test/colour-cluster.test.js` with cases: finds 3 red blobs, ignores tiny, returns at most 20.
  - Write `src/lib/colour-cluster.js` until tests pass.
  - Write `test/holds.test.js` with cases: add, remove, replace, serialise/parse, parse garbage.
  - Write `src/lib/holds.js` until tests pass.
  - Run `npm test`, confirm all pass.
  - _Requirements: R-P0-2.1, R-P0-2.7_

- [x] **P0-7. Tap a hold, see the colour cluster glow**
  - Write `src/ui/taps.js`: converts pointer events to frame coords, calls growRegion, findColourClusters, maskToOutline, emits onTap.
  - In `stage.js`: draw hold outlines with under-line, bloom, core (DESIGN-DIRECTION §4.4), no breathing yet.
  - Add "Tap holds" switch button, wire to taps.
  - Wire holds change to localStorage save.
  - Manual check: tap a yellow hold, all yellow holds light up, tap a hold to remove it.
  - _Requirements: R-P0-2.1, R-P0-2.4, R-P0-2.5, R-P0-2.7_

- [x] **P0-8. Hold outline polish**
  - Add hold numbers (plate, Barlow Condensed 600 16u, top-left of outline), shown in Route Lens mode only.
  - Add "How much colour to include" slider, redraws within 300 ms.
  - Add "Clear all holds" with confirmation, "Redo this hold" (select, tap new point).
  - Draw dashed amber outline when area > 4% of frame, show message.
  - Manual check: change tolerance, redo a hold, clear all. Numbers show.
  - _Requirements: R-P0-2.3, R-P0-2.6, R-P0-2.8, R-P0-2.9, R-P0-2.10, R-P0-2.11_

- [x] **P0-9. Hold breathing animation**
  - In `stage.js` draw loop: bloom shadowBlur oscillates 10u to 16u, alpha 0.45 to 0.65, sine wave period 3.2 s, each hold offset by `(hold.id * 0.37) % 1`.
  - Manual check: holds flicker like candles, not in unison.
  - _Requirements: R-P0-2.1 (implicit: hold glow specification)_

### Lights Out

- [x] **P0-10. Lights out blend (tests first)**
  - Write `test/wallplate.test.js` with case: median of 3 frames with moving object removes object.
  - Write `src/lib/wallplate.js` until tests pass.
  - Run `npm test`, confirm pass.
  - _Requirements: R-P0-5.1_

- [x] **P0-11. Lights out on stage**
  - In `stage.js`: add lightsOut state, draw Lights grade (saturation, multiply) and redraw holds at filmed colour inside outlines (DESIGN-DIRECTION §4.2).
  - Add "Lights out" switch button, animates over 600 ms.
  - Lights auto on while tapping, auto out while playing (manual override holds for session).
  - Manual check: Lights out dims the gym, holds keep true colour, Lights on returns to filmed.
  - _Requirements: R-P0-5.1, R-P0-5.3, R-P0-5.4, R-P0-5.5_

### Ghost Race

- [x] **P0-12. Ghost time mapping (tests first)**
  - Write `test/timemap.test.js` with cases: at start, middle, before start (visible/hidden), after end (hold/fade), speed ratio 2.
  - Write `src/lib/timemap.js` until tests pass.
  - Run `npm test`, confirm pass.
  - _Requirements: R-P0-4.5_

- [x] **P0-13. Figure mask and ghost figure (tests first)**
  - Write `test/figuremask.test.js` with cases: identical frame/plate gives zero mask, changed pixel gives mask at that pixel.
  - Write `src/lib/figuremask.js` until tests pass.
  - Run `npm test`, confirm pass.
  - _Requirements: R-P0-4.1_

- [x] **P0-14. Load ghost clip and draw ghost figure**
  - In `player.js`: add ghost video, sync logic (correct drift > 0.08 s, set playbackRate = speed * speedRatio).
  - Add "Load an earlier attempt" button, wire to player.load(file, 'ghost').
  - In `stage.js`: when ghost loaded, build wall plate (show progress "Reading the wall: n of 9 frames."), compute figure mask per frame, draw ghost figure (Lights on: cold shade; Lights out: hollow light with rim + aura) as specified in DESIGN-DIRECTION §4.3.
  - Fallback: if mask > 25% of frame, use whole-frame 35% blend, show message.
  - Manual check: load ghost, it plays synced, figure mask cuts out the climber, Lights out shows hollow ecto figure.
  - _Requirements: R-P0-1.3, R-P0-4.1, R-P0-4.2, R-P0-5.2_

- [x] **P0-15. Ghost start markers and Line up popover**
  - Add "Line up" popover from ghost chip: two rows with "Set to now" and ±0.1 s steppers.
  - Wire to player.setStart(which), store mainStart and ghostStart in session state.
  - Ghost plays at time computed by timemap.ghostTimeAt().
  - Manual check: set start markers, ghost syncs to main clip at those times.
  - _Requirements: R-P0-4.3, R-P0-4.4, R-P0-4.5_

- [x] **P0-16. Ghost opacity, nudge, fade controls**
  - Add "Ghost strength" slider (0.3 to 0.9, default 0.62), applies to ghost figure alpha.
  - Add nudge sliders: "Left/right", "Up/down", "Size" (apply to ghost video transform).
  - Add switches: "Show ghost before the start", "Fade ghost at the end" (fade over 1.2 s).
  - Wire "Swap" button to player.swap().
  - Manual check: change strength, nudge ghost, swap clips.
  - _Requirements: R-P0-4.6, R-P0-4.7, R-P0-4.9, R-P0-4.10, R-P0-4.11_

- [x] **P0-17. Ghost fall animation**
  - When ghost reaches last frame: slide figure down 24u, fade to 0 over 900 ms (ease-in).
  - Draw fall marker at last position: ring, line down, dotted level line to gauge, caption plate "your ghost fell here, m:ss.t, n% of the climb" (DESIGN-DIRECTION §4.9).
  - Ring ping animation on entrance: second ring grows 10u to 28u, fades 0.8 to 0 over 600 ms.
  - Manual check: ghost falls, marker appears, caption reads correctly.
  - _Requirements: R-P0-4.8_

### Race Clock and Height

- [x] **P0-18. Race maths (tests first)**
  - Write `test/race.test.js` with cases: you ahead returns positive gap, ghost ahead negative, level within 0.15 s.
  - Write `src/lib/race.js` (computeGap from height paths) until tests pass.
  - Run `npm test`, confirm pass.
  - _Requirements: R-P0-6.3_

- [x] **P0-19. Race clock and gap chip on stage**
  - In `stage.js`: draw plate (top-left safe area), time in Barlow Condensed 600 56u with tabular-nums and character cells.
  - Draw gap chip under time: filled ember when ahead, ecto when behind, chalk border when level, triangle up/down, text "n.n s ahead" / "behind" / "Level" (DESIGN-DIRECTION §4.8).
  - Compute gap per frame from race.computeGap(yourPath, ghostPath, mainTime).
  - Leader change: hold 0.3 s before updating, cross-fade colour 180 ms, pulse scale 1 → 1.08 → 1 over 220 ms, update at most once a second.
  - When ghost falls: chip shows "Ghost fell at m:ss.t", filled ember, no triangle.
  - Manual check: clock updates every frame, gap shows correct leader, chip animates on change.
  - _Requirements: R-P0-6.1, R-P0-6.2, R-P0-6.3, R-P0-6.4, R-P0-6.5_

- [x] **P0-20. Height gauge on stage**
  - In `stage.js`: draw vertical line at right safe area (1.5u chalk alpha 0.35) from start hold to top hold, 5u ticks at each hold (alpha 0.5).
  - Draw ember and ecto markers (12u filled triangles, 1u ink outline / 2u ecto outline) at each climber's height.
  - Markers move 25% toward target each frame (smooth motion).
  - Ghost's marker stays at fall height after fall.
  - Manual check: markers move up the gauge, ghost marker stops at fall.
  - _Requirements: R-P0-6.6, R-P0-6.7, R-P0-6.8_

### Export and Polish

- [x] **P0-21. Save video**
  - Write `src/ui/recorder.js`: startSaveVideo(stage, player, onProgress).
  - Await document.fonts.load() for all stage fonts before recording.
  - Rewind to start marker, `canvas.captureStream(30)`, `MediaRecorder` with `video/webm;codecs=vp9`, play once, collect chunks, download.
  - While recording: button shows "Saving, n of m seconds" with progress bar filling, "Cancel" button stops and discards.
  - Draw wordmark (`logo.svg` 150u wide, 70% opacity) in bottom-left safe area of saved video only.
  - On done: button shows check for 1.4 s, then "Save again". Status line: "Saved ghost-route-replay-YYYYMMDD-HHMM.webm, n MB, to your downloads."
  - Fallback: if MediaRecorder not supported, show "This browser can't save video. Use your computer's screen recorder on the picture instead."
  - Manual check: save video, plays in VLC with correct fonts, wordmark present, 30 fps.
  - _Requirements: R-P0-7.1, R-P0-7.2, R-P0-7.3, R-P0-7.4, R-P0-7.5, R-P0-7.6, R-P0-7.7_

- [x] **P0-22. Zoom to route**
  - In `stage.js`: when holds and pose tracks exist, compute bbox around all holds and both paths, padded 12%.
  - Set stage source rectangle to bbox, animate over 400 ms (glide easing).
  - Add "Whole picture" switch to toggle, animates back to full frame.
  - Saved video and route card always use full frame.
  - Manual check: zoom shows only the route area at 1.7× for demo clips, animates smoothly.
  - _Requirements: R-P0-3.6, R-P0-3.7_

- [x] **P0-23. Error handling and messages**
  - Wrap player.load in try/catch, show "This video could not be opened. Try an .mp4 file saved from your phone." on error, keep previous state.
  - Wrap localStorage in try/catch, fail silently if blocked.
  - In taps.js: if region area < 20 px, show "That spot is too small or too mixed. Try the middle of a hold.", add nothing.
  - Write `src/ui/controls.js` with TEXT object holding all user-facing strings (plain words, no jargon from DESIGN-DIRECTION §8.10).
  - Status line updates with aria-live="polite".
  - Manual check: load bad file, tap tiny spot, messages show, no stack traces.
  - _Requirements: R-P0-1.4, R-P0-2.5, R-P0-8.3_

- [x] **P0-24. Keyboard and accessibility**
  - Set tabindex on all controls in visual order.
  - Add focus outline: `outline: 2px solid var(--ember); outline-offset: 2px`.
  - Comma/period keys step frame back/forward 1/30 s (add buttons too).
  - Manual check: Tab through controls, focus visible, comma/period step frames.
  - _Requirements: R-P0-8.10_

- [x] **P0-25. Reduced motion**
  - Check `prefers-reduced-motion: reduce` at startup.
  - If true: no hold draw-on, breathing fixed at 13u / 0.55, Lights instant, no chip pulse, no ring ping, ghost slide disabled (fade only).
  - Trails, charge, clock stay (they are information).
  - Manual check: enable reduced motion in OS, reload, animations disabled as listed.
  - _Requirements: R-P0-8.8_

- [x] **P0-26. P0 checkpoint and deploy**
  - Run `npm test`, all pass.
  - Manual checks: load demo clips, tap 5 holds, play with ghost, Lights out, scrub, save video.
  - Check layout at 390 px, 1230 px, 1440 px (no horizontal scroll).
  - Check browser zoom 80% and 125% at 1230 px.
  - Check text contrast (all pairs in DESIGN-DIRECTION §2.1) with a colour contrast tool.
  - No console errors.
  - Write README.md: one-line description, live link placeholder, how to run (`npx serve` or `open index.html`), manual check list, "Built with Kiro" section, link to MIT LICENSE.
  - Confirm all paths in index.html are relative (works from sub-folder).
  - Commit: "P0 complete: Route Lens, Ghost Race, Lights out, race clock, save video"
  - Deploy to Netlify Drop or GitHub Pages, test live link.
  - _Requirements: R-P0-8.1, R-P0-8.2, R-P0-8.3, R-P0-8.11_
    - Checked in K7 (numbers in `docs/kiro-log/checkpoint-round2.md`): `npm test` 319 of 319 pass; `node tools/smoke.mjs` SMOKE PASSED, 114 checks; 0 px sideways scroll at 390, 700, 1230, 1440 and 1920 px with the demo and its 6 holds (700 px fixed in this run, it scrolled 43 px); zoom 80/100/125% at 1230 px emulated by device pixel ratio and by CSS zoom, 0 px; lowest text contrast 6.10; demo from a sub-folder and on the live link: race starts, 0 console errors, 0 failed requests (the live site serves commit `8df6b19`).

**→ P0 is now working and deployed. P1 tasks may start.**

---

## P1: Complete Experience

### Body Trace

- [x] **P1-1. MediaPipe Pose wrapper**
  - Write `src/ui/pose.js`: init() loads from CDN, detectFrame(video, timestamp) returns {landmarks} or null.
  - Runs on 180×320 downscaled copy.
  - Add "Body trace" switch button, calls pose.init() first time, shows "Finding your body in the video. This runs on your device."
  - Manual check: switch on, MediaPipe loads from CDN, landmarks detected.
  - _Requirements: R-P1-1.1, R-P1-1.2_

- [x] **P1-2. Draw skeleton**
  - In `stage.js`: when Body Trace on and poseTrack exists, draw skeleton (body landmarks only: 11..16, 23..28) with your bones (2.5u solid ember, 4.5u under-line), ghost bones (1.5u dashed ecto), wrists/ankles (circles), hip centre (filled + ring) as specified in DESIGN-DIRECTION §4.5.
  - Skip bone if either end visibility < 0.5.
  - Manual check: skeletons draw on both climbers, ghost is dashed, bones skip when occluded.
  - _Requirements: R-P1-1.2, R-P1-1.3, R-P1-1.4, R-P1-1.5_

- [x] **P1-3. Draw trails**
  - In `stage.js`: track hip centre per frame, smooth with `p = 0.35 * new + 0.65 * p`.
  - Draw fresh trail (last 1.2 s): width 10u to 2u, alpha `(1 - age / 1.2) ^ 1.6`, colour white to ember/ecto by 0.3 s, shadowBlur 12u on first 0.3 s.
  - Draw old trail (whole climb): you 1.5u solid ember alpha 0.35, ghost 2u dotted ecto alpha 0.28.
  - Ghost trail drifts: shift perpendicular by `2.5u * (age / 1.2) * sin(2π * (1.1 * age + 0.15 * i))`.
  - Manual check: trails follow hips, fade over time, ghost trail drifts sideways, your trail stays clean.
  - _Requirements: R-P1-1.6, R-P1-1.7_

- [x] **P1-4. Pose fallback**
  - After 3 s of play: if landmarks found on < 70% of frames, fall back to background-subtraction silhouette centroid (simple: threshold |frame - plate| > 40, find centroid of mask).
  - Show "Body trace is using a simpler method on this clip."
  - Switch off: hide skeleton and trails on both clips.
  - Manual check: on a clip where pose fails, fallback trail appears, message shows. Switch off hides all.
  - _Requirements: R-P1-1.8, R-P1-1.9_

### Beta Breakdown

- [x] **P1-5. Contact detection (tests first)**
  - Write `test/contact.test.js` with cases: wrist within 0.08 of hold outline returns contact, outside returns null.
  - Write `src/lib/contact.js` until tests pass.
  - Write `test/hesitation.test.js` with case: 3 moves on same hold totalling 2.1 s returns 2.1 for that hold.
  - Write `src/lib/hesitation.js` until tests pass.
  - Run `npm test`, confirm pass.
  - _Requirements: R-P1-2.1_

- [x] **P1-6. Build move list**
  - In `src/main.js`: on each frame while Body Trace on, call contact.detectContact(landmarks, holds).
  - If new contact: append move to moveList {id, frame, time, limb, holdId}.
  - After both clips finish: compute yourTime and ghostTime per move, gap = yourTime - ghostTime (positive = you faster).
  - Compute hesitation.computeHesitation(moveList) for each clip.
  - Manual check: after a race, moveList has N moves, each with gap.
  - _Requirements: R-P1-2.1, R-P1-2.8_

- [x] **P1-7. Moves list in right column**
  - In controls.js: build moves block in right column: "Moves" title, one 36 px row per move (number, "Right hand to hold 4", gap "+3.4 s" in ember or "−1.2 s" in ecto, gap bar).
  - Gap bar: 6 px track with centre tick, bar grows right (ember) or left (ecto), largest gap fills half track.
  - Mark row with largest loss with 3 px ecto bar at left edge.
  - Row hover/focus: background `--night-2`. Click or Enter: seek to move, select hold.
  - Manual check: moves list shows, largest loss marked, click row seeks to that move.
  - _Requirements: R-P1-2.2, R-P1-2.3, R-P1-2.4, R-P1-2.5, R-P1-2.6_

- [x] **P1-8. Hesitation light and renumber holds**
  - In `stage.js`: draw hesitation light inside each hold: fill with colour of whoever waited longer, alpha `min(0.34, 0.06 + 0.07 * seconds)`, screen composite.
  - On hover or select: show time ("2.1 s") in Barlow Condensed 600 16u on plate beside hold.
  - Renumber holds in reach order (from moveList first contact).
  - Manual check: holds with hesitation glow, hover shows time, numbers match reach order.
  - _Requirements: R-P1-2.8, R-P1-2.9, R-P1-2.10_

- [x] **P1-9. Hold charge animation**
  - In `stage.js`: when a hand/foot lands on a hold, charge animation: core and bloom take that climber's colour (ember or ecto), core width 3u, bloom 24u, return to idle as `idle + (peak - idle) * exp(-t / 600 ms)`.
  - Manual check: hold flares in correct colour when touched, decays back.
  - _Requirements: R-P0-2.1 (implicit: hold glow specification), R-P1-2.1_

### Height Trace

- [x] **P1-10. Height trace canvas**
  - Write `src/ui/trace.js`: init(canvas), setData(yourPath, ghostPath, holds, moves), setPlayhead(time, yourHeight, ghostHeight), on('seek', callback).
  - Draw as specified in DESIGN-DIRECTION §3.1 (height trace section): vertical axis 0% to 100% with 8% free above/below, horizontal axis seconds with 5 s ticks, hold rows (1 px lines + 8 px colour dots), legend (ember line "You", dotted ecto "Ghost").
  - Draw your line (2 px solid ember, smoothed 0.3 s moving average) and ghost line (2 px dotted ecto).
  - Fill between with colour of whoever is higher, 10% opacity.
  - Draw playhead (1 px chalk, 9 px square handle, time label, 6 px dots on lines).
  - Click or drag anywhere seeks to that time.
  - Manual check: trace draws both lines, playhead follows, click seeks.
  - _Requirements: R-P1-3.1, R-P1-3.2, R-P1-3.3, R-P1-3.4, R-P1-3.5, R-P1-3.6, R-P1-3.7, R-P1-3.9, R-P1-3.10_

- [x] **P1-11. Trace keyboard control and move marks**
  - Add `role="slider"`, `aria-valuetext="n.n seconds, you are n.n s ahead"` to trace.
  - Arrow keys move 0.1 s, Shift + arrow 1 s.
  - Draw move marks: 6 px dots on each line at each contact, filled for hands, ring for feet. Selected move's dot 10 px with 1 px chalk ring.
  - Draw ghost fall: line ends in 8 px ring, 40 px line down fading, label "fell here, m:ss.t" in Spectral italic 14 px ecto.
  - Manual check: arrow keys work, move marks show, ghost fall marker appears.
  - _Requirements: R-P1-3.8, R-P1-3.11, R-P1-2.7_

### Route Card

- [x] **P1-12. Route card generation**
  - In `recorder.js`: add startSaveRouteCard(stage, holds, moves, result).
  - Await document.fonts.load().
  - Create offscreen 1080×1920 canvas.
  - Find frame where climber is highest.
  - Draw: frame (Lights out), all holds with hesitation, both old trails complete, fall marker, your rim (no clock, no gauge).
  - Draw gradient rgba(8,11,13,0) to 0.94 in bottom 600 px.
  - Draw wordmark (`logo.svg` 220 px, top-left 64 px in), result line (Spectral italic 500 64 px), three stats (Barlow Condensed 600 88 px values, Barlow 500 28 px labels, 56 px apart), date + "Made with Ghost Route" (Barlow 400 24 px chalk-3).
  - `toBlob()` → PNG, download as `ghost-route-card-YYYYMMDD-HHMM.png`.
  - Manual check: saved card has correct layout, fonts, stats match the climb.
  - _Requirements: R-P1-4.2, R-P1-4.3, R-P1-4.4, R-P1-4.5, R-P1-4.6_

- [x] **P1-13. Route card preview and view**
  - In right column: add route card block with live preview (9:16, up to 360 px tall, never wider than 55% of column), "Save route card" (secondary).
  - Click preview: stage cross-fades to show poster in same 9:16 footprint over 400 ms (View Transitions where supported, otherwise swap at once).
  - Add "Back to the climb" button, returns to stage view, cross-fade 400 ms.
  - Manual check: preview updates live, click shows poster on stage, back returns.
  - _Requirements: R-P1-4.1, R-P1-4.7, R-P1-4.8_

### Compare Modes

- [x] **P1-14. Side-by-side mode**
  - Add "Ghost / Side by side" toggle in header.
  - When "Side by side": stage shows both clips at half width (or stacked on phone portrait), synced by start markers, same glows, trails, skeletons on both.
  - Frame step buttons (comma/period keys + buttons) work in both modes.
  - Switch back to "Ghost" returns to overlay.
  - Manual check: toggle to side by side, both clips play synced, frame step works, toggle back.
  - _Requirements: R-P1-5.1, R-P1-5.2, R-P1-5.3, R-P1-5.4_

### Echo and Ghost File

- [x] **P1-15. Echo trail**
  - While Body Trace on: draw last 1 s of climber's silhouette (from figure mask) fading behind them, alpha `(1 - age) ^ 1.4`, screen composite at 18%.
  - Manual check: recent silhouette fades behind the climber.
  - _Requirements: R-P1-6.1_

- [x] **P1-16. Strobe still for route card**
  - For route card only: composite 6 to 10 evenly spaced body positions (every n / 7 frames from start to end) on empty wall, each at 35% opacity.
  - Manual check: saved route card shows multiple body positions on the wall.
  - _Requirements: R-P1-6.2_

- [x] **P1-17. Ghost file export and import (tests first)**
  - Write `test/ghostfile.test.js` with cases: serialise then parse returns same data, parse of old version returns null.
  - Write `src/lib/ghostfile.js` until tests pass.
  - Run `npm test`, confirm pass.
  - _Requirements: R-P1-7.1, R-P1-7.2_

- [x] **P1-18. Ghost file UI**
  - Add "Export ghost file" button: serialises pose track (array of {t, landmarks} for frames with pose), hold outlines (as fractions), start marker, timings to JSON, downloads `ghost-route-ghost-YYYYMMDD-HHMM.json`. No video pixels, no file name.
  - Add "Load ghost file" button: parses JSON, draws ghost as skeleton-only (no video, no mask, just ecto skeleton + trail), syncs by start markers.
  - On parse fail: show "This ghost file could not be read. It may be from a different version.", keep previous state.
  - On load: show "Racing a ghost file from [date]. No video, skeleton only."
  - Manual check: export, then import in a new session, ghost skeleton appears and races.
  - _Requirements: R-P1-7.1, R-P1-7.2, R-P1-7.3, R-P1-7.4, R-P1-7.5_

- [ ] **P1-19. P1 checkpoint**
  - Run `npm test`, all pass.
  - Manual checks: Body trace on, skeletons and trails draw, moves list populates, click move seeks, trace scrubber works, save route card, side-by-side mode, export/import ghost file.
  - Check layout at 390 px, 1230 px, 1440 px. Browser zoom 80% and 125%.
  - No console errors.
  - Commit: "P1 complete: Body Trace, Beta Breakdown, height trace, route card, compare modes, ghost file"
  - Deploy, test live link.
  - _Requirements: (all P1)_
    - Checked in K7 (numbers in `docs/kiro-log/checkpoint-round2.md`): `npm test` 319 of 319 pass; `node tools/smoke.mjs` SMOKE PASSED, 114 checks (skeletons, trails, moves, seek from a move, trace keys, route card PNG 1080 × 1920, side by side, ghost file round trip); layout and zoom as in P0-26, 0 px sideways; 0 console errors or warnings; live link races the demo with 3 moves. The trace's focus ring was the browser default (selector `.trace` never matched) and is fixed.

**→ P1 is now complete. P2 tasks may start.**

---

## P2: Polish

### Sound

- [x] **P2-1. Web Audio setup**
  - Write `src/ui/sound.js`: init() creates AudioContext, master gain 0.8, DynamicsCompressorNode (threshold −18 dB, ratio 4, attack 5 ms, release 250 ms).
  - Add "Sound off" switch button (off by default), calls sound.init() on first switch on.
  - playRoomTone(), stopRoomTone(): sines at 55 Hz and 55.6 Hz, triangle at 110 Hz, low-pass 220 Hz, gain 0.10, cutoff drifts 180 ↔ 260 Hz at 0.08 Hz. In Lights out add white noise band-pass 900 Hz, gain 0.015.
  - Manual check: switch Sound on, room tone plays (low hum), Lights out adds noise.
  - _Requirements: R-P2-1.1, R-P2-1.9, R-P2-1.10_
    - Checked after the review fix: `npm test`: 251 tests, 251 pass (every function in `src/lib/soundcues.js` now has a fast-check property, R-P2-1.1, 1.2, 1.3, 1.4, 1.7, 1.8; touches take their pitch from your own height path also with one clip; the chord plays on the first hand on the highest hold); `node tools/smoke.mjs`: SMOKE PASSED, 90 checks, including the race itself ringing cues at 2 different ladder notes. Not checked by ear, and not run with a single clip.

- [x] **P2-2. Touch and overtake sounds**
  - playTouch(height, who): ladder = `[220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33]`, note = `round(heightFraction * 7)`. You: sine at note × 2 (gain 0.18) + note × 5.52 (gain 0.05), exponential decay 900 ms. Ghost: sine at note × 1 (gain 0.08), low-pass 1200 Hz, 90 ms delay with 0.3 feedback.
  - playOvertake(who): white noise band-pass Q 1.2, 0.6 s. You take lead: 300 → 2400 Hz, peak gain 0.22. Ghost takes it: 2400 → 300 Hz, peak gain 0.16.
  - Wire: on new contact, call sound.playTouch(). On leader change, call sound.playOvertake().
  - Manual check: hand touches hold, bell rings (you high, ghost low echoed). Leader changes, whoosh plays.
  - _Requirements: R-P2-1.2, R-P2-1.3, R-P2-1.4_
    - Checked after the review fix: `npm test`: 251 tests, 251 pass (every function in `src/lib/soundcues.js` now has a fast-check property, R-P2-1.1, 1.2, 1.3, 1.4, 1.7, 1.8; touches take their pitch from your own height path also with one clip; the chord plays on the first hand on the highest hold); `node tools/smoke.mjs`: SMOKE PASSED, 90 checks, including the race itself ringing cues at 2 different ladder notes. Not checked by ear, and not run with a single clip.

- [x] **P2-3. Fall, lights, hold found, top sounds**
  - playFall(): sine gliding 220 → 55 Hz over 700 ms, gain 0.2 → 0. At +650 ms white noise low-pass 120 Hz, gain 0.25, 80 ms decay.
  - playLights(): white noise low-pass sweeping 2000 → 200 Hz over 600 ms, gain 0.12 → 0; sine 80 → 40 Hz over 500 ms, gain 0.18 → 0.
  - playHoldFound(height): triangle at 1320 Hz, attack 3 ms, decay 60 ms, gain 0.10. When whole colour found, play ladder notes for holds from lowest to highest, 35 ms apart, up to 12 notes.
  - playTop(): sines at 440, 659.25, 880 Hz, gain 0.10 each, attack 10 ms, decay 1.6 s.
  - Wire: ghost falls → playFall(); Lights out → playLights(); hold outline appears → playHoldFound(); reach last hold → playTop().
  - Manual check: ghost falls, breath + thud. Lights out, breaker. Hold found, tap. Top reached, chord.
  - _Requirements: R-P2-1.5, R-P2-1.6, R-P2-1.7, R-P2-1.8_
    - Checked after the review fix: `npm test`: 251 tests, 251 pass (every function in `src/lib/soundcues.js` now has a fast-check property, R-P2-1.1, 1.2, 1.3, 1.4, 1.7, 1.8; touches take their pitch from your own height path also with one clip; the chord plays on the first hand on the highest hold); `node tools/smoke.mjs`: SMOKE PASSED, 90 checks, including the race itself ringing cues at 2 different ladder notes. Not checked by ear, and not run with a single clip.

### Guided First Run

- [x] **P2-4. Three-step hints**
  - On page load: show first-run plate (already in P0-4).
  - After user loads own video: show step 1 in one line beside "Tap holds" ("1 of 3", "Tap a hold on the picture", "×"), subtle pulse on stage, "Tap holds" button highlighted. No steps list in the right column; no hints on the demo.
  - After first hold added: show step 2 ("Load an earlier attempt") beside the ghost chip's load button, which is highlighted.
  - After ghost loaded: show step 3 ("Press play") beside Play, which is highlighted.
  - After playback starts: dismiss hints.
  - Add "×" button to dismiss at any time.
  - Manual check: hints guide through first use, dismissible.
  - _Requirements: R-P2-2.1, R-P2-2.2, R-P2-2.3, R-P2-2.4, R-P2-2.5, R-P2-2.6_
    - Checked: `npm test`: 280 tests, 280 pass (`test/hints.test.js`, properties R-P2-2.2 to 2.5); `node tools/smoke.mjs`: SMOKE PASSED, 105 checks, including no hint on the demo (race on screen 213 ms after the press), steps 1 to 3 beside Tap holds, the ghost load button and Play on your own video, one line at 1440 and 390 px, Play and "×" ending them for good. The steps sit beside their controls, not as a list in the right column; R-P2-2.2, this task and DESIGN-DIRECTION §3.3 now say so.

### Numbered Beta, Joint Angles, Graveyard

- [x] **P2-5. Numbered beta on route card**
  - On route card: draw hold numbers (in reach order) on plate beside each outline.
  - Add UI: tap a hold to choose type tag (jug, crimp, sloper, pinch, foot), appears as small chip beside number.
  - Type tags appear on saved route card PNG.
  - Manual check: holds numbered on card, tap to tag, tags saved.
  - _Requirements: R-P2-3.1, R-P2-3.2, R-P2-3.3_
    - Checked: `npm test`: 280 tests, 280 pass (`setHoldTag`, `holdLabels`, `placeLabels` with properties R-P2-3.1 to 3.3); `node tools/smoke.mjs`: SMOKE PASSED, 105 checks, including the tag bar opening from a move and from a click on a hold, the tag kept on this device, and the saved PNG carrying numbers 1 to 3 in reach order with the "Crimp" chip drawn beside number 2.

- [ ] **P2-6. Joint-angle strip**
  - Compute elbow and knee angles per frame from pose landmarks (angle between three points: shoulder-elbow-wrist, hip-knee-ankle).
  - Draw strip under height trace: two rows (elbows, knees), angle 0° to 180° over time as filled area.
  - Draw "locked off" flag (vertical bar in ember) where elbow < 90° for > 0.5 s.
  - Click to seek.
  - Manual check: angles update, locked-off flags show, click seeks.
  - _Requirements: R-P2-4.1, R-P2-4.2, R-P2-4.3_
    - Not done: the demo readings are too noisy for a strip. `node tools/measure-angles.mjs`: elbows are seen in only 50 to 73% of readings (one every 0.14 s), the elbow angle jumps over 45° between two readings 13 to 40 times per clip (up to 171°), and still up to 105 to 144° after a 0.7 s median, the model swaps the left and right shoulder 46 and 72 times, and the only "locked off" stretch it would flag (ghost, 22.9 to 24.0 s) is after the ghost's fall. R-P2-4 in `requirements.md` is marked as a proposed cut waiting for the owner's decision.

- [x] **P2-7. Attempt graveyard**
  - After a climb finishes: offer "Save to graveyard" button which stores {thumbnail (frame at highest point), date, result (sent or fell at n%), highPoint, ghostFile} in `localStorage` under `ghost-route:graveyard`.
  - Add "Past attempts" button: opens list with one row per attempt (thumbnail, date, result, high point).
  - Click an attempt: load its ghost file as the ghost.
  - Graveyard stores no video pixels or file names.
  - Manual check: save to graveyard, open list, pick attempt, it loads as ghost.
  - _Requirements: R-P2-5.1, R-P2-5.2, R-P2-5.3, R-P2-5.4_
    - Checked after the review fix: `npm test`: 303 tests, 303 pass (`test/graveyard.test.js`: storage format, size and count limit, properties R-P2-5.1 round trip, limits and the attempt's high point and date, R-P2-5.3 picking gives back the kept ghost file, R-P2-5.4); `node tools/smoke.mjs`: SMOKE PASSED, 114 checks, including "Past attempts" switched off in the header and on the phone until a clip is open, the offer only after the climb, one 54 kB attempt kept with no file name or pixels, the list with its drawn thumbnail, Escape, the pick racing it as the ghost, and the phone header and card block at 390 px. The thumbnail is drawn from the body path, not a video frame (R-P2-5.1 now says so, to agree with 5.4).

### Block Matching (Optional P2)

- [x] **P2-8. Block matching (tests first)**
  - Write `test/blockmatch.test.js` with case: patch moved by (3, -2) found with score near 0.
  - Write `src/lib/blockmatch.js` until tests pass.
  - Run `npm test`, confirm pass.
  - _Requirements: R-P2-6.1_
    - Checked: `node --test test/blockmatch.test.js` failed first on the missing exports, then `npm test`: 319 tests, 319 pass (`matchPatch` finds the (3, −2) move with score 0, plus `toGray`, `followPatch`, `offsetAt` with failure cases; every function has a property, R-P2-6.1, 6.2, 6.3).

- [ ] **P2-9. Follow the camera UI**
  - Add "Follow the camera" switch.
  - When on: for each hold, track small patch (16×16 at 160×90 grayscale copy) from frame to frame using blockmatch, move outline with it.
  - If match score > threshold (poor match, hand covers hold), keep last good position.
  - When off: return holds to tapped positions.
  - Manual check: on handheld clip, holds follow the wall. Poor match doesn't jump. Switch off restores.
  - _Requirements: R-P2-6.1, R-P2-6.2, R-P2-6.3_
    - Not done: it cannot be shown working without jumps. `node tools/measure-follow.mjs` (16 × 16 patch at 90 × 160, every demo hold, every 0.2 s): on the tripod demo clips no hold moves, but the climber covers the route's holds so often that 603 of 708 and 775 of 900 readings are kept in place for a poor match (median difference from the tapped frame 41 and 54 grey levels); on a shifted copy (known wobble up to 5 px) 545 of 708 and 731 of 900 readings end more than 1.5 px off, up to 10 px. A looser threshold (20) moves holds on the tripod clips (117 and 296 readings) and still leaves 464 and 609 off; a climber-free wall plate as reference and a double-size copy did no better (one-off runs, not kept). R-P2-6 is marked as waiting for the owner's decision.

---

## Final Checks (after P2 complete)

- [ ] **P2-10. Full manual check**
  - Run every P0, P1, P2 manual check on the full app.
  - `npm test` all pass.
  - Check all 9 quality gates from tech.md steering.
  - Layout at 390 px, 700 px, 1230 px, 1440 px, 1920 px.
  - Browser zoom 80%, 100%, 125% at 1230 px.
  - Text contrast (colour contrast tool on all pairs).
  - Keyboard: Tab order, focus visible, trace arrow keys, comma/period frame step.
  - prefers-reduced-motion: all animations in §5 respect it.
  - Exported video: fonts, 30 fps, safe area, wordmark.
  - Exported route card: layout, fonts, stats.
  - No console errors, no warnings.
  - Commit: "P2 complete: Sound, guided first run, numbered beta, joint angles, graveyard, block matching"
  - Deploy, test live link.
  - Update README with final live link.
  - _Requirements: (all)_
    - Not done: P2-6 and P2-9 are open owner decisions, so not every P2 check can run. Everything else that runs here passed in K7 (`npm test` 319 of 319, smoke 114 checks, layout at 5 widths, zoom, contrast, saved video 30.0 fps, see `docs/kiro-log/checkpoint-round2.md`); not checked here: sound by ear, VLC playback, Safari and Firefox.

---

## Kiro use

- [x] **K2. Property-based tests**
  - Add `fast-check` as the one dev dependency (`package-lock.json` kept) and run `npm ci` before `npm test` in `.github/workflows/tests.yml`.
  - Add fast-check properties, named by requirement ID, for the pure functions in `src/lib/`: ghost file round trip, ghost time mapping, height path and race gap, contact zones, move list order (no move before the start marker or after the climb ends), hesitation, holds, pose track, beta rows, route card crop and strobe, image maths.
  - Keep every counterexample that finds a bug as a `regression` test beside its property, and fix the code. Two were found and fixed: a colour patch cut off at the size limit kept pixels outside its own box (`colour-cluster.js`), and with no route the card crop of a wide frame lost the card's shape (`cardframe.js`).
  - _Requirements: R-P0-2.1, R-P0-2.2, R-P0-2.4, R-P0-2.5, R-P0-2.7, R-P0-4.1, R-P0-4.5, R-P0-4.6, R-P0-4.7, R-P0-5.1, R-P0-6.2, R-P0-6.3, R-P1-1.2, R-P1-1.5, R-P1-1.6, R-P1-1.8, R-P1-2.1, R-P1-2.2, R-P1-2.5, R-P1-2.8, R-P1-4.2, R-P1-4.5, R-P1-6.2, R-P1-7.1, R-P1-7.2, R-P1-7.4_
    - Checked: `npm ci && npm test` in a clean copy and in the repository: 217 tests, 217 pass, about 0.4 s; once more with 2000 runs and three other seeds per property: all pass; `node tools/smoke.mjs`: SMOKE PASSED, 86 checks.

---

## Summary

**P0:** 26 tasks (foundation, Route Lens, Lights out, Ghost Race, race clock, export, accessibility)
**P1:** 19 tasks (Body Trace, Beta Breakdown, height trace, route card, compare modes, ghost file)
**P2:** 10 tasks (Sound, guided first run, numbered beta, joint angles, graveyard, block matching)

**Total:** 55 tasks

**Order:** Task 1 is done. Tasks 2–26 complete P0 (working, deployed product). Tasks 27–45 add P1 (complete experience). Tasks 46–55 add P2 (polish). Each task is small, testable, and ordered to minimize blocking.
