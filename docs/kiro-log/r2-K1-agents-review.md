[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Show uncommitted changes
[tool] status: InProgress
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] status: InProgress
[tool] status: Completed
[tool] Find task K1 in tasks.md
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Inspect new files
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Read K1 log and check for personal paths
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Failed: Read K1 log and check for personal paths
[tool] Read builder report and run tests
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Check paths, package scripts, steering file, smoke writes
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Failed: Check paths, package scripts, steering file, smoke writes
BLOCKING:
- `.kiro/agents/ghost-reviewer.json` (prompt and permissions): the reviewer cannot see untracked files, so it would miss every new file in this change (the agents, `testing.md` and `tools/kiro-hook.mjs`). `git diff` does not list untracked files, and the rules deny `git status` and `ls`. The prompt only says "new files the diff names", and the diff never names them. Allow `git status --short` and `git diff --no-index /dev/null *`, or tell the reviewer how to find and read new files.

MINOR:
- `ghost-reviewer.json`: the prompt says the reviewer may "search (grep)", but `grep` is not in the allow list and the catch-all rule denies it, so the call would be refused. Remove the word or allow `grep`.
- `ghost-reviewer.json`: the allow rule `git diff *` also matches `git diff --output=<file>`, which writes a file. That breaks the README's claim that the reviewer is read-only. Deny `git diff *--output*`, or restrict the allowed flags.
- `ghost-builder.json`: the shell rule `node *` lets the builder write anywhere, for example with `node -e`. This bypasses the `fs_write` path limits and the deny on `git commit*`.
- `README.md` and `.kiro/agents/*.json`: `tasks.md` has no K1 task, so there are no requirement IDs to check. The change adds no app code. It also ticks nothing, so no "how checked" line is missing. Tie the commit message to a task ID or add K1 to the spec. The product rule says "no feature outside the spec without adding it to the spec first".
- `.kiro/agents/ghost-builder.json`: the hook output (test failures after a write) does not reach the agent. The prompt works around this by telling it to run `npm test` itself. Fine, but the README sentence "run the unit tests after each write" could say the output is shown to the user only.
- `tools/kiro-hook.mjs`: there is no test for the hook script. `testing.md` only requires tests for `src/lib`, so this is not a rule break. The path parsing in `writtenPaths` and `inSrcOrTest` would be easy to cover.
- `structure.md` does not list `tools/` or `docs/kiro-log/`. This was already the case before this change.

Checks: `npm test` gives 144 tests, 144 pass, 0 fail, and no test file changed, so no test was weakened. I did not run `node tools/smoke.mjs`, because nothing in `src/ui`, `src/main.js`, `index.html` or `styles.css` changed. A grep of the changed files found no local paths, e-mail addresses or personal names.
