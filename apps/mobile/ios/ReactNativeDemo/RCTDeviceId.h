#import <ClimateLensSpecs/ClimateLensSpecs.h>

NS_ASSUME_NONNULL_BEGIN

// Ask AI's device id: a UUID kept in the Keychain, so it survives reinstalling the app.
@interface RCTDeviceId : NSObject <NativeDeviceIdSpec>

@end

NS_ASSUME_NONNULL_END
