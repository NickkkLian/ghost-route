I'll implement tasks P0-14 and P0-15 from the ghost-route spec. Let me start by reading the relevant documentation and checking what already exists.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Let me find P0-14 and P0-15:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Let me get the P0-14 and P0-15 tasks:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now let me find P0-14 and P0-15:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Good! I found P0-14 and P0-15. Now let me read the relevant specification documents:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now let me check the DESIGN-DIRECTION document:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Let me also read the design document section 4.3 about the ghost figure:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now let me check what already exists in the codebase:
[tool] List existing JavaScript files
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
I'll implement P0-14 and P0-15. Let me start by reading the existing code to understand what's already there.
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
Now let me check the existing controls and main.js:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now let me check what's in main.js to understand how things are wired together:
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
Now let me check the existing tests to understand the testing patterns:
[tool] List test files
[tool] status: InProgress
[tool] status: InProgress
[tool] status: Completed
Good! Now let me check the current state of the tasks to see what P0-14 and P0-15 need. Looking at the tasks:

**P0-14: Load ghost clip and draw ghost figure**
- In `player.js`: add ghost video sync logic (correct drift > 0.08 s, set playbackRate = speed * speedRatio)
- Add "Load an earlier attempt" button
- In `stage.js`: build wall plate, compute figure mask per frame, draw ghost figure

**P0-15: Ghost start markers and Line up popover**
- Add "Line up" popover from ghost chip: two rows with "Set to now" and ±0.1 s steppers
- Wire to player.setStart(which)
- Ghost plays at time computed by timemap.ghostTimeAt()

Let me start implementing P0-14. First, I'll update `player.js` to add ghost sync logic:
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
Now let me add a periodic sync check during playback:
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
Now let me update the Stage class to handle ghost figure drawing. I'll add methods for building the wall plate and drawing the ghost:
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
Now let me add the method to build the wall plate:
[tool] Replace in File
[tool] status: Pending
[tool] status: Completed
Error: You've reached your monthly usage limit. Please return next month to continue building. (Request ID: 354fbce3-8d24-44e8-8da9-74dbac8e46b0) (code -32000): {"errorType":"UsageLimitReachedError","retryErrorType":"CLIENT_ERROR","requestId":"354fbce3-8d24-44e8-8da9-74dbac8e46b0","actions":["upgradePlan"]}
