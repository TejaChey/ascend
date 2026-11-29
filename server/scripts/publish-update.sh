#!/usr/bin/env bash
# Publish the friends build as the app's update: builds the APK, copies it and the version file into the Guild server's
# static folder (server/public/app), and deploys the Worker. Phones see it on their next check and offer Install.
#
#   server/scripts/publish-update.sh "what changed, in a few words" [changes.txt]
#
# changes.txt (optional): one change per line; the app's update pop-up lists them. Without it, the pop-up shows the notes.
#
# Commit your changes first: the build number is the git commit count, so an uncommitted build would not be newer.
# DRY_RUN=1 builds and writes the version file, but uploads nothing.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ANDROID="$ROOT/android"; SERVER="$ROOT/server"
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}" ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
NOTES="${1:-}"
CHANGES_FILE="${2:-}"
if [ -n "$CHANGES_FILE" ] && [ ! -f "$CHANGES_FILE" ]; then echo "No such changes file: $CHANGES_FILE" >&2; exit 1; fi

if [ -n "$(git -C "$ROOT" status --porcelain -- android prototype server)" ]; then
  echo "Commit your changes first (android, prototype and server must be clean)." >&2
  exit 1
fi

cd "$ANDROID" && ./gradlew --console=plain clean assembleFriendsRelease >/dev/null
OUT="$ANDROID/app/build/outputs/apk/friends/release"
APK="$(ls "$OUT"/Ascend-friends-*.apk | head -1)"
NAME="$(basename "$APK")"
read -r CODE VNAME < <(python3 -c "import json;e=json.load(open('$OUT/output-metadata.json'))['elements'][0];print(e['versionCode'], e['versionName'].replace('-friends',''))")
SHA="$(shasum -a 256 "$APK" | cut -d' ' -f1)"
SIZE="$(stat -f%z "$APK")"
MANIFEST="$(mktemp)"
CHANGES_FILE="$CHANGES_FILE" NOTES="$NOTES" VNAME="$VNAME" CODE="$CODE" NAME="$NAME" SHA="$SHA" SIZE="$SIZE" python3 -c '
import json, os
cf = os.environ.get("CHANGES_FILE")
changes = [l.strip().lstrip("-• ").strip() for l in open(cf, encoding="utf8")] if cf else []
print(json.dumps({"versionCode": int(os.environ["CODE"]), "versionName": os.environ["VNAME"], "apk": os.environ["NAME"],
                  "sha256": os.environ["SHA"], "size": int(os.environ["SIZE"]), "notes": os.environ["NOTES"],
                  "changes": [c for c in changes if c]}))' > "$MANIFEST"

if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "Dry run: would publish $VNAME (code $CODE) as $NAME"; cat "$MANIFEST"; exit 0
fi
# The Worker serves the update from its static folder: keep only the newest APK there, then deploy.
mkdir -p "$SERVER/public/app"
rm -f "$SERVER/public/app"/Ascend-friends-*.apk
cp "$APK" "$SERVER/public/app/$NAME"
cp "$MANIFEST" "$SERVER/public/app/latest.json"
cd "$SERVER" && npx wrangler deploy
echo "Published $VNAME (code $CODE) as $NAME. Phones will offer it on their next check."
