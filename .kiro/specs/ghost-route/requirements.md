# Requirements: Ghost Route v2

## Introduction

Ghost Route turns one phone video of a bouldering problem into a haunted training replay. The user loads a climbing video, taps holds to light them up with glowing outlines, loads an earlier attempt that plays as a see-through ghost, and watches a live race clock show who is ahead. The app detects body pose to draw a skeleton and trail, identifies which hand and foot reach which hold, and builds a move-by-move breakdown. The result can be saved as a video or as a shareable route card poster.

Everything runs on the user's device in the browser. No video or data is uploaded.

**Assumptions:** camera is fixed (tripod or leaned phone) in both clips; both clips show the same wall from roughly the same spot; clips are under 90 seconds; the demo browser is current desktop Chrome at 1280 to 1920 wide; the app stays usable on phone portrait (390 px).

**Priority order:** P0 must ship before P1; P1 before P2. A working, deployed P0 is required before any P1 task starts.

---

## P0: Core Experience (must ship for the demo)

### R-P0-1: Load climbing videos

**User Story:** As a climber, I want to load my climbing video and optionally an earlier attempt, so that I can compare them.

**Acceptance Criteria:**

1.1. WHEN the page first opens THE SYSTEM SHALL show the demo wall's first frame with a plate holding the promise "Tap the holds once, and watch your old self climb beside you as a ghost.", "Watch the demo climb" (primary) and "Load your own video" (secondary).

1.2. WHEN the user chooses a video file for the main clip THE SYSTEM SHALL show its first frame on the stage with a 2 px progress line filling left to right and the message "Reading the wall: n of m frames." and SHALL enable the play controls.

1.3. WHEN the user chooses a second video file as the earlier attempt THE SYSTEM SHALL load it without removing the main clip or the holds already tapped.

1.4. WHEN the user chooses a file that the browser cannot play THE SYSTEM SHALL show "This video could not be opened. Try an .mp4 file saved from your phone." and keep the previous state unchanged.

1.5. THE SYSTEM SHALL keep every video on the user's device and SHALL NOT send any file or data to a server other than the MediaPipe CDN and Google Fonts.

1.6. WHEN the user taps "Watch the demo climb" THE SYSTEM SHALL load `samples/climb-now.mp4` as the main clip and `samples/climb-before.mp4` as the earlier attempt, with start markers, holds and pose tracks from `samples/demo-holds.json` and `samples/demo-pose.json`.

---

### R-P0-2: Route Lens (tap holds to outline them)

**User Story:** As a climber, I want to tap one hold and see every hold of that colour on the route light up with a glowing outline, so that the route is easy to read.

**Acceptance Criteria:**

2.1. WHEN the user taps "Tap holds" and taps a point on the paused stage THE SYSTEM SHALL find all holds of similar colour on the wall, draw each with a chalk-white outline (under-line, bloom with breathing animation, and core as specified in DESIGN-DIRECTION §4.4), and show "9 yellow holds found. Tap a hold to remove it."

2.2. WHEN the tapped area would be larger than the maximum hold size (one fifth of the frame width in radius) THE SYSTEM SHALL stop growing at that limit and show the outline found so far.

2.3. WHEN the user moves the "How much colour to include" slider THE SYSTEM SHALL redraw all holds of that colour using the new tolerance within 300 ms.

2.4. WHEN the user taps an existing hold's outline in "Tap holds" mode THE SYSTEM SHALL remove that hold and its glow.

2.5. WHEN the user taps a point where no sensible area can be found (area under 20 pixels at working size) THE SYSTEM SHALL show "That spot is too small or too mixed. Try the middle of a hold." and add nothing.

2.6. THE SYSTEM SHALL number the holds in the order first reached (once Body Trace provides contact data; before that, in tap order) and show the number on a plate at the outline's top-left in Route Lens mode only.

2.7. WHEN holds change THE SYSTEM SHALL save the hold list for that video in the browser under the key `ghost-route:holds:<fileName>:<fileSize>` so a reload brings it back.

2.8. WHEN a hold's outline would cover more than 4% of the frame THE SYSTEM SHALL draw it in dashed amber and show "This outline is very large. Try a lower colour setting."

