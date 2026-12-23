#import "RCTDeviceId.h"

#import <Security/Security.h>

// Keychain items stay on the phone when the app is deleted, so a reinstall gets the same id.
// ThisDeviceOnly: never synced to iCloud or restored onto another phone.
static NSString *const kAccount = @"assistant-device-id";

static NSString *ServiceName(void)
{
  return [NSString stringWithFormat:@"%@.device-id", NSBundle.mainBundle.bundleIdentifier ?: @"climatelens"];
}

static NSMutableDictionary *BaseQuery(void)
{
  return [@{
    (__bridge id)kSecClass : (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrService : ServiceName(),
    (__bridge id)kSecAttrAccount : kAccount,
  } mutableCopy];
}

static NSString *_Nullable ReadId(OSStatus *status)
{
  NSMutableDictionary *query = BaseQuery();
  query[(__bridge id)kSecReturnData] = @YES;
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitOne;
  CFTypeRef result = NULL;
  *status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &result);
  if (*status != errSecSuccess || result == NULL) {
    return nil;
  }
  NSData *data = (__bridge_transfer NSData *)result;
  return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
}

@implementation RCTDeviceId

+ (NSString *)moduleName
{
  return @"DeviceId";
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeDeviceIdSpecJSI>(params);
}

- (void)getDeviceId:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  OSStatus status = errSecSuccess;
  NSString *saved = ReadId(&status);
  if (saved.length > 0) {
    resolve(saved);
    return;
  }
  if (status != errSecItemNotFound) {
    reject(@"DEVICE_ID_UNAVAILABLE", [NSString stringWithFormat:@"Keychain read failed (%d)", (int)status], nil);
    return;
  }

  NSString *created = NSUUID.UUID.UUIDString.lowercaseString;
  NSMutableDictionary *item = BaseQuery();
  item[(__bridge id)kSecValueData] = [created dataUsingEncoding:NSUTF8StringEncoding];
  item[(__bridge id)kSecAttrAccessible] = (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly;
  status = SecItemAdd((__bridge CFDictionaryRef)item, NULL);
  if (status == errSecDuplicateItem) {
    // Another call saved one first: use that.
    NSString *other = ReadId(&status);
    if (other.length > 0) {
      resolve(other);
      return;
    }
  }
  if (status != errSecSuccess) {
    reject(@"DEVICE_ID_UNAVAILABLE", [NSString stringWithFormat:@"Keychain write failed (%d)", (int)status], nil);
    return;
  }
  resolve(created);
}

@end
