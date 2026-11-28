import java.util.Properties
import javax.inject.Inject

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.cheyme.system"
    compileSdk = 35

    buildFeatures { buildConfig = true }

    defaultConfig {
        applicationId = "app.cheyme.system"
        minSdk = 26
        targetSdk = 35
        // The build number is the git commit count, so every new build is higher than the last without a manual bump.
        versionCode = providers.exec { commandLine("git", "rev-list", "--count", "HEAD") }.standardOutput.asText.get().trim().toIntOrNull() ?: 6
        versionName = "0.5"
    }

    // Release signing: your own key, kept outside git. android/keystore.properties (git-ignored) holds
    //   storeFile=/Users/you/cheyme-release.jks  storePassword=...  keyAlias=cheyme  keyPassword=...
    // Without that file, release builds are signed with the debug key (fine for trying, not for sharing).
    val keystoreProps = Properties().apply {
        rootProject.file("keystore.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
    }
    signingConfigs {
        if (keystoreProps.containsKey("storeFile")) create("release") {
            storeFile = file(keystoreProps.getProperty("storeFile"))
            storePassword = keystoreProps.getProperty("storePassword")
            keyAlias = keystoreProps.getProperty("keyAlias")
            keyPassword = keystoreProps.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    // Two flavors, same app id (so one replaces the other on a phone):
    //  personal: everything, including the canon art (prototype/system-window/canon/).
    //  friends:  the same app, canon art included (the owner chose to share it). The one difference is the
    //            Gemini model: the friends build sets window.CHEYME_FLAVOR = "friends" in flavor.js.
    flavorDimensions += "skin"
    productFlavors {
        create("personal") { dimension = "skin"; versionNameSuffix = "-personal"; buildConfigField("String", "UPDATE_URL", "\"\"") }
        create("friends") { dimension = "skin"; versionNameSuffix = "-friends"
            // Where the friends build looks for updates (the Guild server; see server/scripts/publish-update.sh).
            buildConfigField("String", "UPDATE_URL", "\"https://cheyme-guild.cheyme-guild.workers.dev/app/latest.json\"") }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    // The System windows are the same HTML/JS as the web prototype: one UI, two shells.
    // prototype/system-window/ is packaged as assets/system-window/.
    sourceSets["main"].assets.srcDirs("src/main/assets")
    sourceSets["personal"].assets.srcDir("../../prototype")
}

// The friends build's assets: the prototype folder (canon art included), with the flag that picks the friends' Gemini model.
// A real task with a declared output, handed to the variant API, so every task that reads the assets (merge, lint) waits for it.
abstract class FriendsAssets @Inject constructor(private val fs: FileSystemOperations) : DefaultTask() {
    @get:InputDirectory @get:PathSensitive(PathSensitivity.RELATIVE) abstract val prototype: DirectoryProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @TaskAction fun run() {
        fs.sync { from(prototype) { exclude("test/**", "**/.DS_Store") }; into(out) }
        out.get().asFile.resolve("system-window/flavor.js").writeText("window.CHEYME_FLAVOR = \"friends\";\n")
    }
}
val friendsAssets = tasks.register<FriendsAssets>("friendsAssets") {
    prototype.set(rootProject.layout.projectDirectory.dir("../prototype"))
}
androidComponents.onVariants(androidComponents.selector().withFlavor("skin" to "friends")) { variant ->
    variant.sources.assets?.addGeneratedSourceDirectory(friendsAssets, FriendsAssets::out)
}
// The friends release APK is named after the app and its version, e.g. Ascend-friends-0.5-12.apk (renamed after it's built).
tasks.matching { it.name == "assembleFriendsRelease" }.configureEach {
    doLast {
        val dir = layout.buildDirectory.dir("outputs/apk/friends/release").get().asFile
        val from = dir.listFiles()?.firstOrNull { it.name.endsWith(".apk") } ?: return@doLast
        from.renameTo(File(dir, "Ascend-friends-${android.defaultConfig.versionName}-${android.defaultConfig.versionCode}.apk"))
    }
}


dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    testImplementation("junit:junit:4.13.2")
    // Real org.json for JVM unit tests (the Android stubs throw "not mocked"). Test-only: not in the APK.
    testImplementation("org.json:json:20231013")
}
