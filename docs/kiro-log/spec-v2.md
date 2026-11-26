I'll read all the required documents first, then update the steering and create the specs.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now I have all the necessary information. Let me update the steering files and create the v2 specs.
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
Now I'll create the v2 specs. Based on the scope, I'll split this into three specs: a core spec for P0+P1 foundation, a body-trace spec for pose and beta breakdown, and a polish spec for P2. This keeps each spec focused and allows parallel work.
[tool] Read File
[tool] status: InProgress
[tool] status: Failed: Read File
[tool] List existing spec files
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
I'll keep one unified spec under ghost-route since the features are tightly integrated (holds, ghost, pose all draw on the same canvas). Splitting would create dependency problems. I'll rewrite requirements, design, and tasks for v2 in EARS style.
[tool] Write File
[tool] status: Pending
[tool] status: Completed
Now I'll write the design document:
[tool] Write File
[tool] status: Pending
[tool] status: Completed
Now I'll create the tasks file, ordering them so P0 is complete before any P1 task:
[tool] Write File
[tool] status: Pending
[tool] status: Completed
Perfect. Now let me create a summary of what was done:

## Summary

**Specs created/changed:**
- Updated `.kiro/specs/ghost-route/requirements.md` (rewritten in EARS style for v2, 3 priority levels: P0 8 reqs, P1 7 reqs, P2 6 reqs)
- Updated `.kiro/specs/ghost-route/design.md` (complete architecture, all components, sequences, testing strategy for v2)
- Updated `.kiro/specs/ghost-route/tasks.md` (55 tasks total, ordered by priority with P0 → P1 → P2 gates)

**Task count by priority:**
- **P0 (must ship):** 26 tasks — Route Lens with colour clustering, Lights out, Ghost Race with figure mask, race clock + gauge, save video, zoom to route, accessibility
- **P1 (makes it complete):** 19 tasks — Body Trace (MediaPipe pose, skeleton, trails), Beta Breakdown (contact detection, move list, hesitation), height trace, route card, compare modes, ghost file export/import
- **P2 (polish):** 10 tasks — Web Audio sound, guided first run, numbered beta on card, joint-angle strip, attempt graveyard, block matching

**Steering changes:**
1. **product.md:** Updated to v2 scope with P0/P1/P2 features, "Afterglow" concept, MediaPipe and pose estimation added, expanded success criteria
2. **tech.md:** Added MediaPipe Tasks Vision from CDN (Apache-2.0), Google Fonts via link (SIL OFL 1.1), Web Audio API; expanded algorithms (colour clustering, figure mask, wall plate, pose, beta breakdown, race maths); added canvas font loading requirement; expanded quality gates (contrast, reduced motion, exported video checks)
3. **structure.md:** Added 9 new lib files (colour-cluster, wallplate, figuremask, race, contact, hesitation, ghostfile), 3 new ui files (trace, pose, sound, look), updated conventions to reference DESIGN-DIRECTION §2 and §8.10
4. **style.md:** Complete rewrite to "Afterglow" concept; two-colour meaning system (ember = you now, ecto = ghost then); Lights out as the signature moment; three-column desktop layout; height trace; motion table; sound design; glow rule (nothing outside canvas glows); typography (3 families from Google Fonts); what must not happen (§8 from DESIGN-DIRECTION)

**Conflicts/open questions:** None found. All decisions listed in the brief as "already made" are incorporated:
- MediaPipe from CDN: approved ✓
- Google Fonts via link: approved ✓
- Zoom to route: approved ✓
- Wall plate and figure mask: approved ✓
- Dark theme only, English only: confirmed ✓

The specs are ready. P0 defines a working, deployable product. Each task is sized to finish in one run, with tests first for pure functions. The spec-driven workflow is preserved: requirements → design → tasks, with EARS format and clear traceability.
