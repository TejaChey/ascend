# T00: Commit what's already in the tree

**Model:** Sonnet. **Depends on:** nothing. **Touches:** git only (no code edits).

## Why

Two earlier sessions left uncommitted work mixed together in the same files. Every later task starts
from a clean tree, so this goes first. Nothing here changes behaviour.

## What is in the tree (as of 2026-11-28)

`git status` showed:

```
 M android/app/build.gradle.kts
 M android/app/src/main/java/app/cheyme/system/CompanionPill.kt
 M android/app/src/main/java/app/cheyme/system/DebugLog.kt
 M android/app/src/main/java/app/cheyme/system/SetupBridge.kt
 M android/app/src/main/java/app/cheyme/system/WatcherService.kt
 M prototype/system-window/ai.js
 M prototype/system-window/index.html
?? prototype/system-window/flavor.js
```

Two pieces of work are in there:

1. **Gate seal fix.** In `WatcherService.kt`, inside `poll()`'s final `when`, a branch
   `ledger.gate() != null -> { passes.remove(target); overlay.show("encounter", ...) }`. In
   `index.html`, the `encounter:` window gained `after: () => { if (OVERLAY) Gates.encounter(); }`.
   That is the whole fix: about 5 lines.
2. **Friends diagnostics.** Everything else: the "Send a diagnostic log" Settings button, new log lines,
   the watcher loop that logs and skips a failing step, `versionCode` 2, `flavor.js` and the `ai.js`
   change that reads it, and `build.gradle.kts` now copying `canon/` into the friends build (the owner's
   decision: friends get the wiki art).

## Steps

1. `git status` and `git diff --stat`. You will also see three untracked folders: this plan
   (`docs/15-friends-feedback/`) and two skills (`.claude/skills/ux-motion/`, `.claude/skills/ui-principles/`).
   Those are expected. If anything else differs from the list above, stop and report.
2. Read the full diff of `WatcherService.kt` and `index.html` (`git diff -- <file>`). Identify the Gate
   seal hunks described above. Everything else in those files belongs to the diagnostics work.
3. Stage the Gate seal hunks only, with `git add -p`-style partial staging. If your tools can't stage
   partial hunks, write a patch of just those hunks (`git diff -- file > /tmp/x.patch`, edit it down) and
   `git apply --cached /tmp/x.patch`.
4. `git diff --cached` must show only the Gate seal lines. Commit:
   `Gates seal every Drain app while a Gate is on` with a body saying the watcher used to show the
   normal Gate Pass pop-up during a Gate, so the Gate's seal only worked from the in-app button.
5. Stage everything that is left **except** the plan and skills folders (`git add android prototype`,
   then `git status` and check no `canon/`, keystore or `ref/` file is staged). Commit:
   `Friends build: wiki art, diagnostic log, sturdier watcher loop, versionCode 2`.
5b. Stage `docs/15-friends-feedback/` and `.claude/skills/ux-motion/` `.claude/skills/ui-principles/`.
   `git status` must not list anything under `docs/15-friends-feedback/ref/` as staged (it is git-ignored).
   Commit: `Plan for the friends' feedback, and the ux-motion and ui-principles skills`.
6. Run the checks from the README (web tests, page syntax, both flavors). Both commits must build.

## Done when

- `git status` is clean.
- `git log --oneline -4` shows the three new commits: Gate seal, then diagnostics, then the plan.
- Web tests pass, page syntax passes, both flavors build and their unit tests pass.

## Don't

- Don't edit any code to make the split easier.
- Don't squash the commits together.
