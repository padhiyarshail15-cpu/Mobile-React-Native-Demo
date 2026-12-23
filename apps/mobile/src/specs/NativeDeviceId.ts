import { TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native';

// Native module in ios/ReactNativeDemo/RCTDeviceId.mm and
// android/app/src/main/java/com/climatelens/ai/deviceid/DeviceIdModule.kt.
// Codegen reads this file (codegenConfig in package.json); keep the name NativeDeviceId.
export interface Spec extends TurboModule {
  // An id that stays the same when the app is reinstalled.
  // iOS: a UUID kept in the Keychain. Android: ANDROID_ID (16 hex characters).
  getDeviceId(): Promise<string>;
}

// get, not getEnforcing: null instead of a crash where the native side is missing (Jest).
export default TurboModuleRegistry.get<Spec>('DeviceId');
