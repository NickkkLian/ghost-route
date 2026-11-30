# Ghost Route: design direction

Written 2026-11-25 for the Kiro agent that builds the screens. Follow it section by section, in order. Every number here is meant to be typed into code as it stands; where a number was not tested on a real render it says "not run".

**Where this differs from `.kiro/steering/style.md`** (the owner decides whether steering is updated; until then, build to this file and list these six in the hand-back):

| # | style.md says | This file says | Why (measured) |
|---|---|---|---|
| 1 | Never darken the video frame | A **Lights** switch: "Lights on" is the footage as filmed; "Lights out" dims the gym and keeps the route lit (§4.2) | A line of light on this gym's pale wall has 1.1:1 to 1.6:1 contrast (sampled wall `#c8c0b0`). Light needs dark to be seen. The as-filmed view stays one tap away. |
| 2 | Ghost = whole second frame at 35%, cyan `#9be7ff`, multiply tint | Ghost = **only the climber's figure**, cut out with a wall plate, tinted pale green `#A8FFD9` (§4.3). The 35% whole-frame blend stays as the fallback | A whole-frame blend also makes the live climber 35% see-through (visible in the contact sheet). The climber wears black, so a multiply tint changes nothing on the figure. Cyan sits closest to the blue holds (CIE76 colour distance 45; the green chosen here is 54 or more from every hold colour sampled on the wall). |
| 3 | Hold glow = cyan | Hold glow = chalk white with a dark under-line (§4.4) | Gym holds use every strong colour, so the glow carries no hue. Colour is kept for two meanings only: you and your ghost. |
| 4 | One slim control row, picture takes most of the width | Three columns on desktop: wall, height trace, moves (§3) | The clips are 9:16. At 1440×900 the picture can only be 425 px wide; the other 1,000 px must do work. |
| 5 | Only one animation (200 ms fade) | The motion table in §5 | The demo video is a judged criterion. |
| 6 | Primary button has a cyan glow; hover `#2a2a2a` | Nothing outside the picture glows (§2.5) | The glow is the product's subject. Spending it on a button cheapens it. |

---

## 1. The concept

**Afterglow. The wall keeps a little light from every attempt, and Ghost Route is the camera that can see it.**

One physical rule drives every graphic, sound and animation: **touch charges, time fades.**

- A hold glows because climbers have touched it. It flares when a hand lands and settles back. Holds where someone hesitated hold more light.
- The ghost is the light the earlier attempt left on the wall: a hollow figure of pale green light.
- The trail is the light the hips left behind: bright where they just were, a thin line where they were long ago.
- Sounds ring on touch and decay. Nothing loops except the room tone.

The haunting is in what the camera reveals. The instrument itself is sober, borrowed from race broadcast graphics: a clock, a gap, a gauge, two competitors with one colour each.

**Two colours carry all meaning.** Ember (warm) is always **you, now**. Ecto (cold) is always **your ghost, then**. Chalk white is neutral light. No other hue is used for decoration.

**The one bold thing** (the signature element): the Lights go out, the gym falls dark, and the route's holds stay lit in their true colour while two figures of light race up it. Everything else in the design holds back so that this lands.


---

## 2. Tokens

### 2.1 Colour (put in `:root` in `styles.css`, replacing the current block)

```css
:root {
  /* surfaces */
  --night-0: #080B0D;   /* page */
  --night-1: #10161A;   /* columns, bars */
  --night-2: #19222A;   /* controls, hovered rows */
  --line: #2A3640;      /* dividers only (decorative, 1 px) */
  --line-strong: #627583; /* borders of inputs and secondary buttons */
  /* text */
  --chalk: #EEF2EC;     /* primary text, hold glow */
  --chalk-2: #AAB6B2;   /* secondary text */
  --chalk-3: #8B9895;   /* axis labels, hints */
  --ink: #0B0E10;       /* text on chalk, ember and ecto fills */
  /* meaning */
  --ember: #FFC27A;     /* you, now; also keyboard focus and the selected hold */
  --ember-deep: #B8621B;
  --ecto: #A8FFD9;      /* your ghost, then */
  --ecto-deep: #1E7A66;
  --alert: #FF9B8A;     /* problems only */
}
```

Contrast, computed with the WCAG formula (`night-0 / night-1 / night-2`):

| Text colour | Ratio | Passes |
|---|---|---|
| `--chalk` | 17.4 / 16.1 / 14.2 | AA and AAA |
| `--chalk-2` | 9.4 / 8.7 / 7.7 | AA and AAA |
| `--chalk-3` | 6.6 / 6.1 / 5.4 | AA |
| `--ecto` | 16.9 / 15.6 / 13.8 | AA and AAA |
| `--ember` | 12.5 / 11.5 / 10.2 | AA and AAA |
| `--alert` | 9.7 / 9.0 / 7.9 | AA and AAA |
| `--line-strong` (a border, needs 3:1) | 4.1 / 3.8 / 3.4 | yes |
| `--ink` on `--chalk` / `--ember` / `--ecto` | 17.1 / 12.2 / 16.6 | AA and AAA |

`--line` is 1.3:1 to 1.6:1 on purpose: it only separates columns and never marks a control.

### 2.2 Type

