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
[tool] status: Completed
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Now confirm the new smoke check catches the bug on the old code before trying the fix.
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
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Both are rAF timestamps. Run the checks.
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Run Command
[tool] status: Failed: Run Command
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
After the demo climb finishes, the Result chip, the clock chip on the picture and the status line now all show "1.1 s behind" until the end of the race. None of them goes back to 1.3. `npm test` passes 324 of 324, and `node tools/smoke.mjs` passed with 122 checks on two runs in a row.

**Why it flickered.** The race maths was already right: from the finish (player time 23.2) it gives −1.07 s, the same number as the card. The fault was in how the screen updated:
- **Both chips** (`src/ui/stage.js`): the two chips share one text, and that text was refreshed at most once a second. So the live number from 23.1 (1.29 s) stayed on screen for up to a second after the finish. The same rule could also show "0.0 s behind" after a change of leader, because the leader changed but the number did not. The old code shows this in the smoke run.
- **Status line** (`src/main.js`): it was also rewritten only once a second, so it could keep the last live number for up to a second after the finish.
- **Offer timing** (`src/main.js`): the graveyard offer was triggered by a separate check that could fire a frame before the stage worked out the finished result.

**What changed.**
- `src/ui/stage.js`: once your climb is finished and the clip is playing, the chip shows the finished result at once on every frame, and the once-a-second rule no longer applies. A change of leader now updates the number together with the colour.
- `src/main.js`: while the stage is drawing a race, the offer, the Result chip and the status line all follow the stage's finish. On the first finished frame they update right away instead of waiting for the next update.
- `tools/smoke.mjs`: a new check runs after the graveyard offer appears and does not pause the clip. Every 0.1 s until the end of the race it reads the Result chip, the clock chip and the status line. It fails on any "1.3 s", on more than one gap value, or on fewer than three readings that have the race in the status line. On the old code this check failed (it saw "0.0 s behind" next to "1.1 s behind"). With the fix it took 71 readings and saw only "1.1 s behind" in all three places.

**Results.**
- `npm test`: 324 of 324 pass.
- `node tools/smoke.mjs`: SMOKE PASSED, 122 checks, twice. The existing checks still pass: the fall chip reads "Ghost fell at 0:21.2", and the chip, status line and route card agree on 1.1 s after a pause.

**Not done:**
- When the ghost's clip reaches its last frame, the chip and the status line still change to "Ghost fell at m:ss.t". Requirement R-P0-6.5 asks for that, and an existing smoke check tests it. So the fall still replaces the gap, but no 1.3 comes back.
- No task in `tasks.md` covers this fix, so I ticked nothing.
- I did not touch the untracked `docs/kiro-log/r5-result-chip.md`, which was there before this session.
