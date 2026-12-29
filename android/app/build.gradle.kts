plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.healthplus.planner"
    compileSdk = 35
    defaultConfig {
        applicationId = "app.healthplus.planner"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }
    // The key is kept outside the repository. Without it, the release build is left unsigned.
    val key = System.getenv("HEALTHPLUS_KEY_FILE")
    signingConfigs {
        if (key != null) create("release") {
            storeFile = file(key)
            storeType = "PKCS12"
            storePassword = System.getenv("HEALTHPLUS_KEY_PASSWORD")
            keyAlias = "healthplus"
            keyPassword = System.getenv("HEALTHPLUS_KEY_PASSWORD")
        }
    }
    buildTypes {
        release { if (key != null) signingConfig = signingConfigs.getByName("release") }
    }
    // The app carries a copy of the website, for opening without internet before the site has been saved.
    sourceSets["main"].assets.srcDir(rootProject.file("../app"))
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { abortOnError = true; disable += setOf("GradleDependency", "OldTargetApi", "AndroidGradlePluginVersion") }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    testImplementation("junit:junit:4.13.2")
}