2.9. WHEN the user presses "Clear all holds" THE SYSTEM SHALL ask once "Remove all holds?" and on yes delete them all.

2.10. WHEN the user selects a hold THE SYSTEM SHALL highlight it in amber and show its tolerance slider.

2.11. WHEN the user presses "Redo this hold" and taps a new point THE SYSTEM SHALL replace the hold's seed point and outline and keep its number.

---

### R-P0-3: Play, pause, scrub with the glow

**User Story:** As a climber, I want to play the video with the holds glowing, so that I can see the climb along the route.

**Acceptance Criteria:**

3.1. WHEN the user presses Play THE SYSTEM SHALL play the main clip with every hold's glow drawn on each frame.

3.2. WHEN the user drags the time slider or clicks the height trace THE SYSTEM SHALL show the frame at that time with the glows within 200 ms.

3.3. WHEN the user changes the speed to 0.25×, 0.5×, 1× or 2× THE SYSTEM SHALL play at that speed.

3.4. WHILE the Lights are on THE SYSTEM SHALL NOT darken, blur or recolour any part of the video frame other than the holds' own glows.

3.5. WHILE playback is running THE SYSTEM SHALL keep the stage updating at no fewer than 20 frames per second on a laptop playing two 1080p clips.

3.6. WHEN the user presses the "Zoom to the route" switch THE SYSTEM SHALL show only the rectangle around all holds and both figures' paths, padded by 12% on each side, and animate the change over 400 ms.

3.7. WHEN the user presses "Whole picture" THE SYSTEM SHALL return to the full frame, animated over 400 ms.

---

### R-P0-4: Ghost Race (overlay with live race clock)

**User Story:** As a climber, I want my earlier attempt shown as a see-through ghost over my current one with a live race clock, so that I can see who is ahead at every moment.

**Acceptance Criteria:**

4.1. WHEN an earlier attempt is loaded THE SYSTEM SHALL draw the ghost as a hollow figure of pale green light (ecto) in Lights out mode, or as a cold shade (tinted `--ecto-deep`, alpha 0.62) in Lights on mode, using a wall plate and per-frame figure mask as specified in DESIGN-DIRECTION §4.3.

4.2. WHEN the figure mask covers more than 25% of the frame THE SYSTEM SHALL use the fallback (whole-frame 35% blend) and show "The camera moved in this clip, so the ghost is shown as a plain see-through layer."

4.3. WHEN the user presses "Set start" while the main clip is paused THE SYSTEM SHALL store that time as the main clip's start marker, and WHEN the user presses it for the earlier attempt THE SYSTEM SHALL store that time as the ghost's start marker.

4.4. WHEN the user opens the "Line up" popover from the ghost chip THE SYSTEM SHALL show two rows "Your climb starts at m:ss.t" and "The earlier climb starts at m:ss.t", each with "Set to now" and ±0.1 s steppers.

4.5. WHILE both start markers are set and the clips are playing THE SYSTEM SHALL show the ghost at the time `ghostStart + (mainTime - mainStart) * speedRatio`.

4.6. WHEN the main time is before the main start marker THE SYSTEM SHALL show the ghost's first frame at start (or hide it, controlled by a "Show ghost before the start" switch).

4.7. WHEN the ghost clip has ended THE SYSTEM SHALL hold the ghost's last frame at its opacity until the main clip ends, unless the user switches "Fade ghost at the end" on (then fade over 1.2 s).

4.8. WHEN the ghost's last frame is reached THE SYSTEM SHALL slide the ghost figure down 24u and fade to 0 over 900 ms, draw the fall marker at its last position, and play the fall sound.

4.9. WHEN the user moves the "Ghost strength" slider THE SYSTEM SHALL change the ghost opacity between 30% and 90%, with 62% as the default.

4.10. WHEN the two clips are not framed identically THE SYSTEM SHALL let the user nudge the ghost with "Left/right", "Up/down" and "Size" sliders and redraw immediately.

4.11. WHEN the user presses "Swap" THE SYSTEM SHALL exchange the main clip and the earlier attempt, keeping their start markers.

