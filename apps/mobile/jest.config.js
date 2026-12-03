const { createJestConfig } = require('@repo/config-jest');

module.exports = createJestConfig({
  displayName: 'mobile',
  // Screens with charts, maps or sheets are slow to render on a cold Jest cache (a fresh checkout
  // or --no-cache): React Native compiles its lazy Modal and FlatList the first time they are used,
  // and every worker is doing the same. The default 5 s per test is not enough there.
  testTimeout: 60000,
  // Overriding moduleNameMapper replaces the shared one, so the "~" alias is repeated.
  // Jest does not transform .mjs, so lucide is loaded from its CommonJS build.
  moduleNameMapper: {
    '^~/(.*)$': '<rootDir>/src/$1',
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-native-async-storage|@react-navigation|react-native-screens|react-native-svg)/)',
  ],
});
