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
Now the fix: disable the phone button with the header one, and guard `pickPast` against no main clip.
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
[tool] Run Command
[tool] status: Completed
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
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Now run the checks.
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Update the P2-7 check line with the new numbers and clean up.
[tool] Run Command
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
I fixed the first two blocking items. The third, the joint-angle strip (R-P2-4), still needs your decision. `npm test` passes (303 of 303) and `node tools/smoke.mjs` passes with 114 checks.

**Blocking items**
1. **Phone "Past attempts" button before a clip is open:** it is now switched off until a clip is loaded, the same as the header button (`src/ui/controls.js`, `setClipsReady`). As a second guard, picking a past attempt does nothing when no clip is open (`src/main.js`, `pickPast`). A new smoke check confirms that with a saved attempt and no clip, both buttons are shown but switched off.
2. **Missing fast-check properties:** `test/graveyard.test.js` has three new properties:
   - `makeAttempt` keeps the high point between 0 and 1 in hundredths, returns null when the high point is not a finite number, keeps the local date and time, and stores "sent" as yes or no.
   - Picking a stored attempt gives back exactly the ghost file that was kept.
   - `attemptGhost` returns nothing, without an error, for any missing or broken ghost file.

   The code already existed, so all three passed on the first run. They did not find a bug.
3. **Joint-angle strip:** still not built. I can't accept the cut for you, so `requirements.md` now marks R-P2-4 as a proposed cut, waiting for your decision, with the measured reason. If you accept, R-P2-4 is dropped. If not, 4.1 to 4.3 still apply. P2-6 in `tasks.md` stays unticked, and its note now points to this.

**Files changed:** `src/ui/controls.js`, `src/main.js`, `test/graveyard.test.js`, `tools/smoke.mjs`, `.kiro/specs/ghost-route/requirements.md` and `.kiro/specs/ghost-route/tasks.md`. In `tasks.md`, the P2-7 check line now has the new numbers.

**Commands and final results**
- `node --test test/graveyard.test.js`: 23 of 23 pass.
- `npm test`: 303 tests, 303 pass, 0 skipped.
- `node tools/smoke.mjs`: SMOKE PASSED, 114 checks, no console errors and no requests to outside hosts.

**Not done**
- **Your decision on R-P2-4:** you need to accept or reject the cut.
- **Minor review items:** I left all of these alone:
  - the duplicate `button.tool-rare` rule;
  - the `#grave-btn` negative margin;
  - the misleading "no room left" message when an attempt can't be made;
  - `fall: null` in the ghost files I export;
  - "Past attempts" hiding once a ghost is loaded;
  - the old R-P2-5.3 property name, which really tests reading the store;
  - the untracked `docs/kiro-log/` files.

  I did add the missing JSDoc to `refreshPastBtn`.