---

### R-P0-5: Lights out

**User Story:** As a climber, I want the gym to go dark so the glowing holds and ghost stand out, while the holds keep their true colour.

**Acceptance Criteria:**

5.1. WHEN the user presses "Lights out" THE SYSTEM SHALL apply the Lights grade (dim and cool the footage, redraw holds at filmed colour inside their outlines) over 600 ms as specified in DESIGN-DIRECTION §4.2.

5.2. WHILE Lights are out THE SYSTEM SHALL draw the ghost as a hollow figure of ecto light with fill, detail, rim and aura as specified in §4.3.

5.3. WHILE Lights are out THE SYSTEM SHALL draw a 1.2u ember rim around the main climber's figure.

5.4. WHEN the user presses "Lights on" THE SYSTEM SHALL remove the grade over 600 ms and return the ghost to the cold-shade style.

5.5. WHILE the user is in Route Lens mode THE SYSTEM SHALL keep the Lights on so true colour is visible for tapping.

5.6. WHEN the Lights go out THE SYSTEM SHALL play the breaker sound.

---

### R-P0-6: Race clock and height gauge

**User Story:** As a climber, I want to see at a glance who is ahead and by how much, so that I can follow the race.

**Acceptance Criteria:**

6.1. WHILE both clips are playing THE SYSTEM SHALL draw the race clock (time in `m:ss.t`, Barlow Condensed 600, 56u) on a plate in the top-left safe area of the stage as specified in DESIGN-DIRECTION §4.8.

6.2. THE SYSTEM SHALL draw a gap chip under the time showing "n.n s ahead", "n.n s behind" or "Level" (within 0.15 s), filled in ember when ahead, ecto when behind, with an up or down triangle, as specified in §4.8.

6.3. THE SYSTEM SHALL compute the gap in seconds by comparing the time each climb was at the current climber's present height.

6.4. WHEN the leader changes THE SYSTEM SHALL hold the change for 0.3 s before updating the chip, cross-fade the colour over 180 ms, and pulse scale 1 → 1.08 → 1 over 220 ms, with the overtake sound.

6.5. WHEN the ghost has fallen THE SYSTEM SHALL show the chip as "Ghost fell at m:ss.t" with no triangle, filled in ember.

6.6. THE SYSTEM SHALL draw the height gauge (a vertical line at the right safe area with ticks at each hold, ember and ecto markers) as specified in DESIGN-DIRECTION §4.7.

6.7. THE SYSTEM SHALL move each marker 25% of the way to its target height every frame.

6.8. WHEN the ghost falls THE SYSTEM SHALL keep its marker at the fall height.

---

### R-P0-7: Haunted Replay export

**User Story:** As a climber, I want to save the glowing, ghosted video, so that I can share it.

**Acceptance Criteria:**

7.1. WHEN the user presses "Save video" THE SYSTEM SHALL rewind the main clip to its start marker, play it once at normal speed while recording the stage with `MediaRecorder`, show "Saving, n of m seconds" with a progress bar filling the button and a "Cancel" button, and download a WebM file when playback ends.

7.2. WHILE saving THE SYSTEM SHALL disable all controls except "Cancel".

7.3. WHEN the user presses "Cancel" while saving THE SYSTEM SHALL stop recording, discard the partial file and restore the controls.

7.4. IF the browser cannot record the stage THEN THE SYSTEM SHALL show "This browser can't save video. Use your computer's screen recorder on the picture instead." and keep playing normally.

7.5. WHEN the saved file is downloaded THE SYSTEM SHALL name it `ghost-route-replay-YYYYMMDD-HHMM.webm`.

7.6. THE SYSTEM SHALL draw the wordmark (`logo.svg` 150u wide, 70% opacity) in the bottom-left safe area of the saved video only.

7.7. BEFORE recording THE SYSTEM SHALL await `document.fonts.load()` for each font used on the stage so the recorded video has correct fonts.

---

### R-P0-8: Static website and responsive layout

**User Story:** As a judge or a climber, I want to open a web address and use the app at once on desktop or phone, so that I can test it without installing anything.

**Acceptance Criteria:**

