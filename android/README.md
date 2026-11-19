# Cheyme Android

## Builds

Two flavors, same app id (one replaces the other on a phone, and your data is kept as long as the signing key is the same):

| Flavor | Contains | Use |
|---|---|---|
| `personal` | everything, including the private Solo Leveling art in `prototype/system-window/canon/` | your own phone |
| `friends` | the same app **without** that art (glyph portraits, no backdrops, the liquid Mana orb) | anything you send to anyone |

The friends build copies `prototype/` into `app/build/generated/friendsAssets` without `canon/`, and the build **fails** if any `canon/` file gets in.

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
./gradlew -q testPersonalDebugUnitTest          # unit tests
./gradlew -q assemblePersonalDebug              # your phone: app/build/outputs/apk/personal/debug/
./gradlew -q assembleFriendsRelease             # for friends: app/build/outputs/apk/friends/release/
unzip -l app/build/outputs/apk/friends/release/*.apk | grep -c canon     # must print 0
```

## Signing a build for friends (one-time)

An APK that friends install must be signed with a key only you hold, and every later version must use the same key (or they'd have to uninstall to update).

1. Create the key once. It asks for a password; remember it, and keep the file safe and backed up:
   ```bash
   keytool -genkeypair -v -keystore ~/cheyme-release.jks -alias cheyme -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Create `android/keystore.properties` (git-ignored, never commit it):
   ```
   storeFile=/Users/you/cheyme-release.jks
   storePassword=your-store-password
   keyAlias=cheyme
   keyPassword=your-key-password
   ```
3. `./gradlew assembleFriendsRelease` now signs with it. Without that file it signs with the debug key, which is fine for trying but not for sharing.

Send `app-friends-release.apk` (for example as a Drive link). Friends open it, allow "install from this source" once, and install. If you lose the key, friends have to uninstall and reinstall.
