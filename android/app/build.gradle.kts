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

    buildTypes {
        release { isMinifyEnabled = false }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    // The System windows are the same HTML/JS as the web prototype: one UI, two shells.
    // prototype/system-window/ is packaged as assets/system-window/.
    sourceSets["main"].assets.srcDirs("src/main/assets", "../../prototype")
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    testImplementation("junit:junit:4.13.2")
}