8.1. THE SYSTEM SHALL work when the folder is served by any static file host from the root or from a sub-folder.

8.2. THE SYSTEM SHALL load with no network request to any host other than the one serving it, the MediaPipe CDN, and Google Fonts.

8.3. WHEN the page loads and two clips are played THE SYSTEM SHALL write no errors to the browser console.

8.4. WHEN the window is 1230 px or wider THE SYSTEM SHALL show the three-column layout (wall + trace in one frame, right column with result, moves, route card) as specified in DESIGN-DIRECTION §3.1.

8.5. WHEN the window is 700 to 1099 px wide THE SYSTEM SHALL show two columns (stage left, trace and right column stacked right) as specified in §3.2.

8.6. WHEN the window is under 700 px wide THE SYSTEM SHALL show one column (stage full width, mini trace and transport pinned to bottom, three-part switch below for Moves, Route card, Set up) as specified in §3.2.

8.7. WHEN the window is 390 px wide THE SYSTEM SHALL show the stage and controls without horizontal scrolling, with demo clips loaded and all holds tapped.

8.8. THE SYSTEM SHALL respect `prefers-reduced-motion: reduce` by disabling hold draw-on animation, breathing, trail drift, chip pulse, ring ping, and ghost slide on fall, while keeping trails, charge colour, and clock.

8.9. THE SYSTEM SHALL meet WCAG AA contrast for all text pairs listed in DESIGN-DIRECTION §2.1.

8.10. THE SYSTEM SHALL let the user reach every control with the keyboard in visual order, show a 2 px ember focus outline, and let the trace work with arrow keys.

8.11. THE SYSTEM SHALL include a README with a one-line description, the live link, how to run locally, the manual check list, a "Built with Kiro" section, and a link to the MIT LICENSE.

---

## P1: Complete Experience

### R-P1-1: Body Trace (pose skeleton and trail)

**User Story:** As a climber, I want to see my body traced as a glowing skeleton and trail, so that I can see how my body moved through the route.

**Acceptance Criteria:**

1.1. WHEN Body Trace is switched on THE SYSTEM SHALL load MediaPipe Pose Landmarker from its CDN and show "Finding your body in the video. This runs on your device." the first time.

1.2. WHILE Body Trace is on and playing THE SYSTEM SHALL detect 33 pose landmarks per frame on a 180 × 320 downscaled copy of each clip and draw the skeleton (body landmarks only: shoulders, elbows, wrists, hips, knees, ankles; no face) as specified in DESIGN-DIRECTION §4.5.

1.3. THE SYSTEM SHALL draw your skeleton with ember bones (2.5u solid, under-line 4.5u), filled wrist and ankle circles (3.5u), other joints (2u), and hip centre (4u filled, 9u ring).

1.4. THE SYSTEM SHALL draw the ghost's skeleton with ecto bones (1.5u dashed), wrist and ankle rings (2.5u radius, 1.2u stroke), and hip centre (ecto ring only).

1.5. THE SYSTEM SHALL skip a bone if either end has visibility under 0.5.

1.6. THE SYSTEM SHALL draw the trail from the hip centre as specified in DESIGN-DIRECTION §4.6: fresh trail (last 1.2 s, width 10u to 2u, fading, with shadowBlur on the first 0.3 s) and old trail (you: 1.5u solid ember alpha 0.35; ghost: 2u dotted ecto alpha 0.28).

1.7. THE SYSTEM SHALL shift each fresh point of the ghost's trail sideways (perpendicular to travel) by the drift formula in §4.6.

1.8. WHEN pose detection fails (no landmarks found) on more than 30% of frames THE SYSTEM SHALL fall back to background-subtraction silhouette centroid and show "Body trace is using a simpler method on this clip."

1.9. WHEN Body Trace is switched off THE SYSTEM SHALL hide the skeleton and trails on both clips.

---

### R-P1-2: Beta Breakdown (move list and timeline)

**User Story:** As a climber, I want to see which hand and foot reached which hold and when, so that I can compare the two attempts move by move.

**Acceptance Criteria:**

2.1. WHEN Body Trace provides pose data THE SYSTEM SHALL detect contact when a wrist or ankle landmark is within tolerance of a hold outline.

