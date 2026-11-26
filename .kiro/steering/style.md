---
inclusion: fileMatch
fileMatchPattern: ["**/*.css", "**/*.html", "src/ui/**/*.js"]
---

# Look and feel: "Afterglow"

**Concept:** the wall keeps a little light from every attempt. Touch charges, time fades.

**Two colours carry all meaning:** Ember (warm) is always you, now. Ecto (cold) is always your ghost, then. Chalk white is neutral light. No other hue is used for decoration.

**The one bold thing:** Lights out. The gym falls dark, the route's holds stay lit in their true colour, and two figures of light race up it.

## Colours (tokens in DESIGN-DIRECTION §2.1)
- Surfaces: `--night-0` (page), `--night-1` (columns, bars), `--night-2` (controls, hovered rows), `--line` (1 px dividers only), `--line-strong` (borders).
- Text: `--chalk` (primary), `--chalk-2` (secondary), `--chalk-3` (axis labels, hints), `--ink` (text on chalk, ember and ecto fills).
- Meaning: `--ember` (you, now; also focus and selected hold), `--ecto` (your ghost, then), `--alert` (problems only).
- All pairs meet WCAG AA. Contrast ratios in DESIGN-DIRECTION §2.1.

## Typography
Three families from Google Fonts (SIL OFL 1.1):
- **Barlow Condensed** 500, 600: numbers, labels, the race clock
- **Barlow** 400, 500: sentences, status line, move names
- **Spectral** italic 400, 500: the promise, "your ghost fell here", the result line on the route card

Six sizes (DESIGN-DIRECTION §2.2): 12, 14, 16, 20, 28 (clamp 22–28), 44 (clamp 32–44). Sentence case everywhere. No all-capitals, no letter-spaced labels, no chains longer than two parts. Numbers use tabular-nums.

## Spacing and radii
4 px grid: 4, 8, 12, 16, 24, 32. Radii: 4 px (chips, sliders), 6 px (buttons, inputs), 10 px (the frame around wall plus trace). Columns have no radius and no box, separated by 1 px `--line` dividers.

## Controls
Height 40 px desktop, 44 px phone. Padding 0 16 px. Every control has a text label (icon 18 px to the left, 8 px gap).
- **Primary:** `background: var(--chalk); color: var(--ink)`. Hover: `#FFFFFF`. No shadow, no glow.
- **Secondary:** transparent, `1px solid var(--line-strong)`, text `--chalk`. Hover: `background: var(--night-2)`.
- **Switch buttons** (Lights, Sound, Body trace): secondary style; when on, `--night-2` background and 6 px ember dot before label; label states the state ("Lights out", "Sound on").
- **Focus:** `outline: 2px solid var(--ember); outline-offset: 2px`. Never remove without this replacement.
- **Slider:** track 4 px `--line-strong`, filled part `--chalk`, thumb 16 px `--chalk` circle, hit height 40 px.

## The glow rule
**Nothing outside the picture glows.** No `box-shadow` glow, no `text-shadow`, no gradient text, no blurred coloured blobs behind panels. The CSS uses no shadows at all. Light lives on the wall.

## Layout
See DESIGN-DIRECTION §3 for three-column desktop (wall, trace, results/moves), narrower and phone breakpoints. One dark theme, English only.

## Graphics on the stage
See DESIGN-DIRECTION §4 for draw order, Lights out blend, ghost figure (hollow light with rim and aura), hold outlines (under-line, bloom, core, breathing, charge, hesitation light), skeleton, trails (fresh and old, with ecto drift), race clock and gap chip, fall marker, route card.

## Motion (DESIGN-DIRECTION §5)
Two easings: out = `cubic-bezier(0.23, 1, 0.32, 1)`, glide = `cubic-bezier(0.32, 0.72, 0, 1)`. Animate only `transform` and `opacity`, each property's duration written separately. Hold outline draws on over 320 ms. Lights switch 600 ms. Leader change 180 ms colour, 220 ms pulse. Ghost fall 900 ms slide and fade. `prefers-reduced-motion: reduce` disables draw-on, breathing, drift, pulse, ping; keeps trails, charge, clock (they are information).

## Sound (DESIGN-DIRECTION §6)
Web Audio only, no files. Off by default. Height is pitch (A minor pentatonic). Room tone (low sines, slow beat), your touch (bell at note × 2), ghost's touch (bell an octave under yours with delay), overtake (band-pass sweep), fall (sine glide and soft landing), lights out (breaker), hold found (fingertip on glass), the top (three-note chord). No stingers, screams, organ, heartbeat or thunder.

## What must not happen (DESIGN-DIRECTION §8)
No stock Halloween (pumpkins, bats, skulls). No horror fonts. No red-and-green for lead. No glow outside the canvas. No landing-page hero. No box inside a box. No spinner (show real progress). No jargon on screen (see §8.10 for the banned words list). No graphic may cover the climber's hands or feet.
