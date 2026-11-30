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
I made all four changes to the "Built with Kiro" section of `README.md`. No other file was touched, and `npm test` passes all 319 tests (0 fail, 0 skipped).

- **Run logs:** the sentence about runs with no log is gone, and the bullet no longer names any task ranges. K7 has a builder, test and reviewer log but no fix log, so the text says "the fix runs that followed the reviews" instead of claiming a fix run for every K task.
- **IDE hook:** now reads "It is written in the Kiro IDE hook format."
- **Not used:** the bullet is deleted.
- **Spec workflow:** now reads "Since round 2, every ticked task carries a line saying how it was checked, and every open task says why it is open."

**New section:**

## Built with Kiro

Ghost Route is an entry for Kiroween 2026 (category: Frankenstein), built with the Kiro CLI. Everything below can be checked in the repository.

- **Spec workflow.** `.kiro/specs/ghost-route/` holds `requirements.md` (21 requirements in EARS form, with IDs such as `R-P0-4.5`), `design.md` and `tasks.md` (56 tasks in priority order P0, P1, P2, each listing the requirement IDs it covers). Since round 2, every ticked task carries a line saying how it was checked, and every open task says why it is open. Kiro's spec workflow produced the three files from `docs/BRIEF-v2.md` and `docs/DESIGN-DIRECTION.md` (log: `docs/kiro-log/spec-v2.md`).
- **Steering.** `.kiro/steering/` has `product.md`, `tech.md`, `structure.md`, `style.md` and `testing.md`: the stack, the folder rules, the Afterglow look and the testing rules (tests first, property tests named by requirement ID, never weaken a test). `style.md` loads only for CSS, HTML and `src/ui/` files; the others always load.
- **IDE hook.** `.kiro/hooks/test-on-save.json` runs `node --test` when a file in `src/lib/` or `test/` is saved. It is written in the Kiro IDE hook format.
- **CLI agent hooks.** The builder agent runs `tools/kiro-hook.mjs` at three points: at session start it prints the git status and the first open task, after each write to `src/` or `test/` it runs the unit tests, and when the agent stops it prints the test totals.
- **Two custom agents.** `.kiro/agents/ghost-builder.json` works one task at a time with the steering files and the spec loaded. `.kiro/agents/ghost-reviewer.json` is read-only: it may run only `git status --short`, `git diff`, `grep`, `npm test` and `node tools/smoke.mjs`, and it reports `BLOCKING:` and `MINOR:` findings against the steering, the design rules and the task's requirement IDs. In round 2 (tasks K1 to K6) every task went builder, then reviewer, then a builder fix run for each blocking finding, and was committed only after that. The reviewer's blocking findings included: it could not see new files (K1), four sound functions had no property test and touches always rang the lowest note with one clip (K3), the spec still described the old hint layout (K4), and the phone "Past attempts" button worked before a clip was open (K5). Run the agents with `kiro-cli chat --agent ghost-builder` or `--agent ghost-reviewer`.
- **MCP.** The builder starts the Chrome DevTools MCP server (`chrome-devtools-mcp@1.14.0`, headless) to open the page, resize it to 390, 1230 and 1440 px, read the console and take screenshots. The K3, K4 and K5 logs show these calls.
- **Property-based tests.** 105 fast-check properties in 22 of the 23 test files, a fixed seed per file, each named by requirement ID. Two found real bugs; their counterexamples stay as `regression` tests beside the properties (`test/colour-cluster.test.js`, `test/cardframe.test.js`).
- **Run logs.** `docs/kiro-log/` keeps the raw output of Kiro runs: the spec run, the task runs with their test output, and the round-2 runs for K1 to K7 (builder, test output, reviewer, and the fix runs that followed the reviews). `docs/kiro-log/checkpoint-round2.md` has the measured results of the last checkpoint (tests, smoke, layout at five widths, zoom, contrast, saved video).

**Not done:** `docs/kiro-log/r3-readme.md` was already untracked when the session started, and I left it as it is.