2.2. THE SYSTEM SHALL build a move list: one row per move, with the move number, the move in words ("Right hand to hold 4"), and the gap on that move ("+3.4 s" in ember when you were faster, "−1.2 s" in ecto when the ghost was, "level", "no ghost", or ecto ring and "fell").

2.3. THE SYSTEM SHALL show the move list in the right column under the result, one 36 px row per move, as specified in DESIGN-DIRECTION §3.1.

2.4. THE SYSTEM SHALL draw a gap bar in each move row: a 6 px track with a centre tick, the bar growing right in ember or left in ecto from the centre, the largest gap in the list fills half the track.

2.5. THE SYSTEM SHALL mark the move with the largest loss with a 3 px ecto bar at its left edge.

2.6. WHEN the user hovers, focuses, clicks or presses Enter on a move row THE SYSTEM SHALL seek to that move, select its hold, and highlight the row with `--night-2`.

2.7. THE SYSTEM SHALL draw move marks on the height trace: 6 px dots on each line at each contact, filled for hands, ring for feet. The selected move's dot is 10 px with a 1 px chalk ring.

2.8. THE SYSTEM SHALL draw hesitation light inside each hold: fill with the colour of whoever waited longer there, alpha `min(0.34, 0.06 + 0.07 * seconds)`, using `screen` composite mode.

2.9. WHEN the user hovers or selects a hold with hesitation light THE SYSTEM SHALL show the time ("2.1 s") in Barlow Condensed 600 16u on a plate beside the hold.

2.10. WHEN a move is detected THE SYSTEM SHALL renumber the holds in the order first reached and update the hold numbers.

---

### R-P1-3: Height trace (interactive timeline)

**User Story:** As a climber, I want to see a timeline of how high each climb was at each second, so that I can see where time was lost.

**Acceptance Criteria:**

3.1. THE SYSTEM SHALL draw the height trace canvas (SVG or canvas) in the frame beside the stage on desktop, or as a 48 px mini trace pinned to the bottom on phone, as specified in DESIGN-DIRECTION §3.1 and §3.2.

3.2. VERTICAL AXIS: THE SYSTEM SHALL place the start hold (0%) at the bottom and the top hold (100%) at the top, with 8% of the plot height kept free above and below.

3.3. HORIZONTAL AXIS: THE SYSTEM SHALL show seconds since each climb's start marker from 0 to the longer climb, with ticks every 5 s and labels `m:ss` in 12 px chalk-3 along the bottom.

3.4. THE SYSTEM SHALL draw one 1 px line per hold at its centre height (chalk 10% opacity) and an 8 px dot in the hold's own sampled colour in a 28 px gutter at the left edge.

3.5. THE SYSTEM SHALL draw a legend in the top-left of the plot (14 px): a short ember line and "You", a short dotted ecto line and "Ghost".

3.6. THE SYSTEM SHALL draw your line (2 px solid ember) and the ghost line (2 px ecto, dotted `dash 1, 6`, round caps), both smoothed with a moving average over 0.3 s.

3.7. THE SYSTEM SHALL fill the area between the two lines with the colour of whoever is higher at that moment, 10% opacity.

3.8. WHEN the ghost falls THE SYSTEM SHALL end its line in an 8 px ring, draw a 40 px line straight down fading to nothing, and show "fell here, m:ss.t" in Spectral italic 14 px ecto.

3.9. THE SYSTEM SHALL draw a 1 px chalk playhead with a 9 px square handle at the top, the time beside it in Barlow Condensed 600 14 px, and 6 px ember and ecto dots riding the two lines at the playhead.

3.10. WHEN the user clicks or drags anywhere on the trace THE SYSTEM SHALL seek to that time.

3.11. THE SYSTEM SHALL let the user control the trace with the keyboard: arrow keys move 0.1 s, Shift + arrow 1 s, with `role="slider"` and `aria-valuetext="n.n seconds, you are n.n seconds ahead"`.

---

### R-P1-4: Route Card (shareable poster)

**User Story:** As a climber, I want to generate a poster image of my route with stats, so that I can share it.

