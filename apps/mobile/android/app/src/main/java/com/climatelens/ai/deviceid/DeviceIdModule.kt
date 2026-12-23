package com.climatelens.ai.deviceid

import android.annotation.SuppressLint
import android.provider.Settings
import com.climatelens.ai.specs.NativeDeviceIdSpec
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext

// Ask AI's device id. ANDROID_ID is the same for this app (same signing key) and this user until a
// factory reset, so reinstalling the app gives the same id. The server stores only a keyed hash of it.
class DeviceIdModule(reactContext: ReactApplicationContext) : NativeDeviceIdSpec(reactContext) {

  @SuppressLint("HardwareIds") // Used only to limit Ask AI questions per phone.
  override fun getDeviceId(promise: Promise) {
    val id = Settings.Secure.getString(reactApplicationContext.contentResolver, Settings.Secure.ANDROID_ID)
    if (id.isNullOrBlank()) {
      promise.reject("DEVICE_ID_UNAVAILABLE", "ANDROID_ID is not available")
    } else {
      promise.resolve(id.lowercase())
    }
  }
}
