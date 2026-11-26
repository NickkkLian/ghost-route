---
inclusion: always
---

# Product: Ghost Route v2

## What it is
Ghost Route turns one phone video of a bouldering problem into a haunted training replay. You see the route's holds glowing, your body traced in light, and your earlier attempt climbing beside you as a ghost, with a race clock and a move-by-move breakdown of where the earlier attempt lost time or fell.

Hackathon: Kiroween, category Frankenstein. It stitches together four technologies that do not usually meet: classic computer vision (region growing, background subtraction, block matching), on-device machine-learning pose estimation, video compositing and recording, and synthesized sound.

The haunted look serves the function: the "ghost" is the earlier attempt and the "ectoplasm" is the body trail.

## Who uses it
Indoor boulderers who film their attempts on a leaned phone and want to see why one attempt worked and another did not, without a coach. Everything runs in the browser on-device; no video ever leaves the device.

## The one-sentence promise
"Tap the holds once, and watch your old self climb beside you as a ghost."

## Features by priority (P0 must ship before P1; P1 before P2)

**P0: must ship (the demo depends on them)**
- Route Lens: tap one hold, every hold of the same colour lights up
- Ghost Race: earlier attempt plays as a see-through ghost with a live race clock
- Haunted Replay export: record the composited result to video
- One-click demo with sample clips

**P1: makes it complete**
- Body Trace: pose skeleton and ectoplasm trail using MediaPipe Pose Landmarker (on-device)
- Beta Breakdown: auto-detect which hand/foot reaches which hold, move list, side-by-side timeline, hesitation heat
- Route Card: shareable poster image with glowing holds, trails, stats
- Compare modes: Ghost overlay or Side by side
- Echo trail and strobe still: last 1 s fades behind the climber; card shows evenly spaced positions
- Ghost file: export/import pose track and holds without video, so a friend can send their ghost

**P2: polish if time allows**
- Sound: synthesized with Web Audio, no audio files
- Guided first run: three-step hint layer
- Numbered beta on card: holds numbered in reach order with optional type tags
- Joint-angle strip: elbow and knee angles over time
- Attempt graveyard: local list of past attempts

## Must not do
- No server, no database, no login, no analytics, no tracking.
- No copied code from any other project. This app is written fresh by Kiro from the specs in `.kiro/specs/`.
- No feature outside the spec without adding it to the spec first.

## Tone and look
"Afterglow": the wall keeps a little light from every attempt. Touch charges, time fades. Ember (warm) is always you, now. Ecto (cold) is always your ghost, then. Chalk white is neutral light. The one bold thing: Lights out, the gym falls dark, the route's holds stay lit in their true colour while two figures of light race up it. Plain words on every label; every message tells the user what happened and what to do next.

## Success looks like (for the 3-minute demo)
A judge who has never climbed understands within ten seconds: a climber on the wall, the route glowing, and a hollow figure of pale green light climbing beside them, with a race clock showing who is ahead.