**Acceptance Criteria:**

4.1. WHEN the user clicks the route card preview in the right column THE SYSTEM SHALL show the poster on the stage in the same 9:16 footprint, cross-fade 400 ms (View Transitions where supported).

4.2. THE SYSTEM SHALL draw the route card as 1080 × 1920 PNG with `toBlob()` as specified in DESIGN-DIRECTION §4.10: the frame where the climber is highest, Lights out, all holds lit with their hesitation light, both old trails complete, the fall marker, your rim, no clock or gauge.

4.3. THE SYSTEM SHALL draw the wordmark (`logo.svg` 220 px wide) in the top-left, 64 px in.

4.4. THE SYSTEM SHALL draw a gradient from `rgba(8,11,13,0)` to `rgba(8,11,13,0.94)` in the bottom 600 px.

4.5. ON THE GRADIENT, THE SYSTEM SHALL draw: the result in Spectral italic 500, 64 px ("Beat my ghost by 7.1 s" or "My ghost is still 2.3 s ahead" or with one clip "Yellow route in 22.4 s"); 40 px under it, three stats (Time, Moves, High point) with values in Barlow Condensed 600 88 px and labels in Barlow 500 28 px chalk-2, packed left with 56 px between them; 40 px under them, the date and "Made with Ghost Route" in Barlow 400 24 px chalk-3.

4.6. WHEN the user presses "Save route card" THE SYSTEM SHALL download the PNG named `ghost-route-card-YYYYMMDD-HHMM.png`.

4.7. WHEN the user presses "Back to the climb" or clicks outside the card THE SYSTEM SHALL return to the stage view, cross-fade 400 ms.

4.8. THE SYSTEM SHALL show the button "Save route card" (secondary) in the route card block of the right column.

---

### R-P1-5: Compare modes (Ghost overlay and Side by side)

**User Story:** As a climber, I want to switch between ghost overlay and side-by-side views, so that I can compare the two attempts in different ways.

**Acceptance Criteria:**

5.1. THE SYSTEM SHALL show a toggle "Ghost / Side by side" in the header or transport row.

5.2. WHEN the user switches to "Side by side" THE SYSTEM SHALL show both clips at half width (or stacked on phone), synced by their start markers, with the same glows, trails, and skeletons on both.

5.3. BOTH MODES SHALL share synced scrubbing, frame step (comma and full-stop keys, plus buttons), and slow motion (0.25×, 0.5×, 1×).

5.4. WHEN the user switches back to "Ghost" THE SYSTEM SHALL return to the overlay view.

---

### R-P1-6: Echo trail and strobe still

**User Story:** As a climber, I want to see my recent movement fading behind me and evenly spaced positions on the route card, so that the motion reads clearly.

**Acceptance Criteria:**

6.1. WHILE Body Trace is on and playing THE SYSTEM SHALL draw the last 1 s of the climber's silhouette (from the figure mask) fading behind them: alpha `(1 - age) ^ 1.4`, drawn with `screen` at 18% opacity.

6.2. FOR THE ROUTE CARD ONLY, THE SYSTEM SHALL composite 6 to 10 evenly spaced body positions from the climb (every n / 7 frames, where n is the frame count from start to end) on the empty wall, each at 35% opacity, to create a strobe still.

---

### R-P1-7: Ghost file (export and import pose without video)

**User Story:** As a climber, I want to export my attempt as a small JSON file and import a friend's ghost file to race it over my own video, so that we can compare without sharing video.

**Acceptance Criteria:**

7.1. WHEN the user presses "Export ghost file" THE SYSTEM SHALL serialise the pose track (array of `{t, landmarks}` for frames where pose was found), hold outlines (as fractions of the frame), start marker, and timings to JSON, and download `ghost-route-ghost-YYYYMMDD-HHMM.json`.

7.2. THE JSON SHALL NOT include any video pixels, file name, or identifying data other than timestamps.

7.3. WHEN the user chooses "Load ghost file" and selects a JSON file THE SYSTEM SHALL parse it, draw the ghost as a skeleton-only figure (no video frame, no figure mask, just the ecto skeleton and trail), and sync it by the start markers.

