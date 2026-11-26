# Demo clips

Small demo clips for the "Watch the demo climb" button.

## Files

- `climb-now.mp4`: the main climb (23.6 s, 720 × 1280, no audio)
- `climb-before.mp4`: the earlier attempt, shown as the ghost (30 s, same framing, ends in a fall)
- `climb-now-first.jpg`: the first frame of `climb-now.mp4`, shown behind the first-run plate
- `demo-holds.json`: the yellow holds of the route (outlines as fractions of the frame) and the two start markers
- `demo-pose.json`: the saved body reading of both clips, so the demo needs no pose model (made by `tools/make-pose.mjs`)
- `demo-wall.json`: the saved reading of the wall, so the demo starts at once (made by `tools/make-wall.mjs`)

## Source

Filmed for Ghost Route in one gym, from the same spot, with no face in the picture. Each clip is under 8 MB.

## Rebuilding `demo-holds.json` and the first frame

`node tools/make-demo.mjs` (needs `ffmpeg`). It taps the lowest yellow hold on a wall picture built from the main clip, keeps the yellow holds on the route, and finds each climber's first movement for the start markers.
