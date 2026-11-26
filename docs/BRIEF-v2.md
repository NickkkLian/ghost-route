# Ghost Route v2: product brief

Ghost Route turns one phone video of a bouldering problem into a haunted training replay. You see the route's holds glowing, your body traced in light, and your earlier attempt climbing beside you as a ghost, with a race clock and a move-by-move breakdown of where the earlier attempt lost time or fell.

**Who it is for:** indoor boulderers who film their attempts on a leaned phone and want to see why one attempt worked and another did not, without a coach. Everything runs in the browser, and no video ever leaves the device.

**Hackathon category:** Frankenstein. It stitches together four technologies that do not usually meet:
- classic computer vision (region growing, background subtraction, block matching);
- on-device machine-learning pose estimation;
- video compositing and recording;
- synthesized sound.

The haunted look serves the function: the "ghost" is the earlier attempt and the "ectoplasm" is the body trail.

## Features, in priority order

**P0: must ship (the demo depends on them)**

1. **Route Lens.**
   - Tap one hold and every hold of the same colour on the route lights up with a glowing outline: colour clustering plus region growing.
   - You can tap again to add or remove single holds, and change the tolerance.
   - Camera assumed fixed. Outlines are drawn on an overlay canvas.
2. **Ghost Race.**
   - Load an earlier attempt. It plays on top at about 35% opacity, as a see-through ghost, lined up by a start marker set on each clip; set it automatically from first movement, with a manual adjust.
   - A race clock shows live whether you are ahead of or behind your ghost: compare the height of the highest point of each body at the same elapsed time.
   - Where the ghost attempt ended, a marker reads "your ghost fell here", with its height and time.
3. **Haunted Replay export.**
   - Record the composited result (video, glowing holds, ghost, trails, clock) to a downloadable video with MediaRecorder.
   - Screen-recording is the documented fallback.
4. **One-click demo.** "Load demo clips" uses the two sample clips in `samples/`, so a judge sees everything in 10 seconds with no files of their own.

**P1: makes it complete**

5. **Body Trace.**
   - Pose estimation in the browser: MediaPipe Pose Landmarker, Apache-2.0, loaded from its official CDN and run on-device.
   - A thin glowing skeleton on the climber, and an "ectoplasm" trail of the hips (centre of mass) through the climb.
   - Both attempts' trails can be shown together, to compare the lines climbed.
   - Fallback when pose fails: a background-subtraction silhouette centroid.
6. **Beta Breakdown.**
   - From pose landmarks near the hold outlines, detect which hold each hand and foot reaches and when.
   - A move list: "Move 4: right hand to yellow sloper, 2.1 s".
   - A side-by-side timeline of both attempts: where time was lost, and the move where the ghost fell.
   - A hesitation heat on each hold: time spent there.
7. **Route Card.** A shareable poster image (PNG): the wall frame with glowing holds, both trails, the race result and three stats (time, moves, high point).

**P2: polish if time allows**

8. **Sound.**
   - Synthesized with the Web Audio API, no audio files and no copyrighted music: a low ambient drone during playback, a soft chime when a hand reaches a new hold, a whoosh when the ghost overtakes.
   - Muted by default, with one icon to turn it on.
9. **Guided first run.** A three-step hint layer for a first-time visitor: tap a hold, load a ghost, press play.

## Constraints

- **Static site:** plain HTML, CSS and ES modules, no build step, deployable to GitHub Pages. The only third-party code is MediaPipe Tasks Vision from its CDN, with its licence noted.
- **Privacy:** all processing runs on-device, and the page says so.
- **Browsers:** works in desktop Chrome at 1280 to 1920 wide, and stays usable on a phone (portrait clips are the norm).
- **Tests:** pure functions (region growing, outline, time mapping, block matching, contact detection, race maths) have `node --test` unit tests. The test-on-save hook runs them.
- **Plain words:** every label and message in plain words, with no jargon on screen.
- **Footage:** the sample clips are the owner's own, filmed with no face visible, and have no audio.

## Added after the competitor review (2026-11-25)

Seven climbing apps were reviewed (_watch notes, private). Single parts already exist elsewhere:
- a pose skeleton and hip trail (攀岩科学);
- route holds lit in video (岩角拍线神器);
- holds outlined from a photo (Crux);
- side-by-side compare (磕磕, 攀岩科学).

None has a live race against your own earlier attempt, a move list built automatically from pose plus hold outlines, or a browser-only, no-account tool. Lead with those. Integrate these functions as well:

**P1 additions**

10. **Compare modes.** One toggle switches between Ghost (overlay) and Side by side. Both modes share synced scrubbing, frame step (comma and full-stop keys, plus buttons) and slow motion (0.25x, 0.5x, 1x).
11. **Echo trail and strobe still.**
    - Echo trail: the last ~1 s of the climber's silhouette fades behind them during playback.
    - Strobe still: one image with 6 to 10 evenly spaced body positions composited on the empty wall, for the Route Card.
12. **Ghost file.**
    - Export an attempt as a small JSON file: pose track, hold outlines, timings, no video.
    - Import a ghost file to race it as a skeleton-only ghost over your own video. A friend can send you their ghost without sharing any video. This is new; no reviewed app has it.

**P2 additions**

13. **Numbered beta on the Route Card.** Holds numbered in the order the climber first reached them, with an optional hold-type tag (jug, crimp, sloper, pinch, foot) chosen by tapping.
14. **Joint-angle strip.** Elbow and knee angles over time under the timeline, with a "locked off" flag where the elbow stays bent under 90 degrees for more than 0.5 s.
15. **Attempt graveyard.** A local list of past attempts in browser storage: thumbnail, date, result (sent or fell), high point. Pick one to race as a ghost (pose-only, from its ghost file).

Ordering stays: P0 first, then P1, then P2, with a working, deployed P0 before anything else starts.
