import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.jetbrains.kotlin.android)
  alias(libs.plugins.compose.compiler)
}

android {
  namespace = "br.ufrn.assistenteveicular"
  compileSdk = 36

  buildFeatures {
    compose = true
  }

  defaultConfig {
    applicationId = "br.ufrn.assistenteveicular"
    minSdk = 31
    targetSdk = 36
    versionCode = 1
    versionName = "0.1"
    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    // Developer Mode do Meta AI: sem atestacao, os dois valores sao 0. O canal
    // Beta (B0.2) pede os do Developer Center: mwdat_application_id e
    // mwdat_client_token no local.properties, que nao vai para o repositorio.
    val local = Properties()
    rootProject.file("local.properties").takeIf { it.exists() }?.inputStream()?.use { local.load(it) }
    val idDoApp = local.getProperty("mwdat_application_id")?.trim()?.takeIf { it.isNotEmpty() }
    val tokenDoApp = local.getProperty("mwdat_client_token")?.trim()?.takeIf { it.isNotEmpty() }
    // Um sem o outro e atestacao quebrada em silencio no telefone: melhor parar aqui.
    if ((idDoApp == null) != (tokenDoApp == null)) {
      throw GradleException("local.properties: mwdat_application_id e mwdat_client_token vao juntos (os dois preenchidos, ou nenhum para o Developer Mode).")
    }
    manifestPlaceholders["mwdat_application_id"] = idDoApp ?: "0"
    manifestPlaceholders["mwdat_client_token"] = tokenDoApp ?: "0"
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  packaging { resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" } }
  testOptions {
    unitTests.isReturnDefaultValues = true
    unitTests.isIncludeAndroidResources = true
    // As telas (TelasTest) so se desenham quando pedidas: -Ptelas.
    unitTests.all { if (project.hasProperty("telas")) it.systemProperty("telas", "1") }
  }
}

kotlin { compilerOptions { jvmTarget = JvmTarget.JVM_17 } }

dependencies {
  implementation(libs.androidx.activity.compose)
  implementation(platform(libs.androidx.compose.bom))
  implementation(libs.androidx.material3)
  implementation(libs.androidx.material.icons.extended)
  implementation(libs.androidx.lifecycle.runtime.compose)
  implementation(libs.okhttp)
  implementation(libs.kotlinx.coroutines.android)
  implementation(libs.mwdat.core)
  implementation(libs.mwdat.speech)
  implementation(libs.mwdat.mockdevice)
  testImplementation(libs.junit)
  testImplementation(libs.org.json)
  testImplementation(libs.robolectric)
  testImplementation(platform(libs.androidx.compose.bom))
  testImplementation(libs.androidx.compose.ui.test.junit4)
  debugImplementation(libs.androidx.compose.ui.test.manifest)
  androidTestImplementation(libs.androidx.test.runner)
  androidTestImplementation(libs.androidx.test.ext.junit)
}
