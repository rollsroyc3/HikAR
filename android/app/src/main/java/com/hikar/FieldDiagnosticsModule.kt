package com.hikar

import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.FileOutputStream

object FieldDiagnosticsMemory {
  @Volatile var lastLevel: Int? = null
}

class FieldDiagnosticsModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "FieldDiagnostics"

  @ReactMethod
  fun documentDir(promise: Promise) {
    promise.resolve(reactContext.filesDir.absolutePath)
  }

  @ReactMethod
  fun mkdir(path: String, promise: Promise) {
    try {
      File(path).mkdirs()
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("mkdir", error)
    }
  }

  @ReactMethod
  fun appendText(path: String, text: String, promise: Promise) {
    try {
      FileOutputStream(File(path), true).use { stream ->
        stream.write(text.toByteArray(Charsets.UTF_8))
      }
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("append", error)
    }
  }

  @ReactMethod
  fun writeText(path: String, text: String, promise: Promise) {
    try {
      File(path).writeText(text, Charsets.UTF_8)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("write", error)
    }
  }

  @ReactMethod
  fun writeBase64(path: String, base64: String, promise: Promise) {
    try {
      val bytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT)
      File(path).writeBytes(bytes)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("writeBase64", error)
    }
  }

  @ReactMethod
  fun readText(path: String, promise: Promise) {
    try {
      val file = File(path)
      promise.resolve(if (file.exists()) file.readText(Charsets.UTF_8) else "")
    } catch (error: Exception) {
      promise.reject("read", error)
    }
  }

  @ReactMethod
  fun readBase64(path: String, promise: Promise) {
    try {
      val file = File(path)
      if (!file.exists()) {
        promise.resolve("")
        return
      }
      promise.resolve(android.util.Base64.encodeToString(file.readBytes(), android.util.Base64.NO_WRAP))
    } catch (error: Exception) {
      promise.reject("readBase64", error)
    }
  }

  @ReactMethod
  fun list(path: String, promise: Promise) {
    try {
      val names = File(path).list()?.toList() ?: emptyList()
      val array = Arguments.createArray()
      names.forEach { array.pushString(it) }
      promise.resolve(array)
    } catch (error: Exception) {
      promise.reject("list", error)
    }
  }

  @ReactMethod
  fun stat(path: String, promise: Promise) {
    val file = File(path)
    val map = Arguments.createMap()
    map.putBoolean("exists", file.exists())
    map.putDouble("size", if (file.exists()) file.length().toDouble() else 0.0)
    map.putDouble("mtimeMs", if (file.exists()) file.lastModified().toDouble() else 0.0)
    promise.resolve(map)
  }

  @ReactMethod
  fun remove(path: String, promise: Promise) {
    try {
      File(path).deleteRecursively()
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("remove", error)
    }
  }

  @ReactMethod
  fun getPowerStatus(promise: Promise) {
    try {
      val battery = reactContext.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
      val level = battery?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
      val scale = battery?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
      val status = battery?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
      val tempTenths = battery?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
      val charging =
          status == BatteryManager.BATTERY_STATUS_CHARGING ||
              status == BatteryManager.BATTERY_STATUS_FULL
      val map = Arguments.createMap()
      map.putDouble("batteryLevel", if (scale > 0) level.toDouble() / scale.toDouble() else -1.0)
      map.putBoolean("charging", charging)
      map.putDouble("batteryTempC", tempTenths / 10.0)
      if (Build.VERSION.SDK_INT >= 29) {
        val power = reactContext.getSystemService(PowerManager::class.java)
        map.putInt("thermalStatus", power?.currentThermalStatus ?: -1)
      } else {
        map.putInt("thermalStatus", -1)
      }
      promise.resolve(map)
    } catch (error: Exception) {
      promise.reject("power", error)
    }
  }

  @ReactMethod
  fun consumeMemoryWarning(promise: Promise) {
    val level = FieldDiagnosticsMemory.lastLevel
    FieldDiagnosticsMemory.lastLevel = null
    if (level == null) {
      promise.resolve(null)
    } else {
      promise.resolve(level)
    }
  }

  @ReactMethod
  fun serveOfflineStyles(topoJson: String, satelliteJson: String, promise: Promise) {
    try {
      OfflineStyleServer.serve(topoJson, satelliteJson)
      val map = Arguments.createMap()
      map.putString("topo", OfflineStyleServer.topoUrl())
      map.putString("satellite", OfflineStyleServer.satelliteUrl())
      promise.resolve(map)
    } catch (error: Exception) {
      promise.reject("serveOfflineStyles", error)
    }
  }

  @ReactMethod
  fun consumeNativeCrash(promise: Promise) {
    try {
      val file = File(reactContext.filesDir, "field-logs/native-crash.txt")
      if (!file.exists()) {
        promise.resolve("")
        return
      }
      val text = file.readText(Charsets.UTF_8)
      file.delete()
      promise.resolve(text)
    } catch (error: Exception) {
      promise.reject("nativeCrash", error)
    }
  }
}
