[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Failed: Run Command
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
I fixed the one blocking item. The spec and design direction now describe the hints the way the app actually shows them: each step on one line beside the control it points at, no steps list in the right column, and no hints on the demo. I changed only documents, no code, and both checks still pass.

**Files changed**
- `.kiro/specs/ghost-route/requirements.md`: R-P2-2.2 now says step 1 is one line beside "Tap holds" ("1 of 3", "Tap a hold on the picture", "×"). It also says every step sits beside its own control, the right column has no steps list, and the demo shows no hints.
- `.kiro/specs/ghost-route/tasks.md`: the P2-4 task text now matches, with step 2 beside the ghost chip's load button and step 3 beside Play. The existing "Checked" line now adds that R-P2-2.2, the task and DESIGN-DIRECTION §3.3 say so.
- `docs/DESIGN-DIRECTION.md` §3.3, the table of every screen state:
  - **First run:** the right column no longer has a numbered steps list. The steps appear one at a time beside their controls once your own video is loaded.
  - **Loading a clip:** the right column used to say "Step 1 is highlighted". It now says "Unchanged", and the stage column describes the step 1 line, the 1 px ember ring on "Tap holds" and the three edge pulses.
- `design.md` already described the new behaviour, so I left it alone. A search of the spec, the design direction and the README found no other place that still puts the steps in the right column.

**Commands run**
- `npm test`: 280 tests, 280 pass, 0 fail.
- `node tools/smoke.mjs`: SMOKE PASSED, 105 checks.

**Not done**
- I left all the MINOR review items alone because you asked for the blocking ones only. They are:
  - The tag bar can cover the climber's feet.
  - The tag chips and "×" buttons are 28 to 32 px high, but the controls should be 40 px on desktop and 44 px on phone.
  - The hint ring looks close to the focus ring.
  - One border colour is written as a fixed value instead of a colour variable.
  - The hold tag list is repeated in `cardtext.js` and in its test.
  - `canvas.holdLabels` exists only for the smoke test.
  - Card labels are not kept off the climber's hands and feet.
  - The `Hints` class has no JSDoc comment.
  - Steps 2 and 3 are not checked at 390 px.
  - The raw transcripts in `docs/kiro-log/` have no useful content.
- P0-26 is still unticked because the app is not deployed.
