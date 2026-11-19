# 13 — Handoff plan: what's built, the rules, and every task left

**For:** whoever writes the next code (e.g. Claude Sonnet in a fresh session), working from this file alone. Read §1 and §2 before touching anything. Tasks in §4 are in priority order; each says which files to change, how to test it and what "done" means.

**Last updated:** 2026-11-19. Tasks 0–8 are all done (see the commits after `bb4923c`); §4 is kept as the record of what each one was. What's left is in §6 and in "Open items" below.

---

## 1. Where things stand

| Area | State | Where |
|---|---|---|
| The System app (quests, Mana, Drain apps, Gates, Penalty Zone, Lantern, companion, Codex, Status) | Built, used daily on the owner's phone | `android/`, `prototype/system-window/` |
| Guilds Phase 1: friends, weekly board, live race, First Blood, overtake alerts, crown, Seasons, focus board, duels, salutes | Built and tested; **live build not installed on the phone yet** | Design: `docs/12-guilds-and-friends.md` |
| Guild server | **Live** at `https://cheyme-guild.cheyme-guild.workers.dev` (Cloudflare Workers + D1, free plan). Database empty and ready | `server/` |
| Tests | Server: 14 scoring/Raid unit tests + 17 end-to-end checks + local win/loss and registration-cap tests. Android: 38 unit tests | see §3 |

How the app is put together:

- **Android shell (Kotlin):** `android/app/src/main/java/app/cheyme/system/`. A foreground service (`WatcherService`) watches which app is open; `OverlayController` shows System windows over other apps in a reused WebView; `ManaLedger` holds Mana, the Daily Quest clear, the Penalty Zone, the Lantern and the day log; `CompanionPill` + `ManaOrb` are the floating bubble.
- **Guilds on the phone:** `.../guild/`. `GuildKeys` (P-256 key in the Android Keystore, signs requests), `GuildStore` (SQLite cache + outbox + alerts), `GuildSync` (background sync engine: register, flush outbox, push snapshot, delta pull, alerts), `GuildBridge` (`window.Guild` for the web UI).
- **All UI is one HTML file:** `prototype/system-window/index.html` (plus `engine.js`, `gates.js`, `ai.js`, `templates.js`). It's packaged into the APK as `assets/system-window/`. The same file runs in a desktop browser for previewing (`python3 -m http.server 8080` in that folder, open `?app=1`).
- **Server:** `server/src/index.js` (routes, auth, validation), `server/src/score.js` (pure scoring rules), `server/migrations/0001_init.sql`.

---

## 2. Rules you must follow

These come from the owner and the design docs. Breaking one means redoing the work.

**Product and safety**
1. **Two visual languages, never mixed.**
   - **System windows** (the anime look: glowing frame, Jost font, bracketed text, typing) are for pop-ups and the System speaking.
   - **App pages** follow Apple's HIG: solid cards, the system font for body text, Title Case, one prominent button per view.
   - Floating chrome (the bubble, the "I'm not okay" chip) wears the System skin.
2. **No emoji or emoji-like icons anywhere.** Use thin line-art SVG.
3. **The Lantern is sacred.** When it's lit: no penalties, no walls, no pop-ups, no Guild alerts. Nobody can ever see that someone lit it.
4. **Guild rules (doc 12 §1) are fixed:**
   - Rank days cleared, never volume.
   - Friends only, by invite.
   - Show deeds, never failures.
   - No feed, nothing to scroll.
   - A missed day is never shown; anyone with no clears is "not ranked yet", never last.
5. **Never bypass the banking/UPI apps' anti-fraud check** (the accessibility service steps aside for payment apps). Don't try alternatives.
6. **No uninstall blocking, no changing phone security settings from adb.** The owner grants permissions themself.

**Private material**
7. **Solo Leveling art is private and never committed:** `prototype/system-window/canon/`, `design/manhwa/` and `skins/canon/` are git-ignored. **It must not be sent to friends either** (Task 1).
8. **Never put API keys or tokens in code or chat.** The AI key lives in the Keystore Vault; Cloudflare auth is `wrangler login` on the owner's Mac.

