# Design Document: Ghost Route v2

## Overview

Ghost Route is a static, single-page browser app that composites two climbing videos into a haunted training replay. The app uses classic computer vision (colour clustering, region growing, background subtraction), on-device pose estimation (MediaPipe), video compositing, and synthesized sound to create a race between two attempts with glowing holds, body traces, and a move breakdown.

Everything runs client-side. No video or data is uploaded. The design follows DESIGN-DIRECTION.md ("Afterglow") for all visual and audio elements.

**Tech:** Plain HTML/CSS/JS (ES modules), no build step. MediaPipe Tasks Vision from CDN. Google Fonts via link. Runs in desktop Chrome at 1280+ wide, stays usable on phone portrait (390 px).

---

## Architecture

```
User files (mp4) → <video> elements (main, ghost)
                       ↓
Taps on stage → region growing → colour clustering → hold outlines
                       ↓                                   ↓
                 Wall plate (median of 9 frames)      Hold list (memory + localStorage)
                       ↓                                   ↓
                 Figure mask per frame              Stage canvas composites:
                       ↓                            - main video frame
                 MediaPipe Pose (180×320)           - Lights grade
                       ↓                            - holds redrawn at true colour
      Skeleton + trail + contact detection         - hesitation light
                       ↓                            - ghost figure (rim + aura)
                 Move list + race maths             - your rim (Lights out)
                       ↓                            - trails (old + fresh)
              Height trace canvas                   - hold outlines + breathing
                       ↓                            - skeletons
                 Scrubber interaction               - hip dots
                                                    - fall marker
                                                    - height gauge
                                                    - race clock + gap chip
                                                    ↓
                                              MediaRecorder → WebM file
                                              toBlob → PNG route card
                                              Web Audio → sound
```

---

## Data Models

### Hold
```js
{
  id: number,                  // unique, assigned on add
  colour: string,              // 'yellow', 'blue', etc (for grouping)
  seed: {x, y},                // fractions 0..1 of frame (resolution-independent)
  tolerance: number,           // 0..100, perceptual colour distance
  outline: Array<{x, y}>,      // fractions 0..1
  area: number,                // pixels at working size (640 wide)
  bbox: {x0, y0, x1, y1},      // fractions 0..1
  sampledColour: string,       // '#rrggbb' from the seed 3×3 average
  tooLarge: boolean,           // area > 4% of frame
  reachOrder: number,          // assigned when Body Trace detects first contact
  hesitation: {you: number, ghost: number}  // seconds spent on this hold
}
```
Stored in `localStorage` under `ghost-route:holds:<fileName>:<fileSize>` as JSON with coordinates as fractions.

### Session state
```js
{
  mainClip: { file, duration, startMarker, aspectRatio },
  ghostClip: { file, duration, startMarker, aspectRatio },
  ghostStrength: 0.62,         // 0.3..0.9, slider
  nudge: { x: 0, y: 0, scale: 1 },
  showBeforeStart: false,
  fadeAtEnd: false,
  speed: 1,                    // 0.25, 0.5, 1, 2
  lightsOut: true,             // auto: on while playing, off while tapping; manual override
  bodyTraceOn: false,
  soundOn: false,
  compareMode: 'ghost',        // 'ghost' or 'side-by-side'
  zoomToRoute: true
}
```
Not persisted except ghostStrength (in localStorage).

### Pose track
```js
[
  { t: number, landmarks: Array<{x, y, z, visibility}> },  // 33 landmarks per frame where pose found
  ...
]
```
Stored in ghost file JSON. Not stored in localStorage (too large).

### Move
```js
{
  id: number,
  frame: number,
  time: number,
  limb: 'right hand' | 'left hand' | 'right foot' | 'left foot',
  holdId: number,
  yourTime: number,
  ghostTime: number | null,
  gap: number,                 // seconds, positive = you were faster
  gapType: 'ahead' | 'behind' | 'level' | 'no-ghost' | 'fell'
}
```
Computed when Body Trace provides pose data.