7.4. WHEN parsing fails THE SYSTEM SHALL show "This ghost file could not be read. It may be from a different version." and keep the previous state.

7.5. THE SYSTEM SHALL show "Racing a ghost file from [date]. No video, skeleton only." when a ghost file is loaded.

---

## P2: Polish

### R-P2-1: Sound (synthesized with Web Audio)

**User Story:** As a climber, I want sound to reinforce what is happening in the race, so that I can hear who is ahead.

**Acceptance Criteria:**

1.1. WHEN the user switches Sound on THE SYSTEM SHALL create an `AudioContext` and play room tone (low sines at 55 Hz and 55.6 Hz, triangle at 110 Hz, low-pass at 220 Hz, gain 0.10, cutoff drifting 180 ↔ 260 Hz at 0.08 Hz; in Lights out add white noise band-pass at 900 Hz, gain 0.015) as specified in DESIGN-DIRECTION §6.

1.2. WHEN your hand reaches a new hold THE SYSTEM SHALL play a bell (sine at ladder note × 2, gain 0.18, plus sine at × 5.52, gain 0.05, exponential decay 900 ms) where the ladder is A minor pentatonic and the note is `round(heightFraction * 7)` of `[220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33]` Hz.

1.3. WHEN the ghost's hand reaches a hold THE SYSTEM SHALL play the same bell an octave lower (ladder note × 1, gain 0.08, low-pass 1200 Hz, 90 ms delay with 0.3 feedback).

1.4. WHEN the leader changes THE SYSTEM SHALL play an overtake sound (white noise band-pass, Q 1.2, 0.6 s: you take the lead sweeps 300 → 2400 Hz, peak gain 0.22; ghost takes it sweeps 2400 → 300 Hz, peak gain 0.16).

1.5. WHEN the ghost falls THE SYSTEM SHALL play a fall sound (sine gliding 220 → 55 Hz over 700 ms, gain 0.2 → 0; at +650 ms white noise low-pass 120 Hz, gain 0.25, 80 ms decay).

1.6. WHEN the Lights go out THE SYSTEM SHALL play a breaker sound (white noise low-pass sweeping 2000 → 200 Hz over 600 ms, gain 0.12 → 0; sine 80 → 40 Hz over 500 ms, gain 0.18 → 0).

1.7. WHEN a hold outline appears THE SYSTEM SHALL play a fingertip sound (triangle at 1320 Hz, attack 3 ms, decay 60 ms, gain 0.10; when a whole colour is found, play the ladder notes for the holds from lowest to highest, 35 ms apart, up to 12 notes).

1.8. WHEN the user reaches the last hold THE SYSTEM SHALL play a chord (sines at 440, 659.25 and 880 Hz, gain 0.10 each, attack 10 ms, decay 1.6 s).

1.9. THE SYSTEM SHALL chain voices through master gain 0.8 and `DynamicsCompressorNode` (threshold −18 dB, ratio 4, attack 5 ms, release 250 ms).

1.10. THE EXPORTED VIDEO SHALL remain silent.

---

### R-P2-2: Guided first run (three-step hint layer)

**User Story:** As a first-time visitor, I want hints that show me what to do, so that I can start using the app quickly.

**Acceptance Criteria:**

2.1. WHEN the page first opens THE SYSTEM SHALL show the first-run plate with the promise, "Watch the demo climb" and "Load your own video".

2.2. AFTER the user loads their own video THE SYSTEM SHALL show step 1 highlighted in one line beside the "Tap holds" button ("1 of 3", "Tap a hold on the picture", "×"), with a subtle pulse on the stage and the "Tap holds" button highlighted. Each step sits beside the control it points at; the steps are not listed in the right column. The demo shows no hints.

2.3. AFTER the first hold is added THE SYSTEM SHALL show step 2 highlighted: "Load an earlier attempt", with the ghost chip highlighted.

2.4. AFTER a ghost is loaded THE SYSTEM SHALL show step 3 highlighted: "Press play", with the Play button highlighted.

2.5. AFTER playback starts THE SYSTEM SHALL dismiss the hints.

2.6. THE SYSTEM SHALL let the user dismiss the hints at any time with an "×" button.

