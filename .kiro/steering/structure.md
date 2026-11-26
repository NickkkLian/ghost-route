---
inclusion: always
---

# Project structure and conventions

```
/
  index.html              the whole page (one screen, no routing)
  styles.css              all styles; colour variables on :root
  src/
    main.js               starts the app, wires the parts together
    lib/                  pure functions, no DOM, unit tested
      region.js           grow colour region from a tapped pixel -> mask
      colour-cluster.js   find all holds of similar colour on the wall
      outline.js          mask -> border points (ordered polygon)
      wallplate.js        per-pixel median of 9 frames -> static background
      figuremask.js       colour distance from plate -> alpha mask
      timemap.js          main time -> ghost time, given start markers and speed
      race.js             compare heights at same elapsed time -> gap
      contact.js          detect which hand/foot reaches which hold (from pose + holds)
      hesitation.js       time spent on each hold
      blockmatch.js       (P2) track a patch between two frames
      holds.js            hold list helpers: add, remove, rename, serialise
      ghostfile.js        serialise/parse pose track + holds to JSON
    ui/                   DOM and canvas code
      player.js           two <video> elements, play/pause/scrub/speed, sync
      stage.js            the drawing canvas: video, Lights, ghost figure, hold glows, trails, skeleton, clock, gauge
      trace.js            the height trace canvas: both climbs' lines, move marks, scrubber
      taps.js             pointer events on the canvas -> hold taps
      controls.js         buttons, sliders, messages; TEXT object for all UI strings
      recorder.js         MediaRecorder export (video and route card)
      pose.js             MediaPipe Pose Landmarker wrapper
      sound.js            Web Audio synthesis (room tone, touches, overtake, fall, lights)
      look.js             reads CSS custom properties into LOOK object for canvas use
  test/                   one file per src/lib file, `*.test.js`
  samples/                small demo clips (under 8 MB each), demo-holds.json, demo-pose.json, README with source
  docs/
    design/               logo.svg, mark.svg, ref images
    BRIEF-v2.md           product brief with P0/P1/P2 features
    DESIGN-DIRECTION.md   binding art direction ("Afterglow")
    DEMO-SCRIPT.md        (hackathon material)
    WRITEUP-DRAFT.md      (hackathon material)
  .kiro/                  steering, specs, hooks (committed on purpose)
  README.md               what it is, how to run, how to deploy, how Kiro built it
  LICENSE                 MIT
```

## Conventions
- File names are lowercase with no spaces. One concern per file.
- JavaScript: ES modules, `const` by default, no classes unless state needs it, JSDoc comment on every exported function (what goes in, what comes out).
- A pure function never reads `document`, `window` or a canvas. If it needs pixels it takes `{ data, width, height }`.
- CSS: colour, spacing and radii are variables on `:root` (see DESIGN-DIRECTION §2). Dark theme only. No inline styles in JS except computed values (positions, transforms). Animate only `transform` and `opacity`; write each property's duration separately.
- UI text lives in one object in `src/ui/controls.js` (`TEXT`) so wording can be changed in one place. Plain words, no jargon (see DESIGN-DIRECTION §8.10).
- Commit messages: what changed and why, one line, plus a body when needed. Mention the spec task ID when a commit finishes one.
- Keep the root clean: no stray notes, no screenshots, no videos except the small ones in `samples/`.
- Never add `.kiro/` to `.gitignore`. Judges read it.
