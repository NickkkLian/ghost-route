---
inclusion: always
---

# Testing rules

## Tests first for `src/lib/`
- Write or extend `test/<name>.test.js` before the code in `src/lib/<name>.js`. Run `npm test` and see the new test fail for the right reason, then write the code until it passes.
- Every exported function in `src/lib/` has a test for its main behaviour and at least one failure case (bad input, empty input, out-of-range value).
- Tests use Node's built-in runner (`node:test`, `node:assert/strict`). The one npm package is `fast-check`, a dev dependency for property tests (pinned in `package-lock.json`, installed with `npm ci`). The app itself never loads it.

## Property-based tests for pure functions
- Each pure function in `src/lib/` also gets at least one property test: a rule that must hold for every input, checked on many generated inputs.
- Put the requirement ID from `.kiro/specs/ghost-route/requirements.md` at the start of the test name, for example `test('R-P2-6.1 property: a patch shifted by (dx, dy) is found at (dx, dy)', ...)`.
- Generate inputs with `fast-check` (`fc.assert(fc.property(...), { numRuns, seed })`) and a fixed seed per file, so every run checks the same cases. Use at least 100 cases per property unless one case is slow, and keep the whole `npm test` under a minute.
- When a case fails, the report names the seed and the shrunk counterexample (fast-check prints both), so the counterexample can be copied.
- Good properties here: output stays inside the image or the time range; a round trip gives the input back (serialise then parse); order or mirror does not change the answer when it should not; adding a far-away hold does not change the others.

## A property that finds a bug
- Copy the counterexample into its own plain test with the fixed input, named `R-x.y regression: <what went wrong>`, next to the property.
- Fix the code. Both the property and the regression test stay in the file for good.

## After a UI task
- After any change in `src/ui/`, `src/main.js`, `index.html` or `styles.css`, run `npm test` and then `node tools/smoke.mjs` (headless Chrome, a few minutes). A task is done only when both pass.

## Never weaken a test
- Never delete, skip (`skip`, `todo`, `only`), loosen (wider tolerance, fewer cases, weaker assertion) or rewrite a test so that broken code passes.
- If a test is wrong, say why in the task note and change it in its own step, with the requirement it checks named.
- Fix the code, not the test.
