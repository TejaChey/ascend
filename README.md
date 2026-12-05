# Ascend

An Android app that turns your habits into a game. You set your own daily quests, and a System tracks them: XP, stats and
levels for what you do, Mana for the time you spend on draining apps, Gates for focused work, Guilds to compete with
friends on who shows up, and Fuel for food, water and calories. It is built to help, not to hook: there is a Lantern for
bad days that pauses every penalty, and nothing is ever taken from you for being human.

## Download

The latest Android build is on the [Releases page](https://github.com/TejaChey/ascend/releases/latest): download the
`.apk` on your phone and tap it to install (Android may ask you to allow installs from your browser). Once installed,
Ascend tells you when a newer version is out and installs it from inside the app.

Guilds are invite only: to join one, ask a friend in it for their Guild's invite code. Everything else works on its own,
offline.

## What's in this repository

| Folder | What it is |
|---|---|
| `prototype/system-window/` | The app's screens and game logic: plain HTML, CSS and JavaScript, shown in an Android WebView |
| `android/` | The Android app: the WebView shell, the System windows over other apps, the Watcher, updates |
| `server/` | The Guild server: a Cloudflare Worker with a D1 database |
| `docs/` | Design documents: the product, the game rules, the screens |
| `PRD.md` | The product requirements and the rules every change follows |

## Building it

- **The screens:** open `prototype/system-window/index.html?demo=1` in a browser (a local server works best:
  `python3 -m http.server` in that folder). Tests: `node --test prototype/test/`.
- **The Android app:** `cd android && ./gradlew assembleFriendsDebug` with JDK 17 and the Android SDK.
- **The Guild server:** copy `server/wrangler.example.toml` to `server/wrangler.toml`, create your own D1 database with
  `wrangler d1 create cheyme-guild`, put its id in, then `npm run db:local` and `npm run dev` in `server/`.

## Contributing

Design ideas for the UI are very welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
