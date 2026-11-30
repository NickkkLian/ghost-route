[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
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
The new property passes (319 of 319). I'll also fix the two small wording mismatches the review flagged, without changing any measured figures.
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
I fixed the one blocking item: `toGray` now has a property test. `npm test` passes: 319 tests, 319 pass, 0 fail.

**Files changed**
- `test/blockmatch.test.js`: added the property "R-P2-6.1 property: the output has one byte per pixel and each grey value lies between the smallest and largest of its R, G and B". It checks 150 random images, 1 to 12 px on each side, with the file's fixed seed. It passed on its first run, since `toGray` already existed. No other test was changed.
- `.kiro/specs/ghost-route/tasks.md`: the P2-8 "Checked" line now says 319 tests and that every function has a property.
- I also fixed three of the review's minor items, all wording:
  - **"1 px" vs 1.5 px:** `tasks.md` (P2-9), `requirements.md` (R-P2-6) and the output line and header of `tools/measure-follow.mjs` now say "more than 1.5 px", which matches what the code counts. No figures changed.
  - **README:** it now says the switch "is not built yet", which matches the pending owner decision.

**Commands run**
- `npm test`: 319 tests, 319 pass, 0 fail.
- `node tools/smoke.mjs` was not run, because nothing in `src/ui`, `src/main.js`, `index.html` or `styles.css` changed.

**Not done**
- **Partial review log:** `docs/kiro-log/r2-K6-blockmatch-review.md` is still in the folder. The runner wrote it, so I did not delete it. It should be left out of the commit, as the review says.
- **Other minor items:** I left these as they are:
  - JSDoc on the private `matchAround`.
  - Checking that `radius` and `maxScore` in `followPatch` are numbers.
  - Splitting the nested `if` in the R-P2-6.2 property into two named conditions.
- **Measured figures:** I did not rerun `tools/measure-follow.mjs`, which needs ffmpeg, so its figures are unchanged and still unchecked.
- **Tasks:** P2-9 (the "Follow the camera" switch) stays unticked until the owner decides.