### Guided first run and type tags (P2-4, P2-5)
- `lib/hints.js` `hintStep({done, ownVideo, holds, ghost, played})` → 1, 2, 3 or null. Hints show only on the user's own video, never on the demo, so the one-click demo starts its race with nothing in the way.
- `ui/hints.js` draws one line ("1 of 3", the step, "×") beside the control it points at (Tap holds, the ghost chip's load button, Play), with a 1 px ember ring on that control. Step 1 also pulses the picture's edge three times (not with reduced motion). The steps list is not repeated in the right column.
- Type tags: clicking a hold on the picture (outside Tap holds) or choosing a move opens a bar over the bottom of the picture: "Hold n", five chips, "×". `lib/holds.js` `setHoldTag`, `lib/cardtext.js` `holdLabels`, `lib/cardframe.js` `placeLabels` (number plate and tag chip beside each hold, inside the card, not on another label).

### Attempt graveyard (P2-7)
- "Save to graveyard" (small, secondary) sits beside the Result title once your climb has been watched to its end with your body read; it goes away once kept. Sent means your hand reached the top hold or you reached 97% of the climb.
- "Past attempts" is a quiet icon button in the ghost chip, shown when something is kept and no earlier video is loaded; on a phone (no room in the header) it is a button in the route card block. It opens a list under the chip: one row per attempt with the thumbnail, the date and "Sent, high point 100%" or "Fell, high point 64%". Picking a row races it as a skeleton-only ghost, like a ghost file.

### Demo state
Loaded from `samples/demo-holds.json` and `samples/demo-pose.json` when "Watch the demo climb" is pressed. Files contain:
- holds array (9 yellow holds)
- start markers (mainStart: 1.2, ghostStart: 0.8)
- pose tracks for both clips (truncated to 10 fps to keep file size under 200 KB)

---

## Components and Interfaces

### Pure functions in `src/lib/` (all unit tested)

#### `region.js`
```js
/**
 * Grow a colour region from a seed pixel.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img  RGBA at working size (640 wide)
 * @param {number} seedX
 * @param {number} seedY
 * @param {{tolerance: number, maxRadius: number}} opts
 * @returns {{mask: Uint8Array, area: number, bbox: {x0, y0, x1, y1}}}
 */
export function growRegion(img, seedX, seedY, opts) {}
```
BFS flood fill. Seed colour = average of 3×3 block around seed. Neighbour joins if perceptual distance (Lab or weighted RGB) ≤ tolerance and within maxRadius. Morphological close then open (3×3 kernel) to fill holes and drop spurs.

#### `colour-cluster.js`
```js
/**
 * Find all holds of similar colour on the wall.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img
 * @param {string} targetColour  '#rrggbb'
 * @param {{tolerance: number, minArea: number, maxRadius: number}} opts
 * @returns {Array<{mask, area, bbox}>}  one per hold found
 */
export function findColourClusters(img, targetColour, opts) {}
```
Connected components on pixels matching targetColour within tolerance. Returns up to 20 largest.

#### `outline.js`
```js
/**
 * Turn a mask into an ordered border polygon.
 * @param {Uint8Array} mask
 * @param {number} width
 * @param {number} height
 * @param {{x0, y0, x1, y1}} bbox
 * @returns {Array<{x, y}>}  points around border, simplified
 */
export function maskToOutline(mask, width, height, bbox) {}
```
Moore-neighbour border tracing, then Ramer-Douglas-Peucker simplification (epsilon 1.2 px). Returns largest closed outline only.

#### `wallplate.js`
```js
/**
 * Build a static background from N evenly spaced frames.
 * @param {HTMLVideoElement} video
 * @param {number} startTime
 * @param {number} endTime
 * @param {number} numFrames  default 9
 * @returns {Promise<{data: Uint8ClampedArray, width: number, height: number}>}  180×320 RGB
 */
export async function buildWallPlate(video, startTime, endTime, numFrames = 9) {}
```
Seek to N evenly spaced times, read frames at 180×320, compute per-pixel per-channel median. The climber is gone from the result.

#### `figuremask.js`
```js
/**
 * Compute alpha mask from colour distance to plate.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} frame  RGB, 180×320
 * @param {{data: Uint8ClampedArray, width: number, height: number}} plate  RGB, 180×320
 * @returns {Uint8Array}  alpha only, same dimensions
 */
export function figureMask(frame, plate) {}
```
`d = max(|r - pr|, |g - pg|, |b - pb|)`, `alpha = clamp((d - 40) / 40, 0, 1) * 255`. Drop pixels with fewer than 3 of 8 neighbours set.

#### `timemap.js`
```js
/**
 * Where the ghost should be when main is at mainTime.
 * @param {{mainTime, mainStart, ghostStart, speedRatio, ghostDuration, holdLast, showBeforeStart}} p
 * @returns {{time: number, visible: boolean}}
 */
export function ghostTimeAt(p) {}
```
`time = ghostStart + (mainTime - mainStart) * speedRatio`, clamped to `[0, ghostDuration]`. `visible` follows showBeforeStart and holdLast/fadeAtEnd flags.

#### `race.js`
```js
/**
 * Compare heights at same elapsed time.
 * @param {Array<{t, height}>} yourPath    height 0..1, t in seconds since start
 * @param {Array<{t, height}>} ghostPath
 * @param {number} mainTime  seconds since your start
 * @returns {{gap: number, leader: 'you'|'ghost'|'level', yourHeight, ghostHeight}}
 */
export function computeGap(yourPath, ghostPath, mainTime) {}
```
Interpolate yourHeight at mainTime. Find the time the ghost was at that height. Gap = mainTime - ghostTime. Leader = whoever has positive gap. Level if |gap| < 0.15.

#### `contact.js`
```js
/**
 * Detect which hand/foot reaches which hold.
 * @param {Array<{x, y, visibility}>} landmarks  wrists 15, 16; ankles 27, 28 (MediaPipe indices)
 * @param {Array<Hold>} holds
 * @param {{tolerance: number}} opts  default 0.08 (8% of frame width)
 * @returns {Array<{limb, holdId}> | null}  one per limb in contact, or null if no contact
 */
export function detectContact(landmarks, holds, opts) {}
```
Check distance from wrist/ankle landmark (x, y) to each hold outline. Return holdId if within tolerance.

#### `hesitation.js`
```js
/**
 * Compute time spent on each hold.
 * @param {Array<Move>} moves  with time, holdId
 * @returns {Map<holdId, seconds>}
 */
export function computeHesitation(moves) {}
```
For each hold, sum (nextMoveTime - thisMoveTime) for all moves where limb stayed on that hold.

#### `holds.js`
```js
export function addHold(list, hold) {}
export function removeHold(list, id) {}
export function replaceHold(list, id, patch) {}
export function serialise(list) {}  // JSON string, coordinates as fractions
export function parse(text) {}      // returns empty list on bad input, never throws
```

#### `ghostfile.js`
```js
/**
 * Serialise pose track, holds, timings to JSON.
 * @param {{poseTrack, holds, startMarker, duration, date}} data
 * @returns {string}  JSON
 */
export function serialiseGhostFile(data) {}

/**
 * Parse ghost file JSON.
 * @param {string} text
 * @returns {{poseTrack, holds, startMarker, duration, date} | null}  null on parse failure
 */
export function parseGhostFile(text) {}
```

#### `blockmatch.js` (P2)
```js
/**
 * Find where a patch from frameA best matches in frameB.
 * @param {Uint8Array} grayA  grayscale, 160×90
 * @param {Uint8Array} grayB
 * @param {number} width
 * @param {number} height
 * @param {{x, y, size}} patch
 * @param {number} searchRadius
 * @returns {{dx, dy, score}}  score = MAD (lower is better)
 */
export function matchPatch(grayA, grayB, width, height, patch, searchRadius) {}
```
Sum of absolute differences in search window. Used for P2 "Follow the camera". `matchPatch` takes `x, y` as the patch's top-left corner, gives ties to the smallest move (a flat wall never moves a hold) and returns null for a patch outside the frame. Three helpers sit beside it:
```js
toGray({ data, width, height })                        // RGBA -> Uint8Array grey, null on a bad buffer
followPatch(frames, width, height, patch, { radius = 3, maxScore = 12, ref = 0 })
  // -> [{dx, dy, ok}] per frame from the reference frame: the patch is always compared with the
  //    reference frame and searched around its last good place; a match worse than maxScore keeps
  //    the last good place (ok false, R-P2-6.2)
offsetAt(track, times, t)                              // -> {dx, dy} of the reading at or before t
```

---

### UI modules in `src/ui/`

#### `player.js`
Owns two `<video>` elements (hidden, used as sources only). Exposes:
```js
load(file, which)              // 'main' | 'ghost'
play()
pause()
seek(t)
setSpeed(s)
setStart(which)
getStartMarker(which)
swap()
on('timeupdate', callback)
on('ended', callback)
on('error', callback)
```
While playing, corrects ghost video's `currentTime` whenever drift > 0.08 s. Sets ghost's `playbackRate = speed * speedRatio`.

#### `stage.js`
Owns the visible canvas. Exposes:
```js
init(canvasElement)
setClips(mainVideo, ghostVideo)
setHolds(holdList)
setPose(yourTrack, ghostTrack)
setSession(sessionState)
draw()                         // called by requestVideoFrameCallback or rAF
getPixels()                    // for tapping: returns {data, width, height} at working size (640 wide)
```
Draw order (DESIGN-DIRECTION §4.1):
1. main video frame
2. Lights grade (when out)
3. holds redrawn from frame (when out)
4. hesitation light inside holds
5. ghost figure, rim, aura
6. your rim (when out)
7. old trails
8. hold outlines
9. skeletons
10. fresh trails + hip dots
11. fall marker
12. height gauge
13. race clock + gap chip
14. wordmark (saved video only)

Canvas size = main video aspect ratio × available width, devicePixelRatio capped at 2. All sizes multiply by `u = canvas.width / 720`.

**Zoom to route:** when enabled, source rectangle = bbox around all holds and both paths, padded 12%. Animate over 400 ms.

#### `trace.js`
Owns the height trace canvas (or SVG). Exposes:
```js
init(canvasElement)
setData(yourPath, ghostPath, holds, moves)
setPlayhead(time, yourHeight, ghostHeight)
on('seek', callback)           // user clicked or dragged
```
Draws as specified in DESIGN-DIRECTION §3.1 (height trace section). One 1 px line per hold at its centre height, your line 2 px solid ember, ghost line 2 px dotted ecto, fill between, move marks, fall marker, playhead.

#### `taps.js`
Converts pointer events on stage canvas to frame coordinates. Exposes:
```js
init(canvasElement, stage, onTap)
setMode(mode)                  // 'tap' | 'remove' | 'redo'
```
On tap: grab working-size pixels (draw main video to hidden 640 px canvas, `getImageData`), call `growRegion`, `maskToOutline`, emit `onTap({x, y, mask, outline})`.

#### `controls.js`
Builds DOM: buttons, sliders, status line, messages. Owns `TEXT` object with every user-facing string. Exposes:
```js
init(rootElement)
on(event, callback)            // 'play', 'pause', 'seek', 'speed', 'tapHolds', 'loadMain', 'loadGhost', etc
showMessage(text)              // updates status line (aria-live polite)
setButtonState(id, state)      // 'idle' | 'loading' | 'disabled' | 'done'
```

#### `recorder.js`
Exposes:
```js
async startSaveVideo(stage, player, onProgress)
async startSaveRouteCard(stage, holds, moves, result)
cancel()
```
Video: rewind to start marker, `canvas.captureStream(30)`, `MediaRecorder` with `video/webm;codecs=vp9` (fall back to `video/webm`), play once, download. Progress = `currentTime / duration`. Route card: await fonts, draw 1080×1920 to offscreen canvas, `toBlob()`, download PNG.

#### `pose.js`
Wraps MediaPipe Pose Landmarker. Exposes:
```js
async init()                   // loads from CDN
async detectFrame(videoElement, timestamp)
// returns {landmarks: Array<{x, y, z, visibility}>, worldLandmarks} or null
```
Runs on 180×320 downscaled copy. Body landmarks only: 11..16 (shoulders, elbows, wrists), 23..28 (hips, knees, ankles). No face.

#### `sound.js`
Web Audio synthesis. Exposes:
```js
init()                         // creates AudioContext, compressor, master gain
playRoomTone()
stopRoomTone()
playTouch(height, who)         // 'you' | 'ghost'
playOvertake(who)              // who took the lead
playFall()
playLights()
playHoldFound(height)
playTop()
```
All sounds as specified in DESIGN-DIRECTION §6. Ladder = A minor pentatonic, note = `round(heightFraction * 7)` of `[220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33]` Hz.

#### `look.js`
Reads CSS custom properties into `LOOK` object for canvas use:
```js
export const LOOK = {
  night0: '#080B0D',
  night1: '#10161A',
  // ... all tokens from DESIGN-DIRECTION §2.1
  // plus canvas-specific sizes from §4
};
```
Called once at startup: `const style = getComputedStyle(document.documentElement); LOOK.night0 = style.getPropertyValue('--night-0').trim();`

---

## Sequences

### Load a video
```
User clicks "Load your own video"
  → file input dialog
  → player.load(file, 'main')
  → video.onloadedmetadata
  → stage.setClips(mainVideo, ghostVideo)
  → buildWallPlate(mainVideo, 0, duration, 9)  [shows progress "Reading the wall: n of 9 frames."]
  → controls.showMessage("Tap a hold on the picture to light up the route.")
  → stage.draw() starts on requestVideoFrameCallback
```

### Tap a hold (colour clustering)
```
User switches "Tap holds" on, taps stage at (canvasX, canvasY)
  → taps converts to frame coords (x, y) [0..1 fractions]
  → stage.getPixels() returns 640-wide {data, width, height}
  → taps calls growRegion(img, seedX, seedY, {tolerance, maxRadius})
  → taps gets seed colour from 3×3 average
  → taps calls findColourClusters(img, seedColour, opts)
  → for each cluster: maskToOutline(mask) → outline
  → for each outline: holds.addHold({seed, colour, tolerance, outline, area, bbox, sampledColour})
  → stage.setHolds(holdList)
  → holds.serialise(holdList) → localStorage
  → controls.showMessage("9 yellow holds found. Tap a hold to remove it.")
  → stage.draw() animates outlines drawing on over 320 ms
```

### Play with ghost
```
User presses Play
  → player.play()
  → stage.draw() on each frame:
    - draw main video frame
    - if lightsOut: apply Lights grade, redraw holds
    - if ghostClip: draw ghost figure (mask, rim, aura)
    - draw trails (old + fresh)
    - draw hold outlines with breathing animation
    - if bodyTraceOn: draw skeletons
    - draw race clock + gap chip
    - draw height gauge
  → trace.setPlayhead(time, yourHeight, ghostHeight) updates the trace canvas
  → race.computeGap(yourPath, ghostPath, mainTime) updates the gap chip every frame
  → if leader changes: sound.playOvertake(newLeader), chip animates colour + pulse
  → if ghost falls: sound.playFall(), draw fall marker, chip shows "Ghost fell at m:ss.t"
```

### Body Trace on
```
User switches "Body trace" on (first time)
  → pose.init() [loads MediaPipe from CDN, shows "Finding your body in the video. This runs on your device."]
  → on each frame while playing:
    - pose.detectFrame(mainVideo, timestamp) → {landmarks} or null
    - pose.detectFrame(ghostVideo, ghostTimestamp) → {landmarks} or null
    - if landmarks: append to poseTrack, draw skeleton + trail
    - contact.detectContact(landmarks, holds) → contacts
    - if new contact: add move to moveList, sound.playTouch(height, who)
  → after 3 s of play: check success rate
    - if > 70%: continue
    - if < 70%: fall back to silhouette centroid, show "Body trace is using a simpler method on this clip."
```

### Beta Breakdown
```
When poseTrack has > 10 frames with landmarks:
  → build moveList from contact.detectContact() per frame
  → hesitation.computeHesitation(moveList) → Map<holdId, seconds>
  → for each hold: draw hesitation light (screen composite, alpha from seconds)
  → build result object: {moves, largestLoss, ghostFellOnMove}
  → controls shows move list in right column
  → trace.setData(yourPath, ghostPath, holds, moves) draws move marks
  → user clicks move row: seek to move, select hold, highlight row
```

### Save video
```
User presses "Save video"
  → await document.fonts.load() for all fonts used on stage
  → recorder.startSaveVideo(stage, player, onProgress)
  → player.seek(mainStart)
  → const stream = stage.canvas.captureStream(30)
  → const mediaRecorder = new MediaRecorder(stream, {mimeType: 'video/webm;codecs=vp9'})
  → mediaRecorder.start()
  → player.play()
  → on each frame: stage.draw() includes wordmark (bottom-left safe area)
  → onProgress updates button: "Saving, n of m seconds", progress bar fills
  → on player 'ended': mediaRecorder.stop()
  → on mediaRecorder 'dataavailable': collect chunks
  → on mediaRecorder 'stop': create Blob, download as `ghost-route-replay-YYYYMMDD-HHMM.webm`
  → button shows check for 1.4 s, then "Save again"
  → controls.showMessage("Saved ghost-route-replay.webm, 6.2 MB, to your downloads.")
```

### Save route card
```
User presses "Save route card"
  → await document.fonts.load()
  → offscreen canvas 1080×1920
  → find frame where climber is highest
  → draw: frame (Lights out), all holds with hesitation, both old trails, fall marker, your rim
  → draw gradient rgba(8,11,13,0) → 0.94 in bottom 600 px
  → draw wordmark, result line, stats, date
  → toBlob() → PNG
  → download as `ghost-route-card-YYYYMMDD-HHMM.png`
```

---

## Error Handling

| Situation | Message | Recovery |
|---|---|---|
| Unplayable file | "This video could not be opened. Try an .mp4 file saved from your phone." | Keep previous state |
| Tap on tiny/mixed area | "That spot is too small or too mixed. Try the middle of a hold." | No hold added |
| Outline too large | "This outline is very large. Try a lower colour setting." | Draw dashed amber, hold kept |
| MediaRecorder not supported | "This browser can't save video. Use your computer's screen recorder on the picture instead." | Replace button with hint |
| localStorage blocked | (silent) | Holds don't persist |
| Ghost shorter than main | (none) | Hold last frame or fade |
| MediaPipe fails to load | "Body trace could not be loaded. Check your internet connection." | Disable Body Trace switch |
| Pose fails on most frames | "Body trace is using a simpler method on this clip." | Fall back to silhouette centroid |
| Ghost file parse fails | "This ghost file could not be read. It may be from a different version." | Keep previous state |
| Camera moved (mask > 25% of frame) | "The camera moved in this clip, so the ghost is shown as a plain see-through layer." | Use fallback blend |

No stack traces or error codes on screen.

---

## Testing Strategy

### Unit tests (Node `node --test`)
One test file per `src/lib/` file. Use small synthetic images built in code.

- `region.test.js`: solid square found exactly; stops at maxRadius; tolerance 0 gives only identical pixels; seed outside image returns empty; noisy square still found.
- `colour-cluster.test.js`: finds 3 separate red blobs; ignores tiny blobs under minArea; returns at most 20 largest.
- `outline.test.js`: square mask gives 4-corner polygon after simplification; empty mask gives empty list; two blobs give the larger.
- `wallplate.test.js`: median of 3 frames with one moving object removes the object.
- `figuremask.test.js`: identical frame and plate give all-zero mask; frame with one colour changed gives mask at that pixel.
- `timemap.test.js`: at start, middle, before start (visible/hidden), after end (hold/fade), speed ratio 2.
- `race.test.js`: you ahead returns positive gap; ghost ahead returns negative; level within 0.15 s returns 'level'.
- `contact.test.js`: wrist within 0.08 of hold outline returns contact; outside returns null.
- `hesitation.test.js`: 3 moves on same hold totalling 2.1 s returns 2.1 for that hold.
- `holds.test.js`: add, remove, replace; serialise then parse returns same list; parse of garbage returns empty list.
- `ghostfile.test.js`: serialise then parse returns same data; parse of old version returns null.
- `blockmatch.test.js` (P2): patch moved by (3, -2) found with score near 0; a covered hold keeps its last good place; properties R-P2-6.1 (a shifted patch is found, the match stays in the window), R-P2-6.2 (no jump past the window, a poor match never moves a hold, a still camera never moves one), R-P2-6.3 (the move at a time is one of the readings).

### Manual checks (checklist in README.md)
- Load demo clips; tap five holds; play with ghost; Lights out; Body trace on
- Scrub on trace; click move row; save video; save route card
- Resize to 390 px, 1230 px, 1440 px; browser zoom 80% and 125% at 1230 px
- Check console for errors
- Text contrast (all pairs in DESIGN-DIRECTION §2.1)
- Keyboard: Tab through controls, arrow keys on trace, focus visible
- prefers-reduced-motion: no draw-on, no breathing, no drift
- Exported video: correct fonts, 30 fps, nothing outside safe area

### Hooks
Kiro hook runs `node --test` on save of any file under `src/lib/` or `test/`.

---

## Performance Budget

| Operation | Target | Method |
|---|---|---|
| Colour clustering (640 wide frame) | < 300 ms | BFS flood fill, up to 20 clusters |
| Wall plate (9 frames) | < 2 s | Sequential seeks, 180×320 |
| Figure mask per frame | < 15 ms | Colour distance on 180×320, main thread |
| Pose per frame | < 15 ms | MediaPipe at 180×320 |
| Stage draw | > 20 fps | requestVideoFrameCallback, two 1080p sources |
| Outline simplification | < 10 ms | Ramer-Douglas-Peucker, epsilon 1.2 |
| Contact detection per frame | < 2 ms | 4 landmarks × N holds distance checks |

Total JS per frame budget: < 50 ms (leaves room for browser compositing). Measure with Performance profiler on demo clips.

---

## Implementation Notes

### CSS custom properties as single source
All colours, spacing, radii live in `:root` in `styles.css`. `src/ui/look.js` reads them once at startup into a `LOOK` object that canvas code uses. No colour or size is typed in JS except the DESIGN-DIRECTION §4 canvas formulas (which reference `LOOK` tokens).

### Font loading
Before drawing text on canvas or recording, await:
```js
await Promise.all([
  '600 56px "Barlow Condensed"',
  '500 22px "Barlow Condensed"',
  '500 28px "Barlow"',
  '400 24px "Barlow"',
  'italic 500 22px "Spectral"'
].map(f => document.fonts.load(f)));
```

### Canvas text rendering
Clock uses tabular-nums and each character centred in its own cell to prevent jitter. Colour plates under text use `rgba(8,11,13,0.72)` for 5:1+ contrast on both pale and dark wall.

### Reduced motion
Check `window.matchMedia('(prefers-reduced-motion: reduce)').matches` at startup. If true: no draw-on, breathing fixed at 13u / 0.55, Lights instant, no chip pulse, no ring ping, no trail drift, no ghost slide on fall. Trails, charge, clock stay (they are information).

### localStorage keys
- `ghost-route:holds:<fileName>:<fileSize>` → serialised hold list
- `ghost-route:ghostStrength` → number 0.3..0.9
- `ghost-route:graveyard` → `{version: 'ghost-route-graveyard/1', attempts: [{id, when: 'YYYY-MM-DD HH:MM', sent, high (0..1), thumbT, ghost}]}`, newest first. `ghost` is the attempt's ghost file (as `ghostfile.js` writes it); `thumbT` is the moment the hips were highest, and the thumbnail is drawn from the ghost file at that moment (holds, hip path, ecto skeleton), so no video pixel is stored. At most 12 attempts and 1,000,000 characters (an attempt of the demo is about 54,000); the oldest go first. `lib/graveyard.js` reads, writes and trims it; `ui/graveyard.js` draws the thumbnails.
- `ghost-route:hints` → `"done"` once the three first-run hints were dismissed or followed to Play; they never show again
- a hold in the saved hold list may carry `tag`: one of `jug`, `crimp`, `sloper`, `pinch`, `foot` (an unknown tag is dropped on reading)

Never throw if localStorage is blocked. Wrap in try/catch, fail silently.

### Demo state
`samples/demo-holds.json`:
```json
{
  "holds": [ /* 9 holds with outlines as fractions */ ],
  "mainStart": 1.2,
  "ghostStart": 0.8
}
```
`samples/demo-pose.json`:
```json
{
  "main": [ /* pose track, 10 fps */ ],
  "ghost": [ /* pose track, 10 fps */ ]
}
```
Loaded when "Watch the demo climb" is pressed. The demo replays with Lights out, holds lit, skeletons, trails, race clock, at a fixed timing so the signature moment (§7) is repeatable.

---

## Deployment

Static files only. No server config needed. Works on:
- Netlify Drop
- Cloudflare Pages
- GitHub Pages (from root or `/docs`)
- Vercel
- Local: `npx serve` or `open index.html`

All paths in `index.html` are relative. MediaPipe and Google Fonts load from their CDNs (permitted by tech steering).

---

## End of Design Document