**Working on the phone**
9. **Phone:** iQOO I2304, Android 16. Build and install:
   ```bash
   cd android && export JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools && ./gradlew -q testPersonalDebugUnitTest assemblePersonalDebug
   /opt/homebrew/share/android-commandlinetools/platform-tools/adb install -r app/build/outputs/apk/personal/debug/app-personal-debug.apk
   ```
10. **Verify with logs, not screenshots** (the owner's privacy). The debug log:
    ```bash
    adb shell run-as app.cheyme.system cat files/debug.log
    ```
    The Guild store:
    ```bash
    adb exec-out run-as app.cheyme.system cat databases/guild.db > /tmp/g.db
    ```
    Don't send taps while the owner is using the phone.
11. **Check UI in the browser first:** at 375×812, with a stub `window.Guild` returning a sample `state()` JSON. There are examples in git history around commit `f27b13d`.

**Code and commits**
12. **Code style:**
    - Comments explain *why*.
    - User-facing text is plain, specific and calm.
    - Inside System windows, text is in [brackets].
    - Everywhere else, follow the owner's house style.
13. **Commits:**
    - One per task.
    - The message says what changed and why.
    - End with the Co-Authored-By line for the model you are.
    - Branch: `feat/flywheels`. Commit only; don't push unless asked.

---

## 3. Test commands

```bash
# server
cd server && npm test                         # scoring rules
npm run dev                                   # local server on :8787 (needs npm run db:local once)
npm run e2e                                   # 17 checks against the local server
node test/raid-end.mjs                        # Raid win and loss (local server only)
npm run limits                                # registration cap (needs a dev server on :8788 with --var REG_PER_HOUR:3)
GUILD_URL=https://cheyme-guild.cheyme-guild.workers.dev npm run e2e   # against live (then wipe test rows, §5)
node test/friends.mjs CODE clear              # three fake friends join a Guild (local server only)

# android
cd android && ./gradlew -q testPersonalDebugUnitTest  # 38 tests; results in app/build/test-results/
```

---

## 4. Tasks, in order

### Task 0 — Install the live build and smoke-test it (owner's phone must be plugged in) — DONE
- Build and install (rule 9). The build already points to the live server (`GuildSync.DEFAULT_URL`).
- On first sync the app sees a new server and starts a fresh Guild profile (`forgetServer()` in `GuildSync.kt`); the owner's day log stays.
- Ask the owner to create a Guild. Then confirm on the server:
  ```bash
  cd server && npx wrangler d1 execute cheyme-guild --remote --command "SELECT id,name FROM guilds" --json
  ```
  The debug log should show `Guild registered`.
- **Done when:** the owner's Guild exists on the live server, and the phone's `guild.db` has it with an invite code.

### Task 1 — A "friends" build without the Solo Leveling art, with release signing (blocks sharing the app) — DONE (see android/README.md)
**Why:** the APK currently packages all of `prototype/`, including the git-ignored `canon/` art (3.1 MB). Sending that APK to friends distributes copyrighted art. Debug builds are also signed with this Mac's debug key, so friends can't get updates from anywhere else.

**What the app does without `canon/`:** it already falls back cleanly.
- The page loads `canon/skin.js` with `onerror`, so portraits show glyphs and Jinwoo's forms show numbers.
- The page backdrops are empty.
- `ManaOrb` returns to the liquid orb when `statue.webp` is missing.

**Steps**
1. In `android/app/build.gradle.kts`, add a flavor dimension `skin` with two flavors, both keeping `applicationId = "app.cheyme.system"`:
   - `personal`: the current behaviour (assets from `../../prototype`).
   - `friends`: assets from a generated folder.
2. Add a Gradle `Sync` task `friendsAssets` that copies `../../prototype` into `build/generated/friendsAssets`, **excluding `system-window/canon/**`**. Use it as the `friends` flavor's assets source (`sourceSets["friends"].assets.srcDir(...)`), and make `mergeFriends*Assets` depend on it. Move the current `sourceSets["main"].assets` line to `sourceSets["personal"]`.
3. Release signing:
   - The **owner** creates the keystore themself, because it needs a password they keep:
     ```bash
     keytool -genkeypair -v -keystore ~/cheyme-release.jks -alias cheyme -keyalg RSA -keysize 2048 -validity 10000
     ```
   - Read the path and passwords from `android/keystore.properties`. Add that file to `.gitignore`, and never commit it or print it.
   - Add a `release` signing config that's used only if the file exists.
4. Add a guard: a Gradle check (or a test) that fails the `friends` build if any asset path contains `canon/`.
5. Update `server/README.md` or add `android/README.md` with how to make the friends APK (`./gradlew assembleFriendsRelease`) and send it (e.g. by Drive link).

- **Test:**
  ```bash
  unzip -l app/build/outputs/apk/friends/release/*.apk | grep -c canon
  ```
  This must print `0`. Install the friends build on the owner's phone (uninstall the personal one first if the keys differ, and warn the owner that this clears its data; ask first). Check that the app opens, the bubble shows the liquid orb, the Codex shows glyphs, and the Guild works.
- **Done when:** the friends APK builds, contains no `canon/` files, installs and runs; and the personal build is unchanged.

### Task 2 — Share invite codes with the Android share sheet — DONE
- **Why:** friends get codes over WhatsApp and the like; copying a 6-letter code by hand is friction.
- Add `@JavascriptInterface fun share(text: String)` to `GuildBridge`. It starts `Intent.ACTION_SEND` (`text/plain`) via `Intent.createChooser`. It needs an Activity context, so pass `MainActivity` into `GuildBridge` (it's only added to the full-app WebView).
- In `guildHtml()` (index.html), next to the invite code, add a "Share" button. Its message: `Join my Guild in Cheyme: K7PQM2 (works for 48 hours)`. Keep "New code".
- **Done when:** tapping Share on the phone opens the share sheet with that text.

### Task 3 — "Most improved" on the weekly board (doc 12 §2.3, §10) — DONE
- **Why:** it keeps people near the bottom in the race (doc 12 §0).
- **Server** (`server/src/score.js` + `index.js`): add `improvement(entry, last4)`. It's this week's score minus the player's average weekly score over the previous 4 finished weeks, read from the `weeks` table. Only count weeks the player was in, and only players with ≥ 2 past weeks. In `guildView`, return `mostImproved: pid | null`: the largest positive improvement among ranked players. Ties go to more cleared days.
- **Unit tests** in `server/test/score.test.js`: no history → null, a negative change → null, a tie.
- **UI:** in `guildBoardHtml`, show a small "Most improved" badge (same style as `.fb`) on that row. In `GuildSync.diffAlerts`, alert "[You're the most improved in {Guild} this week.]" when it becomes you. Cap it like the other alerts.
- **Done when:** the tests pass and the badge shows in the browser stub.

### Task 4 — Season champion title (doc 12 §10) — DONE
- When a Season's 4th week is final, the player(s) with the most points earn a permanent title: "Season N Monarch of {Guild}".
- **Server:** in `finalise()`, when the stored week is the last week of its Season, compute the champions. Return them in `guildView` as `seasonChampions: [{season, pids}]` for past Seasons. Read them from `weeks`; no new table needed.
- **Phone:** `GuildSync.pull` alerts "[Season N complete. You are its Monarch.]" once (keep a `seasonsSeen` key in kv). `publishCard()` in index.html adds the title to `titles` from the Guild state (keep the 16-title cap).
- **Done when:** a unit test proves champions over 4 sample weeks, including a tie, and the card shows the title in the browser stub.

### Task 5 — Choose your showcase (doc 12 §2.1) — DONE
- Right now the showcase is your first 3 titles or shadows. Let the player pin up to 3 from their titles, shadows and defeated bosses.
- In Settings → Guild, add a "Showcase" row of selectable chips (the `.opt` style). Store the picks in `Guild.settings().showcase`, and use them in `publishCard()`; if nothing is picked, fall back to the current behaviour.
- **Done when:** picks persist after restarting the app and appear on your Hunter Card for friends.

### Task 6 — Tests for the phone's sync logic — DONE
- **Why:** `GuildSync.diffAlerts` (overtakes, First Blood, weekly results) has no tests.
- Move the board-comparison logic into a pure Kotlin object `GuildAlerts` that takes the old board, the new board and my id, and returns a list of (kind, text). It must use no Android types: plain data classes, not `JSONObject`; `org.json` isn't available in unit tests.
- **Tests:**
  - someone passes me → `overtaken`;
  - I pass someone → `overtook`;
  - someone joins the ranked list above me from unranked → `overtaken`;
  - the week changed → no overtake alerts;
  - First Blood becomes me.
- **Done when:** `./gradlew testDebugUnitTest` passes with the new tests, and the alert behaviour is unchanged on the phone.

### Task 7 — Protect `/v1/register` from abuse — DONE
- **Why:** it's the only route without an existing identity (server/README, "Known limits").
- **Preferred (no code):** ask the owner to add a free Cloudflare rate-limiting rule in the dashboard for `/v1/register` (for example 10 per minute per IP).
- **In code as well:** reject registration if more than 50 players were created in the last hour. That's one `COUNT` on `players.created`. Return `503 busy` with a clear message. Add an e2e check that a normal registration still works.
- **Done when:** deployed (`npm run deploy`), and the live e2e checks still pass.

### Task 8 — Guild Raids (doc 12 §2.5, Phase 2) — DONE
- **Design:**
  - A Guild fights one boss (start with the Ant King, `gates.js` cast id `antking`) for 14 days.
  - Its HP is the sum of every member's cleared days.
  - If it falls, everyone who cleared ≥ 1 day in the Raid gets the drop: Beru's shadow, `s-beru`.
  - **Nobody loses anything for not taking part** (rule 4, doc 12 G7).
- **Server:**
  - Add a migration `0002_raids.sql` with a `raids` table (id, gid, boss, start, hp, status, created).
  - `POST /v1/raid` (founder starts one; one active Raid per Guild; idempotent client id).
  - Include the Raid in `guildView`: boss, HP left, each member's contribution in cleared days, days left.
  - Finalise lazily like weeks.
- **Phone:** a Raid card on the Guild page (boss portrait via `por()`, an HP bar, contributions). Alerts:
  - "[The Ant King falls. Beru joins your army.]"
  - "[Your Guild has started a Raid.]"
  - When won, an `arise` window for Beru (that window already exists).
  - Mark Beru known locally: `Gates.state.defeated` or a new `raidDrops` list that `known()` reads.
- **Tests:** server unit tests for HP and the reward rules; e2e for start, contributions and finishing.
- **Done when:** the tests pass, it's deployed, and a full Raid runs in the browser stub.

---

## 5. Housekeeping

- **After live e2e runs, wipe the test rows** (the live database must only hold real people):
  ```bash
  cd server && npx wrangler d1 execute cheyme-guild --remote --command "DELETE FROM days; DELETE FROM salutes; DELETE FROM duels; DELETE FROM weeks; DELETE FROM invites; DELETE FROM members; DELETE FROM guilds; DELETE FROM players;"
  ```
  **Only before real friends have joined.** After that, never wipe: run e2e against the local server instead.
- **Deploying server changes:**
  1. Run `npm test`.
  2. Run `npm run e2e` against local.
  3. Run `npm run db:remote` if there's a new migration.
  4. Run `npm run deploy`.
- **wrangler** is pinned to 4.156.0 in `server/package.json`. Don't bump it without a reason.
- **When a task changes a design decision,** update the doc that owns it (`docs/12`, PRD) in the same commit.

## 6. Later (not Guild work; ask the owner before starting)

- The owner's real Daily Quests (on hold; the owner will say when).
- A week of living with the app, then tune Mana, alert caps and poll intervals from what actually happened.
- Stricter Gate Passes (offered earlier, not accepted yet).

## 7. Open items after Tasks 0–8

- **Owner action, optional:** add a free Cloudflare rate-limiting rule for `/v1/register` in the dashboard (Security → WAF → Rate limiting rules; for example 10 requests per minute per IP). The server also caps new profiles at 50 an hour.
- **Owner action for sharing the app:** create the release key (`android/README.md`) before sending any APK to friends, and send only `app-friends-release.apk`.
- **Not seen on a real phone yet:** the Share sheet (Task 2), the Raid card and the Season/most-improved badges with real friends. The logic is covered by tests and the browser stub.
- **Live e2e:** don't run `npm run e2e` against the live server now that real data exists; it leaves test players behind. Use the local server.
