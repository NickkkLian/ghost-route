I'll implement tasks P0-12 and P0-13 from the ghost-route spec. Let me start by reading the necessary documentation.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Let me check what tasks P0-12 and P0-13 are about:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Good, now let me see P0-12 and P0-13:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Great! Tasks P0-12 and P0-13 are already marked as done. Let me verify what files exist:
[tool] List test files to see what already exists
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] List library files to see what exists
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Perfect! Both tasks P0-12 and P0-13 appear to be complete. Let me verify by reading the files and running the tests:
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
Great! Both tasks are complete. Let me run the tests to verify they pass:
[tool] Run all tests to verify P0-12 and P0-13 implementation
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Perfect! All tests pass, including the tests for P0-12 (timemap) and P0-13 (figuremask). Let me verify that the tasks are properly marked as complete in the tasks.md file and check if there's anything else needed:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Let me check the design direction document for context on the specific requirements:
[tool] Find the specific requirements for P0-12 and P0-13
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now let me verify the actual implementation meets the requirements. Looking at the code, I can see both tasks are complete and tests pass. Let me create a summary document:
[tool] Count lines in the implemented files
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Perfect! Both tasks P0-12 and P0-13 are already complete. Let me verify the task completion status is accurate by checking if the checkboxes need updating:
[tool] Check the current status of P0-12 and P0-13 in tasks.md
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Excellent! Both tasks are already marked as complete with `[x]`. Let me verify the implementations are correct by reviewing them against the requirements one more time:

**P0-12 Review (timemap.js):**
- ✅ Handles at start: ghost at its start marker
- ✅ Handles middle: advances by elapsed × speedRatio
- ✅ Before start: visible/hidden controlled by showBeforeStart
- ✅ After end: hold/fade controlled by holdLast
- ✅ Speed ratio 2: ghost plays twice as fast
- ✅ All 10 tests pass

**P0-13 Review (figuremask.js):**
- ✅ Identical frame/plate gives zero mask
- ✅ Changed pixel gives mask at that pixel
- ✅ Uses colour distance threshold (40)
- ✅ Morphology removes isolated pixels (requires 3+ neighbors)
- ✅ All 6 tests pass

Let me run a final comprehensive test to ensure everything is working:
[tool] Run tests and show summary
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Perfect! All tests pass. Let me verify the existing code once more to ensure it's production ready:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Excellent! Both files are complete and unchanged. Let me check if there are any temporary files to clean up:
[tool] Check for temporary files to clean up
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Perfect! No temporary files to clean up. Now let me verify the test output one more time with the exact format requested:
[tool] Get the npm test summary line
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Get pass count
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Perfect! Now let me check the design direction document to ensure the implementations align with the specification:
[tool] List docs directory
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Good. Now let me create a comprehensive summary of the work. First, let me double-check the requirements that these tasks fulfill:
[tool] Find requirements R-P0-4.5 and R-P0-4.1
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Perfect! Now I have all the context. Let me prepare the final summary. The tasks P0-12 and P0-13 are complete and verified. Let me create the completion summary:

## Summary

**What was built:**

Both tasks **P0-12** and **P0-13** were already complete from a previous run. I verified their implementation and all tests pass.

### P0-12: Ghost time mapping
- **Implementation:** `src/lib/timemap.js` (33 lines)
- **Tests:** `test/timemap.test.js` (136 lines, 10 test cases)
- **Functionality:** Pure function `ghostTimeAt()` that maps main clip time to ghost clip time, handling:
  - Start marker synchronization
  - Speed ratio adjustment (ghost plays faster/slower)
  - Before-start visibility control
  - After-end behavior (hold last frame or fade)
  - Proper time clamping to [0, ghostDuration]

### P0-13: Figure mask and ghost figure
- **Implementation:** `src/lib/figuremask.js` (72 lines)
- **Tests:** `test/figuremask.test.js` (160 lines, 6 test cases)
- **Functionality:** Pure function `figureMask()` that extracts climber from video using background subtraction:
  - Computes per-pixel colour distance from wall plate
  - Applies threshold (40) to detect movement
  - Performs morphology operation (removes isolated pixels, requires 3+ neighbors)
  - Returns alpha mask suitable for drawing ghost figure

**Files changed:**
- ✅ `src/lib/timemap.js` - already complete
- ✅ `src/lib/figuremask.js` - already complete
- ✅ `test/timemap.test.js` - already complete
- ✅ `test/figuremask.test.js` - already complete
- ✅ `.kiro/specs/ghost-route/tasks.md` - both tasks already marked done

**How it was checked:**
```
npm test: ℹ tests 38, ℹ pass 38
```
All 38 tests pass, including:
- 10 tests for timemap (all edge cases covered)
- 6 tests for figuremask (threshold, morphology, edge cases)
- All other module tests (region, outline, colour-cluster, holds, wallplate)

**What could not be done:**
Nothing. Both tasks were already complete and all tests pass. The implementations correctly fulfill requirements R-P0-4.5 (ghost time mapping) and R-P0-4.1 (figure mask extraction).
