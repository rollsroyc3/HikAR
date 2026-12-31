package com.hikar
import android.content.res.Configuration
import expo.modules.ApplicationLifecycleDispatcher
import expo.modules.ReactNativeHostWrapper

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost =
      ReactNativeHostWrapper(this, object : DefaultReactNativeHost(this) {
        override fun getPackages(): List<ReactPackage> =
            PackageList(this).packages.apply {
              add(FieldDiagnosticsPackage())
            }

        override fun getJSMainModuleName(): String = "index"

        override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

        override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
        override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
      })

  override val reactHost: ReactHost
    get() = ReactNativeHostWrapper.createReactHost(applicationContext, reactNativeHost)

  override fun onCreate() {
    super.onCreate()
    installNativeCrashHandler()
    registerComponentCallbacks(
        object : android.content.ComponentCallbacks2 {
          override fun onTrimMemory(level: Int) {
            FieldDiagnosticsMemory.lastLevel = level
          }
          override fun onConfigurationChanged(newConfig: android.content.res.Configuration) = Unit
          override fun onLowMemory() {
            FieldDiagnosticsMemory.lastLevel = android.content.ComponentCallbacks2.TRIM_MEMORY_COMPLETE
          }
        },
    )
    loadReactNative(this)
    ApplicationLifecycleDispatcher.onApplicationCreate(this)
  }

  private fun installNativeCrashHandler() {
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, error ->
      try {
        val dir = java.io.File(filesDir, "field-logs")
        dir.mkdirs()
        val file = java.io.File(dir, "native-crash.txt")
        file.writeText(
            "thread=${thread.name}\n${error.stackTraceToString()}",
            Charsets.UTF_8,
        )
      } catch (_: Exception) {
        // Keep the platform crash path even if the log write fails.
      }
      previous?.uncaughtException(thread, error)
    }
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    ApplicationLifecycleDispatcher.onConfigurationChanged(this, newConfig)
  }
}
