import java.util.Properties
import javax.inject.Inject

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.cheyme.system"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.cheyme.system"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1-personal"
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
    //  personal: everything, including the private canon art (your phone).
    //  friends:  the same app without prototype/system-window/canon/ (Solo Leveling art is private and
    //            never shared). It falls back to glyph portraits, no backdrops and the liquid Mana orb.
    flavorDimensions += "skin"
    productFlavors {
        create("personal") { dimension = "skin"; versionNameSuffix = "-personal" }
        create("friends") { dimension = "skin"; versionNameSuffix = "-friends" }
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

// The friends build's assets: the prototype folder without anything private. A real task with a declared output,
// handed to the variant API, so every task that reads the assets (merge, lint) waits for it automatically.
abstract class FriendsAssets @Inject constructor(private val fs: FileSystemOperations) : DefaultTask() {
    @get:InputDirectory @get:PathSensitive(PathSensitivity.RELATIVE) abstract val prototype: DirectoryProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @TaskAction fun run() {
        fs.sync { from(prototype) { exclude("system-window/canon/**", "test/**", "**/.DS_Store") }; into(out) }
        // Guard: a friends build must never contain the private art, however it got there.
        val leaked = out.get().asFile.walkTopDown().filter { it.isFile && it.invariantSeparatorsPath.contains("/canon/") }.toList()
        check(leaked.isEmpty()) { "The friends build contains private canon files: ${leaked.take(3)}" }
    }
}
val friendsAssets = tasks.register<FriendsAssets>("friendsAssets") {
    prototype.set(rootProject.layout.projectDirectory.dir("../prototype"))
}
androidComponents.onVariants(androidComponents.selector().withFlavor("skin" to "friends")) { variant ->
    variant.sources.assets?.addGeneratedSourceDirectory(friendsAssets, FriendsAssets::out)
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    testImplementation("junit:junit:4.13.2")
    // Real org.json for JVM unit tests (the Android stubs throw "not mocked"). Test-only: not in the APK.
    testImplementation("org.json:json:20231013")
}
