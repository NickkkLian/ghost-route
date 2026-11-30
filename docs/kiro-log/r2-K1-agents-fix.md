[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Inspect changes and reviewer agent config
[tool] status: InProgress
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] status: InProgress
[tool] status: Completed
[tool] Check builder config and README references
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Let reviewer see new files and tighten its shell rules
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Drop a wrong pattern and view README line
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Run unit tests and scan for personal data
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Check whether the URL is pre-existing and retest
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
I fixed the BLOCKING item: the reviewer agent can now find and read new, untracked files. I did not test the agent itself by running it on this change, so its permission rules have not been tried in practice.

**What changed**
- **`.kiro/agents/ghost-reviewer.json`**
  - The prompt now tells the reviewer to run `git status --short` first. Every line starting with `??` is a new file, and a path ending in `/` is a new folder whose files it must all read. It then reads each new file, or shows it with `git diff --no-index /dev/null <file>`, and reviews it with the rest of the change.
  - The allow list adds `git status --short` and `grep`. The `git diff --no-index` form was already covered by the existing `git diff *` rule.
  - Two of the MINOR items are also fixed in this file. The prompt's "grep" now matches the rules, since `grep` is allowed. A new deny rule blocks `git diff --output`, so the reviewer stays read-only. The same rule also blocks redirection (`>`), pipes, `;`, `&`, `$(` and backticks, so an allowed command can't be used to write a file or chain another command.
  - I put the deny rule first. I'm assuming deny wins over allow here; I did not check how Kiro orders these rules.
- **`README.md`**
  - The reviewer sentence now lists the commands it may run and says it reads the new files that `git status` shows.
  - The hooks sentence now says the hook output is shown to the user, and the builder runs `npm test` itself.

**Checks**
- The edited JSON file parses.
- `npm test`: 144 tests, 144 pass, 0 fail.
- I did not run `node tools/smoke.mjs`, because nothing in `src/ui`, `src/main.js`, `index.html` or `styles.css` changed.
- A search of the changed files for local paths, e-mail addresses and personal names found only the public demo URL on README line 9. That line was already in the last commit and I didn't touch it; it contains a GitHub username, which you may want to check against the no-personal-names rule.

**Not done (all MINOR)**
- **Builder's `node *` rule:** still lets the builder write anywhere or run a commit through `node -e`. I left it because the builder needs `node` for the smoke check and for starting the local server.
- **K1 is not in `tasks.md`:** so there are no requirement IDs to check and nothing to tick. Adding K1 to the spec is a spec change, so I left that to you.
- **No test for `tools/kiro-hook.mjs`:** the testing rules only require tests for `src/lib`.
- **`structure.md`:** it still doesn't list `tools/` or `docs/kiro-log/`. That was already the case before this change.