Three families, all on Google Fonts under the SIL Open Font License 1.1 (licence stated from memory: check each family's page on fonts.google.com before the release).

| Role | Family | Weights | Used for |
|---|---|---|---|
| Numbers and labels | **Barlow Condensed** | 500, 600 | the race clock, times, axis labels, stats, button labels |
| Reading text | **Barlow** | 400, 500 | sentences, the status line, move names |
| The ghost's voice | **Spectral** italic | 400, 500 | only three places: the promise line on first run, "your ghost fell here", the result line on the Route Card |

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500&family=Barlow+Condensed:wght@500;600&family=Spectral:ital,wght@1,400;1,500&display=swap" rel="stylesheet">
```

Better for the "nothing leaves your device" promise and for offline use: self-host the six `.woff2` files in `assets/fonts/` with the licence text beside them. The files were not downloaded while writing this (that needs the owner's yes); use the link above until they are in the repository.

Fallback stacks: `"Barlow Condensed", "DIN Condensed", "Arial Narrow", sans-serif` · `"Barlow", system-ui, sans-serif` · `"Spectral", Georgia, serif`.

**The canvas must wait for the fonts.** Before the first draw and before every export: `await Promise.all(['600 56px "Barlow Condensed"', '500 22px "Barlow Condensed"', '500 28px "Barlow"', '400 24px "Barlow"', 'italic 500 22px "Spectral"'].map(f => document.fonts.load(f)))`. Otherwise the recorded video carries the fallback font.

One size scale, six steps, nothing between them:

| Token | Size | Line height | Used for |
|---|---|---|---|
| `--t-12` | 12 px | 16 | axis labels only |
| `--t-14` | 14 px | 20 | secondary text, move rows, chips |
| `--t-16` | 16 px | 24 | body, buttons, the status line |
| `--t-20` | 20 px | 26 | column titles, the promise line on phone |
| `--t-28` | `clamp(22px, 1.9vw, 28px)` | 1.2 | stat values, the promise line on desktop |
| `--t-44` | `clamp(32px, 3vw, 44px)` | 1.0 | the result time in the right column |

Sentence case everywhere. No all-capitals labels, no letter-spaced small labels, no " / " or " · " chains longer than two parts. Numbers always use Barlow Condensed with `font-variant-numeric: tabular-nums`.

### 2.3 Spacing and radii

- Spacing, a 4 px grid: `--s-1: 4px; --s-2: 8px; --s-3: 12px; --s-4: 16px; --s-6: 24px; --s-8: 32px`. No other gaps.
- Radii: `--r-chip: 4px` (chips, sliders, the canvas clock plate), `--r-ctl: 6px` (buttons, inputs), `--r-frame: 10px` (the one frame around wall plus trace). Columns have no radius and no box: they are separated by one `--line` divider. Never a box inside a box.

### 2.4 Controls

- Height 40 px on desktop, 44 px on phone. Padding `0 16px`. Label Barlow Condensed 600, 16 px. Icon 18 px to the left of the label, 8 px gap. Every control has a text label.
- **Primary** (one per state): `background: var(--chalk); color: var(--ink)`. Hover: `background: #FFFFFF`. No shadow, no glow.
- **Secondary**: transparent, `1px solid var(--line-strong)`, text `--chalk`. Hover: `background: var(--night-2)`.
- **Switch buttons** (Lights, Sound, Body trace): secondary style; when on, `background: var(--night-2)` and a 6 px ember dot before the label; the label states the state ("Lights out", "Sound on").
- Pressed: `transform: scale(0.97)`, 120 ms. Disabled: 45% opacity, `cursor: not-allowed`.
- Focus (keyboard): `outline: 2px solid var(--ember); outline-offset: 2px`. Never remove an outline without this replacement.
- Slider: track 4 px `--line-strong`, filled part `--chalk`, thumb 16 px `--chalk` circle, hit height 40 px.

### 2.5 The glow rule

**Nothing outside the picture glows.** No `box-shadow` glow, no `text-shadow`, no gradient text, no blurred coloured blobs behind panels. The CSS uses no shadows at all. Light lives on the wall.

### 2.6 One source for the values

CSS custom properties are the single copy. The canvas reads them once at start-up (`getComputedStyle(document.documentElement)`) into a `LOOK` object in `src/ui/look.js`; the canvas numbers in §4 live in the same file. No colour or size is typed anywhere else.

---

## 3. Layout

One dark theme (the glow needs it) and English only: no theme or language buttons. The header carries the two switches that matter here, Lights and Sound.

### 3.1 Desktop (width 1100 px and up)

```
┌─ header 48 ───────────────────────────────────────────────────────────────────────┐
│ [mark] Ghost Route   ● You: climb-now.mp4   ○ Ghost: climb-before.mp4 · Line up   │
│                                    Stays on this device   [Lights out] [Sound off]│
├───────────────┬───────────────────────────────────────────┬───────────────────────┤
│               │  Height trace: how high each climb was    │  Result               │
│   The wall    │  at each second                           │  0:22.4   7.1 s ahead │
│   stage       │                                           │  Time · Moves · High  │
│   canvas      │                                           ├───────────────────────┤
│   9:16        │   you ───────  ghost ·······              │  Moves                │
│               │   time →                                  │  4  Right hand   +3.4 │
│               │                                           │  5  Left hand    +4.3 │
│               │   (click or drag anywhere to scrub)       ├───────────────────────┤
│               │                                           │  [card]  [Save video] │
├───────────────┴───────────────────────────────────────────┤  [Save route card]    │
│ [Play] 0:14.2 of 0:28.0  [0.25×|0.5×|1×] [Tap holds] [Body trace]                 │
│ One status sentence, always here.                                                 │
└───────────────────────────────────────────────────────────────────────────────────┘
```

```css
.desk { display: grid; height: 100dvh; padding: 0 16px 16px; gap: 0 16px;
  grid-template-rows: 48px minmax(0, 1fr) 56px 24px;
  grid-template-columns: auto minmax(360px, 1fr) clamp(336px, 26vw, 400px); }
.frame { grid-column: 1 / 3; grid-row: 2; display: flex; }   /* stage + trace in one frame */
.stage { height: 100%; aspect-ratio: var(--clip-w) / var(--clip-h); }  /* 9 / 16 for the demo clips */
.trace { flex: 1; min-width: 0; }
.right { grid-column: 3; grid-row: 2 / 5; }                 /* runs to the bottom, beside the transport */
.transport { grid-column: 1 / 3; grid-row: 3; }
.status { grid-column: 1 / 3; grid-row: 4; }
```

- The stage and the trace share one frame (`--r-frame`, `overflow: hidden`, 1 px `--line` border) with **no gap between them**: the chart starts where the picture ends, so the wall reads as unrolling into time.
- Sizes from the grid maths:

| Window | Stage | Trace | Right column |
|---|---|---|---|
| 1230 × 700 | 313 × 556 | 533 wide | 336 |
| 1440 × 900 | 425 × 756 | 593 wide | 374 |
| 1920 × 1080 | 527 × 936 | 945 wide | 400 |

- The right column: result block (fixed height), moves list (as tall as its rows; it scrolls only when the window is short, never under 120 px), then the route card block, which takes the height that is left (never under 180 px). A climb with hands and feet on nine holds gives about 17 moves, which fills the column at every size in the table; with only 9 rows at 1920 × 1080 the card preview grows to 360 px and about 100 px stays free under it.
- A landscape clip: the stage spans the first two columns at its own aspect ratio and the trace sits under it, 160 px tall; the right column is unchanged.
- Browser zoom must work both ways: size nothing from `100vw` except through the grid above.

**Header.** Left: `docs/design/mark.svg` at 24 px, then the flat wordmark `docs/design/logo-small.svg` at 18 px tall (the full `logo.svg` with its afterimages is for 32 px and taller: the saved video, the route card, the README). Middle: two clip chips, each a 8 px dot (ember filled for You, ecto ring for Ghost), the file name (middle-truncated at 22 characters), and for the ghost chip a "Line up" text button that opens the start-marker popover (§3.3, state 4). An empty ghost chip reads "Load an earlier attempt". Right: the sentence "Stays on this device" in `--chalk-2` (14 px, with a 16 px lock icon; hover or tap shows "Your videos are read by this page only. Nothing is uploaded."), then the Lights and Sound switch buttons.

**The height trace** (canvas or SVG, its own module):

- Vertical axis = share of the climb: the start hold (0%) at the bottom, the top hold (100%) at the top, with 8% of the plot height kept free above and below. Do not align it to the picture's pixels: in the demo footage the route covers only the top third of the frame, and an aligned chart would be two-thirds empty. Horizontal axis = seconds since each climb's start marker, from 0 to the longer climb; ticks every 5 s, labels `0:05` in `--t-12` `--chalk-3` along the bottom, inside the plot.
- Hold rows: one 1 px line per hold at its centre height, `--chalk` at 10% opacity. In a 28 px gutter at the left edge, a 8 px dot in the hold's own sampled colour.
- No title. A legend in the top-left of the plot, 14 px: a short ember line and "You", a short dotted ecto line and "Ghost". While the playhead runs through it (the first seconds of a race) the legend sits in the top-right instead, so the two never overlap.
- Your line: 2 px solid `--ember`. Ghost line: 2 px `--ecto`, dotted (`dash 1, 6`, round caps). Both smoothed (moving average over 0.3 s).
- Between the two lines, fill with the colour of whoever is higher at that moment, 10% opacity. A wide band is where time was lost.
- Move marks (when Beta Breakdown has data): 6 px dots on each line at each contact; filled for hands, ring for feet. The selected move's dot is 10 px with a 1 px `--chalk` ring.
- The ghost's fall: its line ends in an 8 px ring and a 40 px line straight down fading to nothing, with the label "fell here, 0:29.5" in Spectral italic 14 px `--ecto`.
- Playhead: 1 px `--chalk` vertical line, 9 px square handle at the top, the time beside it in Barlow Condensed 600 14 px. A 6 px ember dot and a 6 px ecto ring ride the two lines at the playhead.
- It is the scrubber: click or drag anywhere to seek. `role="slider"`, arrow keys move 0.1 s, Shift + arrow 1 s, `aria-valuetext` such as "14.2 seconds, you are 0.8 seconds ahead". There is no second scrub bar on desktop.

**Right column.** Three blocks separated by `--line`, padding 16 px:

1. Result. The live time in `--t-44` Barlow Condensed 600. Beside it the gap chip (same rules as the canvas chip, §4.8). Under it one row of three stats, each value in `--t-28` with its label in `--t-14` `--chalk-2` directly under the value, the three packed left with 24 px between them: Time, Moves, High point.
2. Moves. A title "Moves" in `--t-20`, then one row per move, 36 px tall. The list is one grid, `grid-template-columns: 20px max-content max-content minmax(48px, 1fr)` with 8 px gaps, and each row is a subgrid of it, so the fields sit against each other and the last one takes whatever width is left:
   - the number (`--chalk-3`);
   - the move in words: "Right hand to hold 4";
   - the gap on that move, right-aligned, Barlow Condensed 600: "+3.4 s" in `--ember` when you were faster, "−1.2 s" in `--ecto` when the ghost was. Never empty: "level" on the shared start, "no ghost" (Barlow 400, 13 px, `--chalk-3`) on moves the ghost never reached, an ecto ring and "fell" on the move where it fell;
   - a gap bar: a 6 px track in `--night-2` with a centre tick; the bar grows right in ember or left in ecto from the centre, and the largest gap in the list fills half the track.
   - Each climb's own times for the move are in the row's tooltip and on the trace, not in the row. Hover or focus: `--night-2`. Click or Enter: seek to the move and select its hold. The move with the largest loss has a 3 px `--ecto` bar at its left edge.
3. Route card and saving. Left: a live preview of the route card (§4.10), 9:16, as tall as the block allows up to 360 px and never wider than 55% of the column; clicking it opens the card on the stage (state 7). Right of it, top-aligned: the result line (Spectral italic 500, `--t-20`, for example "Beat my ghost by 7.1 s"), then two full-width buttons 8 px apart: "Save video" (primary once a ghost is loaded) and "Save route card" (secondary).

**Transport row** (56 px): Play or Pause (primary until a ghost is loaded, then secondary), the time `0:14.2 of 0:28.0`, a three-part speed control `0.25× 0.5× 1×` (sliding pill, 320 ms, `cubic-bezier(0.32, 0.72, 0, 1)`), "Tap holds" switch, "Body trace" switch. Controls pack from the left with 8 px gaps. Under it the **status line** (24 px, `--t-16`, `aria-live="polite"`): exactly one plain sentence at any time, which says what just happened or what to do next.

### 3.1b Zoom to the route (recommended; a scope addition that needs the owner's yes)

In the demo footage the climber is about one eighth of the frame's height, and the bottom 60% of the frame is lower wall and floor. At 1440 × 900 that makes the climber about 90 px tall. Broadcast practice is to reframe on the action.

- Once holds exist, the stage draws only the rectangle around all holds and both figures' paths, padded by 12% on each side and clamped to the frame. The stage's `aspect-ratio` follows that rectangle, so the grid in §3.1 needs no change. For the demo clips the rectangle is about 260 × 370 of the 360 × 640 working frame: the climber is drawn 1.7 times larger.
- A "Whole picture" switch in the transport row turns it off. The change animates the source rectangle over 400 ms (glide).
- The saved video and the route card always use the whole 9:16 frame.
- Cost: every draw takes a source rectangle, and taps are mapped through it. If this is not approved, nothing else in this file changes.

### 3.2 Narrower windows

- **700 to 1099 px:** two columns. Left: the stage. Right: the trace on top (40% of the height), then the right column's three blocks under it.
- **Under 700 px (phone portrait, checked at 390 × 844):** one column.
  - Header 44 px: the mark only, then Lights and Sound (icon plus one-word label), all 44 px tall.
  - Stage: full width, 9:16 (390 × 693). The clock, gauge and markers are already on the canvas, so nothing else is needed to follow a race.
  - A bar pinned to the bottom of the screen (`position: sticky; bottom: 0`, `--night-1`, 108 px plus the safe-area inset): a 48 px mini trace (the same chart, no labels, it is the scrubber) and a 52 px row with Play, the speed control and "Tap holds".
  - Under the stage, reached by scrolling: a three-part switch "Moves", "Route card", "Set up" and the chosen block. The status line sits directly above the pinned bar.
  - No horizontal scroll at 390 px with the demo clips loaded and all nine holds tapped.

### 3.3 Every state

| # | State | Stage | Trace | Right column | Status line |
|---|---|---|---|---|---|
| 1 | **First run** | First frame of `samples/climb-now.mp4` as filmed (Lights on), no holds. Centred on it, a plate (`rgba(8,11,13,0.72)`, radius 10 px, 24 px padding; chalk text on it is 9.6:1 over the pale wall) holding a column 280 px wide: the promise in Spectral italic `--t-28` "Tap the holds once, and watch your old self climb beside you as a ghost." then "Watch the demo climb" (primary) and "Load your own video" (secondary), 12 px apart | Axes drawn, no lines. One dotted ecto diagonal at 25% opacity as a placeholder | No steps list. The three steps ("Tap a hold on the picture", "Load an earlier attempt", "Press play") appear one at a time beside their own control once your own video is loaded (row 2), never on the demo | "Nothing is uploaded. Your video stays on this device." |
| 2 | **Loading a clip** | The first frame fades up from black over 400 ms (the picture "develops"). A 2 px `--chalk` line along the bottom edge of the stage fills left to right with real progress. No spinner | Unchanged | Unchanged. On your own video, step 1 shows as one line beside "Tap holds" ("1 of 3", the step, "×") with a 1 px ember ring on the button; the picture edge pulses three times | "Reading the wall: 4 of 9 frames." |
| 3 | **Route Lens** (Tap holds on) | Lights on, paused. Pointer is a 28 px ring. Each tap draws the outline (§5). Hold numbers show. A bar slides up over the bottom 56 px of the stage (plate `rgba(8,11,13,0.82)`): colour swatch, "Yellow, 9 holds", the slider "How much colour to include", "Undo", "Done" | Hold rows and their colour dots appear as holds are added | Result block shows the route: swatch, hold count, "Saved on this device" | "Tap one yellow hold and the whole route lights up." then "9 yellow holds found. Tap a hold to remove it." |
| 4 | **Ghost Race playing** | Lights out (§4.2). Ghost figure, hold glow, clock, gauge. "Line up" popover (from the ghost chip): two rows "Your climb starts at 0:01.2" and "The earlier climb starts at 0:00.8", each with "Set to now" and a ±0.1 s stepper | Both lines draw as the playhead moves; the rest of each line is shown at 35% opacity | Live result; moves list if available | "You are 0.8 s ahead of your ghost." (updates at most once a second) |
| 5 | **Body Trace on** | Adds both skeletons and both trails (§4.5, §4.6) | Unchanged | Unchanged | First time: "Finding your body in the video. This runs on your device." |
| 6 | **Beta Breakdown** | Paused or playing. The selected move's hold is ember; hesitation light on every hold (§4.4) | Move marks, the shaded gap, the fall | Moves list is the focus; the row of the largest loss is marked with a 3 px ecto bar at its left edge | "Your ghost lost 3.4 s on move 4." |
| 7 | **Route Card** (click the card preview) | The stage shows the poster (§4.10) in the same 9:16 footprint; cross-fade 400 ms (View Transitions where supported, otherwise swap at once) | Dimmed to 35% | The card block's buttons become "Save route card" (primary) and "Back to the climb" | "Your route card is ready." |
| 8a | **Saving a video** | Plays once from the start marker. A 2 px ember line along the top edge of the stage fills with progress. All controls are disabled except "Cancel" | Playhead follows | "Save video" becomes a bar that fills from the left and reads "Saving, 12 of 28 seconds" | "Saving your replay. Keep this tab open." |
| 8b | **Saved** | Holds the last frame | Unchanged | The button reads "Saved" with a drawn check for 1.4 s, then "Save again". Under it "Save route card" becomes primary | "Saved ghost-route-replay.webm, 6.2 MB, to your downloads." |
| 8c | **Saving not supported** | Unchanged | Unchanged | The button is replaced by the sentence | "This browser can't save video. Use your computer's screen recorder on the picture instead." |
| 9 | **A problem** | Unchanged | Unchanged | Unchanged | The sentence from the spec's error table, with a 16 px `--alert` icon. Text stays `--chalk`. |

Lights follow the state: on while tapping holds (true colour is needed), out while a race plays. The Lights button overrides this, and the override holds for the session.

---

## 4. Graphics drawn on the video canvas

All sizes are for a 720-wide frame. Multiply every length by `u = canvas.width / 720`. Colours are the tokens in §2.1.

Safe area: 29u (4%) left and right, 77u (6%) from the top, 102u (8%) from the bottom. Nothing but the footage, hold glow and trails goes outside it.

### 4.1 Draw order, bottom to top

1. the main video frame
2. the Lights grade (when out)
3. the route's holds redrawn from the frame (when out)
4. hesitation light inside holds
5. the ghost figure, its rim and aura
6. your rim (when out)
7. old trails (ghost under you)
8. hold outlines
9. skeletons (ghost under you)
10. fresh trails and the hip dots
11. the fall marker
12. the height gauge
13. the race clock and gap chip
14. the wordmark (saved video only: `logo.svg` 150u wide, 70% opacity, bottom-left inside the safe area)

### 4.2 Lights out

`k` runs from 0 (on) to 1 (out).

```js
// A. take 60% of the colour away
ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 0.6 * k;
ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
// B. darken and cool
ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1;
ctx.fillStyle = mix('#FFFFFF', '#3F4C5E', k); ctx.fillRect(0, 0, W, H);
// C. the route stays lit: redraw the untouched frame inside each hold outline
ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k;
ctx.save(); ctx.beginPath(); for (const h of holds) addPath(ctx, h.outline); ctx.clip();
ctx.drawImage(mainVideo, 0, 0, W, H); ctx.restore(); ctx.globalAlpha = 1;
```

Result on the demo wall (computed from the sampled pixels): the pale wall drops from luminance 0.53 to 0.04, so chalk and ecto lines read at about 10:1 and ember at 7.4:1, against 1.1:1 to 1.6:1 with the lights on. The `saturation` blend mode was not run in a browser while writing this; if it misbehaves, skip step A and use `#36414F` in step B.

### 4.3 The figures (ghost and you)

Two small helpers per clip, both pure functions with unit tests:

- **Wall plate:** when a clip loads, read 9 frames evenly spaced from the start marker to the end at 180 × 320, and take the per-pixel, per-channel median. The climber is gone from the result.
- **Figure mask**, each drawn frame: at 180 × 320, `d = max(|r - pr|, |g - pg|, |b - pb|)`, `alpha = clamp((d - 40) / 40, 0, 1) * 255`; drop a pixel that has fewer than 3 of its 8 neighbours set. Put the result on a 180 × 320 canvas (white, with that alpha) and draw it scaled up with `imageSmoothingEnabled = true`; the scaling gives the soft edge. 57,600 pixels per figure per frame.
- If the mask covers more than 25% of the frame, the camera moved: use the fallback and say so ("The camera moved in this clip, so the ghost is shown as a plain see-through layer.").

**Ghost, Lights on** (a cold shade):
1. Offscreen: draw the ghost frame; `screen` fill `--ecto-deep` at 0.9 (lifts the black clothes to a deep green); `destination-in` the mask.
2. On the stage: `globalAlpha = ghostStrength` (default **0.62**, slider 0.3 to 0.9), draw it.
3. Rim: the mask tinted `--ecto`, drawn four times offset by ±1.5u, then the mask itself cut out with `destination-out`; draw the ring that remains at alpha 0.9.

**Ghost, Lights out** (a hollow figure of light), all with `screen`:
1. Fill: the mask tinted `--ecto` at alpha 0.30.
2. Detail: the offscreen figure from step 1 above at alpha 0.5.
3. Rim: as above at alpha 1.0, 1.6u.
4. Aura: the tinted mask once more with `shadowColor = --ecto`, `shadowBlur = 14u`, alpha 0.22.

**You, Lights out:** a rim only, from the main clip's mask: `--ember`, 1.2u, alpha 0.95. With the lights on you get no graphic: you are the footage.

**Fallback** (no plate, or the camera moved): the whole ghost frame, `screen` fill `--ecto-deep` at 0.9, drawn at alpha 0.38. In Lights out, draw it before the grade.

**The ghost falls:** at the ghost's last frame the figure slides down 24u and fades to 0 over 900 ms (ease-in); it does not freeze on the wall.

### 4.4 Hold outlines

Path: the hold's outline polygon, `lineJoin = 'round'`.

| Pass | Composite | Stroke | Width | Shadow |
|---|---|---|---|---|
| 1 under-line | source-over | `rgba(4,7,10,0.55)` | 5u | none |
| 2 bloom | screen | `rgba(238,242,236,0.55)` | 3u | `shadowColor rgba(238,242,236,0.9)`, `shadowBlur 13u` |
| 3 core | source-over | `#F4F7F1` | 1.5u | none |

The under-line is what makes the outline visible on a pale wall (3.8:1 against the sampled wall; the core alone is 1.6:1).

- **Breathing** (idle): bloom `shadowBlur` moves between 10u and 16u and bloom alpha between 0.45 and 0.65 on a sine, period 3.2 s. Each hold is offset by `(hold.id * 0.37) % 1` of a period so the wall flickers like candles, never in unison.
- **Charge** (a hand or foot lands; needs Body Trace): core and bloom take the colour of whoever touched (`--ember` or `--ecto`), core width 3u, bloom 24u; all three return to idle as `idle + (peak - idle) * exp(-t / 600 ms)`.
- **Hesitation light** (Beta Breakdown): fill the hold with `screen`, the colour of whoever waited longer there, alpha `min(0.34, 0.06 + 0.07 * seconds)`. On hover or selection show the time ("2.1 s") in Barlow Condensed 600 16u on a `rgba(8,11,13,0.72)` plate beside the hold.
- **Selected hold:** core `--ember` 3u, bloom `--ember`.
- **Outline too large** (the spec's warning): core only, `--alert`, dashed `8u, 6u`, no bloom.
- **Hold numbers** (Route Lens only): Barlow Condensed 600 16u `--chalk` centred in an 11u-radius `rgba(8,11,13,0.72)` circle at the outline's top-left. Hidden while playing.

### 4.5 Skeleton

Body landmarks only: shoulders, elbows, wrists, hips, knees, ankles (MediaPipe 11 to 16 and 23 to 28). No face points and no head. `lineCap = 'round'`. Skip a bone if either end has visibility under 0.5.

| | You | Ghost |
|---|---|---|
| Under-line | `rgba(4,7,10,0.5)`, 4.5u | none |
| Bone | `--ember` alpha 0.95, 2.5u, solid | `--ecto` alpha 0.8, 1.5u, dashed `5u, 5u` |
| Wrists and ankles | filled circle 3.5u, `#FFF3E0` | ring 2.5u radius, 1.2u stroke, `--ecto` |
| Other joints | filled circle 2u, `--ember` | none |
| Hip centre | filled circle 4u `#FFFFFF` and a 9u ring at alpha 0.4 | the same in `--ecto`, ring only |

### 4.6 The trail (the hips' path)

Points `(x, y, t)` each frame, smoothed with `p = 0.35 * new + 0.65 * p`. Two parts, drawn with `screen`:

- **Fresh** (the last 1.2 s): one short stroke per segment, width from 10u at the hip to 2u at 1.2 s, alpha `(1 - age / 1.2) ^ 1.6`, colour from `#FFFFFF` at the hip to the climber's colour by 0.3 s. `shadowBlur 12u` on the first 0.3 s only.
- **Old** (everything before): a line that stays for the whole climb so the two lines climbed can be compared. You: 1.5u solid `--ember`, alpha 0.35. Ghost: dots (`lineDash [1u, 6u]`, round caps, 2u) `--ecto`, alpha 0.28.
- **Ecto drifts, ember does not.** Shift each fresh point of the ghost's trail sideways (perpendicular to travel) by `2.5u * (age / 1.2) * sin(2π * (1.1 * age + 0.15 * i))`. Your trail is clean. This, the dotted line and the dashed skeleton tell the two apart without colour.

### 4.7 The height gauge

At `x = W - 29u`. A 1.5u `--chalk` line at alpha 0.35 from the start hold's height to the top hold's height, with a 5u tick at each hold (alpha 0.5). Your marker: a filled `--ember` triangle, 12u, pointing left, 1u `--ink` outline. The ghost's: the same triangle as a 2u `--ecto` outline. Each marker moves 25% of the way to its target every frame. When the ghost falls its marker stays at the fall height.

### 4.8 The race clock and gap chip

- Plate: top-left of the safe area (`x = 29u, y = 77u`), 236u × 104u (64u tall when no ghost is loaded), radius 6u, fill `rgba(8,11,13,0.72)`, 1u inner line `rgba(238,242,236,0.14)`. Text on it stays above 5:1 on both the pale and the dark part of the demo wall (chalk 9.5:1 and 13.8:1).
- Time: `m:ss.t` (for example `0:22.4`), Barlow Condensed 600, 56u, `--chalk`, baseline at plate top + 50u, left inset 14u. Draw each character centred in its own cell (digits 0.50 em wide, colon and point 0.26 em) so the clock never jitters.
- Chip: under the time, left inset 12u, top at plate top + 62u, height 30u, radius 4u, 10u side padding, text Barlow Condensed 600 22u. A 7u triangle drawn as a path (never a text arrow) sits before the text.

| State | Fill | Text | Triangle |
|---|---|---|---|
| You are ahead | `--ember` | `--ink`, "0.8 s ahead" | up |
| You are behind | `--ecto` | `--ink`, "1.3 s behind" | down |
| Within 0.15 s | none, 1.5u `--chalk` border | `--chalk`, "Level" | none |
| The ghost has fallen | `--ember` | `--ink`, "Ghost fell at 0:29.5" | none |

- The gap is in seconds: your time now minus the time your ghost was at your present height. If the race maths can only give a height gap, show "higher" and "lower" with the share of the climb ("12% higher"); never show both forms.
- A change of leader must hold for 0.3 s before the chip changes, and the chip changes at most once a second. On the change: colour cross-fade 180 ms, one scale pulse 1 → 1.08 → 1 over 220 ms.

### 4.9 "Your ghost fell here"

At the ghost's last position `(xf, yf)`, the highest point of its figure in its last frame:

- a ring, radius 10u, 2u `--ecto`;
- a line straight down from it, 44u long, 2u, from `--ecto` at alpha 0.8 to alpha 0 (the light draining away; no skull, no cross);
- a dotted level line (`[2u, 6u]`, 1.5u, `--ecto` alpha 0.7) from the ring to the gauge;
- the caption, 14u right of the ring (left of it when `xf > 0.6 * W`): line 1 "your ghost fell here" in Spectral italic 500, 22u, `--ecto`; line 2 "0:29.5, 62% of the climb" in Barlow Condensed 500, 18u, `--chalk`. Both on a `rgba(8,11,13,0.72)` plate with 8u padding and radius 4u.
- Entrance at the fall: the ring pings once (a second ring grows from 10u to 28u while fading from 0.8 to 0, 600 ms), the caption fades in over 240 ms after a 300 ms delay. Afterwards everything stays at alpha 0.85.

### 4.10 The route card (PNG, 1080 × 1920)

- Full-bleed: the frame where you are highest, Lights out, all holds lit with their hesitation light, both old trails complete, the fall marker, your rim. No clock, no gauge.
- Top-left, 64 px in: `logo.svg` 220 px wide.
- Bottom 600 px: a gradient from `rgba(8,11,13,0)` to `rgba(8,11,13,0.94)`. On it, 64 px side margins:
  - the result in Spectral italic 500, 64 px, `--chalk`, one line: "Beat my ghost by 7.1 s", or "My ghost is still 2.3 s ahead", or with one clip "Yellow route in 22.4 s";
  - 40 px under it, three stats packed left, 56 px apart: value Barlow Condensed 600 88 px `--chalk`, label Barlow 500 28 px `--chalk-2` under the value: Time, Moves, High point;
  - 40 px under them, Barlow 400 24 px `--chalk-3`: the date and "Made with Ghost Route".

---

## 5. Motion

Easing names: **out** = `cubic-bezier(0.23, 1, 0.32, 1)`; **glide** = `cubic-bezier(0.32, 0.72, 0, 1)`. In CSS animate only `transform` and `opacity`, and write each property's duration out (`transition: transform 120ms, opacity 180ms`; never `transition: all`). Every canvas animation is a function of the time since its trigger and the value it started from, so a second input in the middle retargets from where it is; nothing waits for an animation to finish.

| What | Change | Duration | Easing |
|---|---|---|---|
| Button press | scale 1 → 0.97 | 120 ms | out |
| Button hover, row hover | background | 150 ms | linear |
| Hold outline appears | the line draws along the path (`lineDashOffset` from the path length to 0), then one bloom swell 26u → 13u | 320 ms, then 400 ms | out |
| A whole colour found | the holds draw one after another from the lowest to the highest, 35 ms apart | 320 ms each | out |
| Lights switch | `k` 0 ↔ 1 | 600 ms | glide |
| Clip loads | stage opacity 0 → 1 | 400 ms | out |
| Leader changes | chip colour, then pulse | 180 ms, 220 ms | out |
| Hold charge | flare, then decay | `exp(-t / 600 ms)` | |
| Ghost falls | slide 24u down, fade | 900 ms | ease-in |
| Fall marker | ring ping 600 ms, caption 240 ms after 300 ms | | out |
| Panel content swaps (Route Lens bar, popover) | opacity 0 → 1 and translateY 8 px → 0; leaving is opacity only, 150 ms | 240 ms | out |
| Speed control pill | slides and resizes | 320 ms | glide |
| Stage to route card | cross-fade | 400 ms | linear |
| Save button | fill from the left with progress (`transform: scaleX`), check draws in 350 ms when done | live | linear |

Not animated: the header, column entrances, text, numbers counting up, anything on scroll, anything that loops other than the hold breathing and the fresh trail.

**Reduced motion** (`prefers-reduced-motion: reduce`): holds appear complete with no draw-on and no swell; no breathing (bloom fixed at 13u, alpha 0.55); Lights change at once; no chip pulse and no ring ping; the ghost's trail does not drift; the ghost fades at the fall without sliding. The trails, the charge colour and the clock stay: they are information.

---

## 6. Sound

Web Audio only, no files. Off by default. Create the `AudioContext` on the first press of the Sound button. Chain: voices → master gain 0.8 → `DynamicsCompressorNode` (threshold −18 dB, ratio 4, attack 5 ms, release 250 ms) → output. The exported video stays silent.

The idea: **height is pitch.** Every touch rings a note from one ladder, higher on the wall = higher note, so a climb plays a rising tune and the ghost answers it an octave down, a moment late. A listener can hear who is ahead.

Ladder (A minor pentatonic, Hz), index `round(heightFraction * 7)`: `220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33`.

| Cue | When | Should feel like | Recipe |
|---|---|---|---|
| Room tone | while playing | a large empty hall at night; felt more than heard | sines at 55 Hz and 55.6 Hz (a slow 0.6 Hz beat) plus a triangle at 110 Hz at −12 dB, all through a low-pass at 220 Hz, Q 0.7. Gain 0 → 0.10 over 2.5 s on play, back to 0 over 1.2 s on pause. Low-pass cutoff drifts 180 ↔ 260 Hz at 0.08 Hz. In Lights out add white noise through a band-pass at 900 Hz, Q 0.5, gain 0.015 |
| Your touch | your hand reaches a new hold | a small glass bell | sine at the ladder note × 2 (gain 0.18) plus a sine at × 5.52 (gain 0.05). Attack 4 ms, then `exponentialRampToValueAtTime(0.0001)` over 900 ms |
| Ghost's touch | the ghost's hand reaches a hold | the same bell from another room | sine at the ladder note (one octave under yours), gain 0.08, low-pass 1,200 Hz, into a 90 ms delay with 0.3 feedback. Same envelope |
| Overtake | the leader changes | something passing close by | 0.6 s of white noise through a band-pass, Q 1.2. You take the lead: sweep 300 → 2,400 Hz over 350 ms, gain 0 → 0.22 in 120 ms → 0 in 380 ms. The ghost takes it: 2,400 → 300 Hz, peak gain 0.16 |
| The fall | the ghost's last frame | breath leaving, then a soft landing on the mat | sine gliding 220 → 55 Hz over 700 ms, gain 0.2 → 0 over 900 ms. At +650 ms: white noise through a low-pass at 120 Hz, gain 0.25, 80 ms decay |
| Lights out | the Lights go out | a breaker thrown in a big room | white noise through a low-pass sweeping 2,000 → 200 Hz over 600 ms, gain 0.12 → 0; a sine 80 → 40 Hz over 500 ms, gain 0.18 → 0 |
| Hold found | a tapped hold's outline appears | a fingertip on glass | triangle at 1,320 Hz, attack 3 ms, decay 60 ms, gain 0.10. When a whole colour is found, play the ladder notes for the holds from lowest to highest, 35 ms apart (12 notes at most), with the bell recipe at gain 0.10 |
| The top | you reach the last hold | arrival, not a fanfare | sines at 440, 659.25 and 880 Hz, gain 0.10 each, attack 10 ms, decay 1.6 s |

No stingers, screams, organ, heartbeat or thunder.

---

## 7. The signature moment (the first three seconds of the demo video, and its thumbnail)

The app is showing the demo wall as filmed, in daylight, with the climber at the start.

| Time | Picture | Sound |
|---|---|---|
| 0.0 to 0.6 s | The first-run plate is gone and the gym lights go out (`k` 0 → 1 over 600 ms). The nine yellow holds do not dim: they are left hanging in the dark in their own colour | the breaker |
| 0.6 to 1.5 s | The outlines draw themselves from the lowest hold to the top, 100 ms apart | one bell per hold, rising |
| 1.5 to 3.0 s | A hollow green figure rises from the start hold and begins to climb, its dotted line drifting behind it; the dark shape of the live climber, edged in ember, sets off after it; the chip turns green: "0.4 s behind" | room tone under the two bells, an octave apart |

Say nothing over these three seconds. The first spoken line of the demo script comes at 3.0 s.

The second beat to keep in the cut (near 0:50): the leader changes, the chip turns from green to ember with the overtake sound, and a few seconds later the ghost drops away and leaves "your ghost fell here" on the wall.

For this shot, prepare the demo state in code so "Watch the demo climb" replays it exactly: holds, start markers and Lights timing fixed.

---

## 8. What must not happen

1. No stock Halloween: pumpkins, bats, skulls, cobwebs, tombstones, blood drips, a sheet ghost with eyes, emoji. The ghost is always the climber's own shape.
2. No horror display fonts (dripping, scratched or "creepy" lettering) and no glitch, static or flicker effects on text.
3. No red-and-green for behind and ahead. Lead is shown with the two climbers' colours, a word and a triangle.
4. No glow, gradient text, neon border or blurred colour blob anywhere outside the canvas (§2.5).
5. No landing-page hero: the first screen is the working desk with the demo wall on it.
6. No small all-capitals letter-spaced labels, no numbered "01 02 03" feature cards, no slogan headings with full stops, no arrows typed as text characters.
7. No box inside a box, and no row with a wide empty stretch in it: fields pack from the left, in the order given in §3.1.
8. No more type sizes than the six in §2.2, and no font beyond the three families.
9. No spinner. Waiting is always shown with real progress and a sentence.
10. No word the climber would not say. Not allowed on screen: plate, mask, landmark, pose, tolerance, threshold, composite, canvas, render, frame index, opacity, alpha. Use: "the wall", "your body", "how much colour to include", "ghost strength".
11. No graphic may cover the climber's hands or feet: plates stay in the top-left of the safe area and captions flip sides (§4.9).
12. No change that makes the footage look different from what was filmed while the Lights are on.
13. No confetti, no celebration burst, no sound that starts by itself.
14. No invented sample names or numbers in the first-run screen: it shows the real demo clips.

---

## 9. Files

| File | What it is |
|---|---|
| `docs/design/logo.svg` | The wordmark, 640 × 150 view box, paths only (no fonts, no raster), for dark surfaces. Delete the one `filter` line for flat or very small uses |
| `docs/design/logo-small.svg` | The flat wordmark for sizes under 32 px tall (the header) |
| `docs/design/mark.svg` | The tab icon and small mark, 64 × 64: a hold outline and its afterimage |

The two reference stills were made from frames of the contact sheet with a script, to check the look and the contrast numbers. They are a target for the feel, not a pixel reference.

## 10. Checks before any screen is shown

1. Text contrast: every pair in §2.1 as listed; text on the canvas only on a `rgba(8,11,13,0.72)` plate.
2. Keyboard: every control reachable in visual order; the trace works with arrow keys; focus is always the 2 px ember outline.
3. `prefers-reduced-motion`: the list in §5.
4. Sizes: 390 × 844, 1024 × 768, 1230 × 700, 1440 × 900 and 1920 × 1080, with the demo clips loaded, nine holds tapped and the moves list full. No horizontal scroll; no clipped text; on desktop the stage and trace end on one line and the right column runs to the bottom of the window.
5. Browser zoom 80% and 125% at 1230 wide: the layout still fills the window.
6. Empty space: the longest empty run inside a move row under 15% of the row's width (measured on the static mock, counting the bar track as content: 11% to 14% with 9 moves and 13% to 16% with 17 moves, the 16% at 1230 wide; re-measure on the real build with the demo clips), and no unused area taller than 120 px in any column at 1920 × 1080.
7. Words: every sentence on screen read against §8.10.
8. The exported video: fonts correct (§2.2), the wordmark present, nothing outside the safe area, 30 frames a second on the demo clips.
9. With Lights on and no ghost loaded, a screenshot of the stage differs from the raw video frame only inside and around the hold outlines.

## Deck cards applied

- MOT-124 Button idle, loading, done: "Save video" says what is happening in each state and draws a check in 350 ms when the file is saved (state 8b).
- MOT-140 Progress fills the background: while saving, the button's own background is the progress bar (state 8a).
- MOT-126 View transition between two views: the stage cross-fades to the route card in 400 ms and swaps at once where the browser lacks support (state 7).
- MOT-121 Sliding tab indicator: the speed control and the phone's Moves, Route card, Set up switch use the 320 ms sliding pill.
- MOT-145 Outline becomes an object: taken in part; a hold's outline draws on and then becomes a lit object when the Lights go out (§5, §7), without the card's 3D tilt.
- Not applied: MOT-127 Confetti burst, because arrival is one quiet chord (§8.13).
- Not applied: MOT-122 Skeleton shimmer, because waiting shows real progress and still axes.
- Not applied: MOT-128 Shiny text sweep and MOT-130 Moving gradient text, because nothing outside the canvas glows.
- Not applied: MOT-137 Toast stack, because there is one status line and one message at a time.
- Not applied: MOT-151 Branded launch moment, because the design spends its one bold moment on Lights out.