---

### R-P2-3: Numbered beta on the Route Card

**User Story:** As a climber, I want the route card to show holds numbered in reach order with optional type tags, so that the beta reads clearly.

**Acceptance Criteria:**

3.1. WHEN the route card is generated WITH Beta Breakdown data THE SYSTEM SHALL number the holds in the order first reached and draw the number on a plate beside each hold outline.

3.2. THE SYSTEM SHALL let the user tap a hold to choose a type tag (jug, crimp, sloper, pinch, foot) which appears as a small chip beside the number.

3.3. THE TYPE TAGS SHALL appear on the saved route card PNG.

---

### R-P2-4: Joint-angle strip

**Status: proposed cut, not built (waiting for the owner's decision).** On the demo clips the pose readings are too unsteady for a strip: elbows are seen in only 50 to 73% of readings, the elbow angle jumps over 45° between two readings 13 to 40 times per clip, and the left and right shoulders swap 46 and 72 times (`node tools/measure-angles.mjs`, details under task P2-6). This is P2 ("polish if time allows"). If the owner accepts the cut, R-P2-4 is dropped; if not, 4.1 to 4.3 stand as written.

**User Story:** As a climber, I want to see my elbow and knee angles over time, so that I can see where I was locked off.

**Acceptance Criteria:**

4.1. THE SYSTEM SHALL compute elbow and knee angles per frame from pose landmarks.

4.2. THE SYSTEM SHALL draw a joint-angle strip under the height trace: two rows (elbows and knees), each showing angle (0° to 180°) over time as a filled area, with a "locked off" flag (vertical bar in ember) where the elbow stays bent under 90° for more than 0.5 s.

4.3. THE STRIP SHALL let the user click to seek to that time.

---

### R-P2-5: Attempt graveyard (local list of past attempts)

**User Story:** As a climber, I want to see a list of my past attempts stored locally, so that I can pick one to race as a ghost.

**Acceptance Criteria:**

5.1. WHEN the user finishes a climb THE SYSTEM SHALL offer "Save to graveyard" which stores: a thumbnail (the moment where the climber is highest, drawn from the body path and the holds, so no video pixels are kept, see 5.4), the date, the result (sent or fell at n%), the high point, and the ghost file (pose track, holds, timings) in `localStorage` under `ghost-route:graveyard`.

5.2. THE SYSTEM SHALL show a "Past attempts" button that opens a list: one row per attempt, with the thumbnail, date, result, and high point.

5.3. WHEN the user picks an attempt from the list THE SYSTEM SHALL load its ghost file as the ghost.

5.4. THE GRAVEYARD SHALL NOT store any video pixels or file names.

---

### R-P2-6: Block matching (follow the camera)

**Status: the matching library is built and tested; the "Follow the camera" switch is not built (waiting for the owner's decision).** On the demo clips the route's holds are under the climber most of the time, so a patch around a hold rarely matches how it looked when tapped: the mean difference at a still hold is 41 and 54 grey levels (median, the two clips), and at the default threshold 603 of 708 and 775 of 900 readings are kept in place for a poor match. On a shifted copy of the same clips (known wobble up to 5 px) 545 of 708 and 731 of 900 readings end more than 1.5 px from where the camera put the hold; trusting poorer matches makes holds move on the tripod clips (117 and 296 readings) without fixing the shifted ones (`node tools/measure-follow.mjs`, details under task P2-9). If the owner accepts the cut, 6.1 to 6.3 stay library-only; if not, they stand as written.

**User Story:** As a climber who filmed handheld, I want the glows to follow the wall, so that the outlines stay on the holds.

**Acceptance Criteria:**

6.1. WHEN the user switches "Follow the camera" on THE SYSTEM SHALL track a small patch around each hold from frame to frame using sum of absolute differences in a search window and move the hold's outline with it.

6.2. WHEN the best match for a patch is worse than the match threshold THE SYSTEM SHALL keep the hold at its last good position instead of jumping.

6.3. WHEN "Follow the camera" is switched off THE SYSTEM SHALL return every hold to where it was tapped.

---

## End of Requirements
